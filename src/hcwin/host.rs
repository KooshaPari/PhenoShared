// SPDX-FileCopyrightText: 2026 Su Kang Yin <paradyse@gmail.com>
// SPDX-License-Identifier: Apache-2.0

//! Herdr Core as revive's `Host`, on native Windows.
//!
//! Core exposes terminals, not panes: `terminal.list` gives the live set,
//! `terminal.get` gives one terminal with its foreground job, and
//! `terminal.send` is the only way to type into it. `send` carries the core's
//! own `if: "idle"` condition, but only for a terminal whose program reports a
//! status: on a plain shell that condition can never be met, so the gate is
//! applied only where it means something and the idle reading this host already
//! took stands alone everywhere else.

use crate::hc;
use crate::hcwin::rpc::Client;
use crate::model::*;
use crate::transport::Host;
use anyhow::{Context, Result, bail};
use serde_json::{Value, json};
use std::path::Path;
use std::time::Duration;

pub struct WindowsCoreHost {
    client: Client,
    /// The core's own reply to the last `terminal.send`, so a caller can report
    /// what the core said it typed instead of assuming the text arrived.
    last_send: Option<Value>,
}

/// Refuse to type into a terminal whose program reported a word other than
/// `idle`: `working` is mid-turn and `blocked` may be showing a dialog, so text
/// arriving then would be read as an answer to it.
fn bail_if_busy(word: &str) -> Result<()> {
    match word {
        "idle" => Ok(()),
        other => bail!("core terminal reports status {other}, not idle"),
    }
}

/// The `terminal.send` parameters for one typed line.
///
/// `reported` is the status word the core recorded for that terminal, if any.
/// A program that reports a word is held to it: anything but `idle` refuses
/// here, and `idle` is passed to the core as `if` as well, so a program that
/// starts between the record and the send is still not typed over. A program
/// that reports nothing gets no `if`, because the core answers an unmet
/// condition with `status_mismatch` and types nothing.
fn send_params(address: &str, text: &str, reported: Option<&str>) -> Result<Value> {
    if let Some(word) = reported {
        bail_if_busy(word)?;
    }
    let mut params = json!({ "terminal": address, "text": text });
    if reported.is_some() {
        params["if"] = json!("idle");
    }
    Ok(params)
}

impl WindowsCoreHost {
    pub fn connect(socket: Option<&Path>, config: &Config) -> Result<Self> {
        let timeout = Duration::from_millis(config.timeout_ms);
        let (client, _unanswered) = crate::hcwin::paths::resolve(socket, timeout)?;
        Ok(Self {
            client,
            last_send: None,
        })
    }

    pub fn pipe(&self) -> &str {
        &self.client.pipe
    }

    pub fn version(&self) -> &str {
        &self.client.version
    }

    pub fn requests(&self) -> usize {
        self.client.requests
    }

    fn record(&mut self, pane: &str) -> Result<(String, Value)> {
        let address = hc::address_of(pane)?.to_string();
        let record = self
            .client
            .call("terminal.get", json!({ "terminal": address }))
            .with_context(|| format!("cannot read core terminal {address}"))?;
        if !record.is_object() {
            bail!("herdr-core returned no terminal record for {address}");
        }
        Ok((address, record))
    }
}

impl Host for WindowsCoreHost {
    fn snapshot(&mut self) -> Result<LiveSnapshot> {
        let result = self.client.call("terminal.list", json!({}))?;
        let terminals = result
            .get("terminals")
            .and_then(Value::as_array)
            .context("terminal.list reply without terminals")?;
        hc::live_snapshot_labeled(terminals)
    }

