// SPDX-FileCopyrightText: 2026 Su Kang Yin <paradyse@gmail.com>
// SPDX-License-Identifier: Apache-2.0

//! Where Herdr Core's named pipe is.
//!
//! The core publishes no environment variable and writes no documented config
//! key for its pipe on Windows, so the address is *derived* and then *proven*:
//! every candidate is asked `hello`, and the one that answers is the core. A
//! name that merely looks right is not evidence.

use anyhow::{Result, bail};
use std::path::Path;

/// The prefix every Win32 named pipe is addressed through.
const PIPE_ROOT: &str = r"\\.\pipe\";

/// The `herdr-core-<user>-<session>.sock` shape the core creates.
fn default_pipe(user: &str, session: &str) -> String {
    format!("{PIPE_ROOT}herdr-core-{user}-{session}.sock")
}

fn as_pipe(name: &str) -> String {
    if name.starts_with(r"\\") {
        name.to_string()
    } else {
        format!("{PIPE_ROOT}{name}")
    }
}

fn session() -> String {
    std::env::var("HC_SESSION")
        .ok()
        .filter(|name| !name.is_empty())
        .unwrap_or_else(|| "default".into())
}

fn user() -> Option<String> {
    std::env::var("USERNAME")
        .ok()
        .map(|name| name.to_ascii_lowercase())
        .filter(|name| !name.is_empty())
}

fn push_unique(candidates: &mut Vec<String>, name: String) {
    if !candidates.contains(&name) {
        candidates.push(name);
    }
}

/// Every pipe address worth asking, most specific first: an explicit
/// `--socket`, `HC_SOCKET`, the core's documented shape, then the bare session
/// name. Duplicates are dropped so a proven address is never asked twice.
pub fn candidates(explicit: Option<&Path>) -> Vec<String> {
    let session = session();
    let mut candidates: Vec<String> = Vec::new();
    let given = explicit
        .map(|path| path.to_string_lossy().into_owned())
        .or_else(|| std::env::var("HC_SOCKET").ok());
    if let Some(given) = given.filter(|name| !name.is_empty()) {
        push_unique(&mut candidates, as_pipe(&given));
    }
    if let Some(user) = user() {
        push_unique(&mut candidates, default_pipe(&user, &session));
    }
    push_unique(&mut candidates, default_pipe("default", &session));
    push_unique(&mut candidates, as_pipe(&format!("{session}.sock")));
    candidates
}

/// The address that answered `hello`, with the failure of every candidate that
/// did not.
pub fn resolve(
    explicit: Option<&Path>,
    timeout: std::time::Duration,
) -> Result<(crate::hcwin::rpc::Client, Vec<String>)> {
    let candidates = candidates(explicit);
    let mut tried: Vec<String> = Vec::new();
    for pipe in &candidates {
        match crate::hcwin::rpc::Client::connect(pipe, timeout) {
            Ok(client) => return Ok((client, tried)),
            Err(error) => tried.push(format!("{pipe}: {error:#}")),
        }
    }
    bail!(
        "no Herdr Core answered `hello` (tried {}): {}",
        candidates.len(),
        tried.join("; ")
    )
}
