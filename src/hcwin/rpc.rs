// SPDX-FileCopyrightText: 2026 Su Kang Yin <paradyse@gmail.com>
// SPDX-License-Identifier: Apache-2.0

//! A blocking JSON-RPC client for Herdr Core's Win32 named pipe.
//!
//! Herdr Core speaks newline-delimited JSON-RPC on a duplex byte pipe and
//! interleaves unsolicited notifications with replies, so one connection has to
//! stay in step across calls. The stream therefore lives on its own thread: the
//! caller writes a request, that thread reads until the reply carrying the
//! matching id arrives, and anything else on the wire is drained.
//!
//! A Windows pipe read cannot be bounded by a read timeout the way `poll` bounds
//! a Unix socket, so the bound lives on the caller's side (`recv_timeout`). A
//! call that overruns leaves the connection out of step, which is exactly why a
//! timed-out or failed client refuses every further call rather than retrying a
//! mutation.

use crate::model::MAX_BYTES;
use anyhow::{Context, Result, bail, ensure};
use interprocess::ConnectWaitMode;
use interprocess::os::windows::named_pipe::{DuplexPipeStream, pipe_mode::Bytes};
use serde_json::{Value, json};
use std::io::{Read, Write};
use std::sync::mpsc::{Receiver, Sender, channel};
use std::thread;
use std::time::Duration;

/// The core's own reply at request time; only the stable `kind` survives, the
/// message and hint can quote terminal content and are never reported.
#[derive(Debug)]
pub struct RpcError {
    pub kind: String,
}

impl std::fmt::Display for RpcError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(
            f,
            "herdr-core refused the request (kind: {}; details redacted)",
            self.kind
        )
    }
}

impl std::error::Error for RpcError {}

enum Job {
    Call {
        method: String,
        params: Value,
        reply: Sender<Result<Value>>,
    },
}

pub struct Client {
    jobs: Sender<Job>,
    timeout: Duration,
    broken: bool,
    pub requests: usize,
    pub version: String,
    pub pipe: String,
}

impl Client {
    /// Connect to `pipe` and prove it is a core by its `hello` reply.
    pub fn connect(pipe: &str, timeout: Duration) -> Result<Self> {
        let stream = DuplexPipeStream::<Bytes>::connect_by_path_with_wait_mode(
            pipe,
            ConnectWaitMode::Timeout(timeout),
        )
        .with_context(|| format!("cannot connect to {pipe}"))?;
        let (jobs, work) = channel();
        thread::spawn(move || serve(stream, work));
        let mut client = Self {
            jobs,
            timeout,
            broken: false,
            requests: 0,
            version: String::new(),
            pipe: pipe.to_string(),
        };
        let hello = client.call("hello", json!({}))?;
        ensure!(
            hello["framed"] == Value::Bool(false),
            "herdr-core switched the connection to framed mode; refused"
        );
        client.version = hello["version"]
            .as_str()
            .context("herdr-core hello reply without version")?
            .to_string();
        Ok(client)
    }

    pub fn call(&mut self, method: &str, params: Value) -> Result<Value> {
        ensure!(
            !self.broken,
            "herdr-core connection unusable after an earlier error; {method} not sent"
        );
        self.requests += 1;
        let (reply, answer) = channel();
        let queued = self.jobs.send(Job::Call {
            method: method.to_string(),
            params,
            reply,
        });
        let outcome = match queued {
            Err(_) => Err(anyhow::anyhow!(
                "herdr-core connection closed before {method} was sent"
            )),
            Ok(()) => match answer.recv_timeout(self.timeout) {
                Ok(outcome) => outcome,
                Err(std::sync::mpsc::RecvTimeoutError::Timeout) => Err(anyhow::anyhow!(
                    "herdr-core reply deadline exceeded; mutations are never retried"
                )),
                Err(std::sync::mpsc::RecvTimeoutError::Disconnected) => Err(anyhow::anyhow!(
                    "herdr-core pipe ended before the reply to {method}"
                )),
            },
        };
        if let Err(error) = &outcome
            && error.downcast_ref::<RpcError>().is_none()
        {
            self.broken = true;
        }
        outcome.with_context(|| format!("herdr-core {method} failed"))
    }
}

/// The reader thread: one request at a time, replies matched by id, every other
/// line drained.
fn serve(mut stream: DuplexPipeStream<Bytes>, work: Receiver<Job>) {
    let mut id = 0u64;
    while let Ok(Job::Call {
        method,
        params,
        reply,
    }) = work.recv()
    {
        id += 1;
        let outcome = exchange(&mut stream, &method, id, params);
        let failed = outcome.is_err();
        let _ = reply.send(outcome);
        if failed {
            // The wire is no longer known to be in step; the client marks
            // itself broken and this thread ends with the connection.
            return;
        }
    }
}

fn exchange(
    stream: &mut DuplexPipeStream<Bytes>,
    method: &str,
    id: u64,
    params: Value,
) -> Result<Value> {
    let mut bytes = serde_json::to_vec(
        &json!({"jsonrpc": "2.0", "id": id, "method": method, "params": params}),
    )?;
    bytes.push(b'\n');
    stream
        .write_all(&bytes)
        .with_context(|| format!("cannot write {method} to herdr-core"))?;
    stream.flush()?;
    let mut pending: Vec<u8> = Vec::new();
    let mut buffer = [0u8; 8192];
    loop {
        while let Some(end) = pending.iter().position(|b| *b == b'\n') {
            let line: Vec<u8> = pending.drain(..=end).collect();
            let Some(reply) = read_reply(&line[..end], method, id)? else {
                continue;
            };
            return reply;
        }
        match stream.read(&mut buffer) {
            Ok(0) => bail!("herdr-core closed the pipe before replying to {method}"),
            Ok(n) => {
                pending.extend_from_slice(&buffer[..n]);
                ensure!(
                    pending.len() <= MAX_BYTES,
                    "herdr-core response exceeds size limit"
                );
            }
            Err(error) if error.kind() == std::io::ErrorKind::Interrupted => continue,
            Err(_) => bail!("herdr-core pipe read failed"),
        }
    }
}

/// This request's reply, or `None` for a notification or another request's
/// reply (Herdr pushes events for terminal output).
fn read_reply(line: &[u8], method: &str, id: u64) -> Result<Option<Result<Value>>> {
    if line.iter().all(u8::is_ascii_whitespace) {
        return Ok(None);
    }
    let reply: Value = serde_json::from_slice(line)
        .with_context(|| format!("invalid herdr-core JSON reply to {method}"))?;
    ensure!(
        reply.is_object(),
        "invalid herdr-core JSON reply to {method}: not an object"
    );
    let Some(reply_id) = reply.get("id") else {
        return Ok(None);
    };
    if let Some(error) = reply.get("error")
        && (reply_id.is_null() || *reply_id == json!(id))
    {
        let kind = error
            .pointer("/data/kind")
            .and_then(Value::as_str)
            .unwrap_or("unknown")
            .to_string();
        return Ok(Some(Err(RpcError { kind }.into())));
    }
    if reply_id.is_null() {
        return Ok(None);
    }
    if *reply_id != json!(id) {
        // A reply to a request this client never sent is a protocol fault, not
        // something to skip: it means the stream is not ours.
        bail!("herdr-core replied to an unknown request; connection refused");
    }
    Ok(Some(
        reply
            .get("result")
            .cloned()
            .context("herdr-core reply without result"),
    ))
}