    /// Core reports a terminal's foreground job as one concrete record (pid,
    /// name, argv, cwd), which is the whole of the identity evidence a Windows
    /// capture gets: there is no process table to read here.
    fn process_info(&mut self, pane: &str) -> Result<ProcessInfo> {
        let (_address, record) = self.record(pane)?;
        let shell = record
            .get("pid")
            .and_then(Value::as_u64)
            .map(|pid| pid as u32);
        let foreground = record.get("foreground").filter(|job| job.is_object());
        let running = foreground.and_then(|job| {
            let pid = job.get("pid").and_then(Value::as_u64)? as u32;
            Some(ForegroundProcess {
                pid,
                name: job.get("name").and_then(Value::as_str).map(String::from),
                argv0: job
                    .pointer("/argv/0")
                    .and_then(Value::as_str)
                    .map(String::from),
                argv: job.get("argv").and_then(Value::as_array).map(|argv| {
                    argv.iter()
                        .filter_map(Value::as_str)
                        .map(String::from)
                        .collect()
                }),
                cmdline: None,
                cwd: job.get("cwd").and_then(Value::as_str).map(String::from),
            })
        });
        // A terminal whose foreground job *is* its own root process is idle
        // only when that process is a shell. A terminal Herdr Core started as
        // `terminal.run(argv=["jcode.exe"])` has the agent itself as its root,
        // and its argv is the identity, not an idle prompt.
        let shell_name = running.as_ref().and_then(|job| {
            job.name
                .clone()
                .or_else(|| job.argv0.clone())
                .or_else(|| job.argv.as_ref().and_then(|argv| argv.first().cloned()))
        });
        let idle = match &running {
            None => true,
            Some(job) => {
                let is_root = shell.is_some_and(|shell| job.pid == shell);
                let names_a_shell = job
                    .name
                    .as_deref()
                    .or(job.argv0.as_deref())
                    .or_else(|| {
                        job.argv
                            .as_deref()
                            .and_then(|argv| argv.first())
                            .map(String::as_str)
                    })
                    .is_some_and(crate::model::is_shell_name);
                is_root && names_a_shell
            }
        };
        let (foreground_processes, foreground_process_group_id) = match running {
            Some(job) if !idle => {
                let group = job.pid;
                (vec![job], Some(group))
            }
            _ => (Vec::new(), None),
        };
        Ok(ProcessInfo {
            pane_id: pane.to_string(),
            shell_pid: shell,
            foreground_process_group_id,
            foreground_processes,
            shell_name,
        })
    }

    fn pane(&mut self, pane: &str) -> Result<LivePane> {
        let (_, record) = self.record(pane)?;
        let live = hc::live_pane_labeled(&record)?
            .with_context(|| format!("{pane} is not a core terminal revive can own"))?;
        Ok(live)
    }

    fn run(&mut self, pane: &str, text: &str) -> Result<()> {
        let (address, record) = self.record(pane)?;
        let reported = record
            .pointer("/status/state")
            .and_then(Value::as_str)
            .map(String::from);
        let params = send_params(&address, text, reported.as_deref())?;
        let result = self.client.call("terminal.send", params)?;
        self.last_send = Some(result);
        Ok(())
    }

    fn send_report(&self) -> Option<Value> {
        self.last_send.clone()
    }

    fn supports_layout(&self) -> bool {
        false
    }

    /// A core terminal carries the session the plugin recorded in its `session`
    /// label, so panes here can report an exact agent session.
    fn reports_agent_sessions(&self) -> bool {
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_silent_terminal_is_typed_without_the_status_gate() {
        let params = send_params("t6k", "echo hi", None).expect("a silent terminal is sendable");
        assert_eq!(params["terminal"], "t6k");
        assert_eq!(params["text"], "echo hi");
        assert!(
            params.get("if").is_none(),
            "the core would answer `if: idle` on a terminal that reports no status with \
             status_mismatch and type nothing, got {params}"
        );
    }

    #[test]
    fn an_idle_program_keeps_the_status_gate() {
        let params = send_params("t6k", "echo hi", Some("idle")).expect("idle is sendable");
        assert_eq!(params["if"], "idle");
    }

    #[test]
    fn a_busy_program_is_refused_here_not_at_the_wire() {
        for word in ["working", "blocked", "error", "done"] {
            let refused = send_params("t6k", "echo hi", Some(word));
            let message = format!("{}", refused.expect_err("must refuse"));
            assert!(
                message.contains(word) && message.contains("not idle"),
                "the refusal must name the word that blocked it, got {message}"
            );
        }
    }
}
