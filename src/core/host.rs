// SPDX-FileCopyrightText: 2026 Su Kang Yin <paradyse@gmail.com>
// SPDX-License-Identifier: Apache-2.0

use crate::core::rpc::Client;
use crate::model::*;
use crate::platform;
use crate::transport::Host;
use anyhow::{Context, Result, bail, ensure};
use serde_json::{Value, json};
use std::collections::{HashMap, HashSet};
use std::path::Path;
use std::time::Duration;

/// Where `run` puts the command: into the pane through `terminal.send`, or
/// into `emitted` for `init`, whose stdout the pane's own shell evaluates.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum RunMode {
    Send,
    Emit,
}

pub struct CoreHost {
    client: Client,
    pub mode: RunMode,
    pub emitted: Vec<String>,
    /// One process table per capture: filled by the first `process_info`
    /// after `snapshot`, dropped by `snapshot`, `pane` and `run` so restore
    /// and relaunch still judge each pane against a fresh table.
    table: Option<HashMap<u32, platform::Process>>,
    table_reads: usize,
    listed: HashSet<String>,
    startup: HashSet<String>,
    /// The hook's typed command line for the pane it saves from.
    pub command_hint: Option<(String, String)>,
    /// Where the hint's freshness is read again after capture: the state
    /// directory, the shell's pid and the command number the hint carried.
    pub hint_seq: Option<(std::path::PathBuf, String, String)>,
}

impl CoreHost {
    pub fn connect(socket: &Path, config: &Config, mode: RunMode) -> Result<Self> {
        let client = Client::connect(socket, Duration::from_millis(config.timeout_ms))
            .context("cannot reach herdr-core")?;
        Ok(Self {
            client,
            mode,
            emitted: Vec::new(),
            table: None,
            table_reads: 0,
            listed: HashSet::new(),
            startup: HashSet::new(),
            command_hint: None,
            hint_seq: None,
        })
    }

    pub fn requests(&self) -> usize {
        self.client.requests
    }

    /// The pane IDs of every terminal the last `snapshot` listed, in any
    /// state, including those that are not live.
    pub fn listed_panes(&self) -> &HashSet<String> {
        &self.listed
    }

    /// The panes whose shell has, since the last `snapshot`, been seen still
    /// starting: its own process group in the foreground with another member,
    /// as while it runs rc commands before job control is on. A shell started
    /// from a prompt leads a group of its own and never counts.
    pub fn startup_panes(&self) -> &HashSet<String> {
        &self.startup
    }

    /// How many times this host has read the whole process table.
    pub fn table_reads(&self) -> usize {
        self.table_reads
    }

    /// The pane id of a terminal the hook reports from, if it is a shown
    /// app pane.
    pub fn hook_pane(&mut self, address: &str) -> Result<Option<String>> {
        let record = self.terminal(address)?;
        Ok(live_pane(&record)?.map(|pane| pane.pane_id))
    }
    pub fn terminal(&mut self, address: &str) -> Result<Value> {
        validate_id(address)?;
        self.client
            .call("terminal.get", json!({"terminal": address}))
    }

    /// A layout document such as `herdr-app`'s spaces; `doc.get` only reads.
    pub fn doc(&mut self, name: &str) -> Result<Value> {
        self.client.call("doc.get", json!({"name": name}))
    }

    fn record(&mut self, pane: &str) -> Result<Value> {
        let address = address_of(pane)?.to_string();
        self.terminal(&address)
    }

    /// Core's own `foreground` is polled about twice a second; the kernel's
    /// answer for the shell's terminal is current, so that is what capture gets.
    /// A group missing from the cached table started after it was read, so the
    /// table is read again before the group is taken to be empty.
    fn foreground_info(&mut self, record: &Value, pane: &str) -> Result<ProcessInfo> {
        ensure!(
            record["state"].as_str() == Some("live"),
            "terminal {} is not live",
            record["address"].as_str().unwrap_or(pane)
        );
        let shell = record["pid"]
            .as_u64()
            .and_then(|pid| u32::try_from(pid).ok())
            .context("terminal has no shell process")?;
        let group = platform::terminal_foreground_group(shell)?;
        let mut foreground = match self.table.as_ref() {
            Some(table) => members(table, group),
            None => Vec::new(),
        };
        if foreground.is_empty() {
            self.table_reads += 1;
            let table = self.table.insert(platform::process_table()?);
            foreground = members(table, group);
        }
        let shell_group = self
            .table
            .as_ref()
            .and_then(|table| table.get(&shell))
            .map(|process| process.group);
        if shell_group == Some(group) && foreground.iter().any(|p| p.pid != shell) {
            self.startup.insert(pane.to_string());
        }
        let shell_name = foreground
            .iter()
            .find(|process| process.pid == shell)
            .and_then(|process| process.name.clone());
        Ok(ProcessInfo {
            pane_id: pane.into(),
            shell_pid: Some(shell),
            foreground_process_group_id: Some(group),
            foreground_processes: foreground,
            shell_name,
        })
    }
}

fn members(table: &HashMap<u32, platform::Process>, group: u32) -> Vec<ForegroundProcess> {
    let mut members: Vec<ForegroundProcess> = table
        .values()
        .filter(|p| p.group == group)
        .map(|p| ForegroundProcess {
            pid: p.pid,
            ..ForegroundProcess::default()
        })
        .collect();
    members.sort_by_key(|p| p.pid);
    members
}

pub use crate::hc::{
    SPACE_LABEL, TAB_LABEL, address_of, listed_pane_ids, live_pane, live_snapshot, pane_id, tab_id,
};

impl Host for CoreHost {
    fn command_hint(&self, pane: &str) -> Option<String> {
        self.command_hint
            .as_ref()
            .filter(|(id, _)| id == pane)
            .map(|(_, text)| text.clone())
    }
    fn supports_layout(&self) -> bool {
        false
    }
    fn reports_agent_sessions(&self) -> bool {
        false
    }
    fn snapshot(&mut self) -> Result<LiveSnapshot> {
        self.table = None;
        self.startup.clear();
        let reply = self.client.call("terminal.list", json!({}))?;
        let records = reply["terminals"]
            .as_array()
            .context("terminal.list reply without terminals")?;
        let live = live_snapshot(records)?;
        self.listed = listed_pane_ids(records)?;
        Ok(live)
    }
    fn process_info(&mut self, pane: &str) -> Result<ProcessInfo> {
        let record = self.record(pane)?;
        self.foreground_info(&record, pane)
    }
    fn pane(&mut self, pane: &str) -> Result<LivePane> {
        self.table = None;
        let record = self.record(pane)?;
        let live = live_pane(&record)?.context("terminal is no longer a shown app pane")?;
        ensure!(live.pane_id == pane, "pane identity changed");
        Ok(live)
    }
    fn run(&mut self, pane: &str, text: &str) -> Result<()> {
        self.table = None;
        let address = address_of(pane)?.to_string();
        match self.mode {
            RunMode::Emit => {
                self.emitted.push(text.to_string());
                Ok(())
            }
            RunMode::Send => {
                self.client
                    .call("terminal.send", json!({"terminal": address, "text": text}))?;
                Ok(())
            }
        }
    }
    fn api(&mut self, _: &str, _: Value, _: &str) -> Result<Value> {
        bail!("not supported by the herdr-core host")
    }
}
