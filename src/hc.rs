// SPDX-FileCopyrightText: 2026 Su Kang Yin <paradyse@gmail.com>
// SPDX-License-Identifier: Apache-2.0

//! Herdr Core terminal records, as revive's live model.
//!
//! A Core host exposes no panes, tabs or workspaces of its own: it exposes
//! terminals, each carrying a label bag. The plugin's `herdr.space` and
//! `herdr.tab` labels are what give a terminal a place, so this module is the
//! single place where a `terminal.list`/`terminal.get` record becomes a
//! `LivePane`, and it is shared by every Core host (Unix and Windows) so both
//! platforms read a terminal identically.

use crate::model::*;
use anyhow::{Context, Result, ensure};
use serde_json::Value;
use std::collections::HashSet;

pub const SPACE_LABEL: &str = "herdr.space";
pub const TAB_LABEL: &str = "herdr.tab";
/// The agent session the plugin records for the terminal it launched. It names
/// the session with no argv and no title parsing, which is the whole identity a
/// Core host can offer for a pane whose program has already exited.
pub const SESSION_LABEL: &str = "session";

/// `Snapshot::validate` wants `<workspace>:t...` tabs and `<workspace>:p...`
/// panes, so the space label is the workspace, the tab label and the
/// terminal address are suffixed.
pub fn pane_id(space: &str, address: &str) -> String {
    format!("{space}:p{address}")
}

pub fn tab_id(space: &str, tab: &str) -> String {
    format!("{space}:t{tab}")
}

pub fn address_of(pane: &str) -> Result<&str> {
    validate_id(pane)?;
    // `pane_id` writes exactly one `:p`, so an id carrying a second one is
    // ambiguous (two different splits give two different addresses) and is
    // refused rather than split at whichever end happens to parse.
    ensure!(
        pane.matches(":p").count() == 1,
        "pane ID does not name a core terminal"
    );
    let (_, address) = pane
        .rsplit_once(":p")
        .context("pane ID does not name a core terminal")?;
    ensure!(
        !address.is_empty() && !address.contains(':'),
        "pane ID does not name a core terminal"
    );
    Ok(address)
}

fn is_plain(text: &str) -> bool {
    !text.is_empty() && text.bytes().all(|b| b.is_ascii_alphanumeric())
}

/// A folder the terminal's foreground process can still `cd` into: the one
/// named, or the one Linux's ` (deleted)` mark refers to when a folder was made
/// again at that path.
fn existing_folder(cwd: &str) -> Option<&str> {
    crate::platform::existing_folder(cwd)
}

/// The space label, tab label and address of a terminal the pipeline can own,
/// whatever its state; `None` when it is parked (empty labels), unlabeled,
/// labeled with an id revive cannot store, or on another machine (`vps/t7`).
fn identity(record: &Value) -> Result<Option<(&str, &str, &str)>> {
    let address = record["address"]
        .as_str()
        .context("terminal record without address")?;
    let labels = &record["labels"];
    let (Some(space), Some(tab)) = (labels[SPACE_LABEL].as_str(), labels[TAB_LABEL].as_str())
    else {
        return Ok(None);
    };
    if !is_plain(space) || !is_plain(tab) || !is_plain(address) {
        return Ok(None);
    }
    Ok(Some((space, tab, address)))
}

/// The session the terminal's own labels name, when exactly one agent's store
/// records that session. A label names an id but not which harness owns it, so
/// zero or two owners is ambiguity rather than a fact, and it answers `None`.
#[cfg(windows)]
pub fn label_session(record: &Value) -> Option<AgentSession> {
    let value = record["labels"][SESSION_LABEL].as_str()?;
    let agent = crate::session_store::agent_of_id(value)?;
    Some(AgentSession {
        source: format!("herdr:{}", agent.name()),
        agent: agent.name().to_string(),
        kind: "id".into(),
        value: value.to_string(),
    })
}

/// Only the host that can use a labelled session populates it; every other build keeps
/// `agent_session` empty exactly as the Unix reference does.
#[cfg(windows)]
fn labeled_session(record: &Value, labels: bool) -> Option<AgentSession> {
    labels.then(|| label_session(record)).flatten()
}

#[cfg(not(windows))]
fn labeled_session(_record: &Value, _labels: bool) -> Option<AgentSession> {
    None
}

fn pane(record: &Value, labels: bool) -> Result<Option<LivePane>> {
    let Some((space, tab, address)) = identity(record)? else {
        return Ok(None);
    };
    if record["state"].as_str() != Some("live") {
        return Ok(None);
    }
    Ok(Some(LivePane {
        workspace_id: space.into(),
        tab_id: tab_id(space, tab),
        pane_id: pane_id(space, address),
        terminal_id: address.into(),
        // `cwd` is where the terminal started; a shell that has moved since
        // is only seen through its foreground process, which core reads live.
        // That folder counts only while it exists: a relaunch could not `cd`
        // into it.
        cwd: record
            .pointer("/foreground/cwd")
            .and_then(Value::as_str)
            .and_then(existing_folder)
            .or_else(|| record.get("cwd").and_then(Value::as_str))
            .map(String::from),
        agent: record
            .pointer("/status/app")
            .and_then(Value::as_str)
            .map(String::from),
        // A Core host reports no `agent_session` metadata. The plugin's own
        // `session` label is the remaining exact identity, and only a host that
        // can use it (native Windows) asks for it.
        agent_session: labeled_session(record, labels),
        terminal_title: record
            .get("terminal_title")
            .or_else(|| record.get("title"))
            .and_then(Value::as_str)
            .map(String::from),
    }))
}

/// `None` for terminals the pipeline cannot own (see `identity`) and for
/// finished ones.
pub fn live_pane(record: &Value) -> Result<Option<LivePane>> {
    pane(record, false)
}

#[cfg(windows)]
pub fn live_pane_labeled(record: &Value) -> Result<Option<LivePane>> {
    pane(record, true)
}

pub fn listed_pane_ids(records: &[Value]) -> Result<HashSet<String>> {
    let mut panes = HashSet::new();
    for record in records {
        if let Some((space, _, address)) = identity(record)? {
            panes.insert(pane_id(space, address));
        }
    }
    Ok(panes)
}

fn snapshot(records: &[Value], labels: bool) -> Result<LiveSnapshot> {
    let mut workspaces: Vec<Workspace> = Vec::new();
    let mut tabs: Vec<Tab> = Vec::new();
    let mut panes = Vec::new();
    for record in records {
        let Some(pane) = pane(record, labels)? else {
            continue;
        };
        if !workspaces
            .iter()
            .any(|w| w.workspace_id == pane.workspace_id)
        {
            workspaces.push(Workspace {
                workspace_id: pane.workspace_id.clone(),
                label: String::new(),
                active_tab_id: None,
            });
        }
        if !tabs.iter().any(|t| t.tab_id == pane.tab_id) {
            tabs.push(Tab {
                workspace_id: pane.workspace_id.clone(),
                tab_id: pane.tab_id.clone(),
                label: String::new(),
            });
        }
        panes.push(pane);
    }
    Ok(LiveSnapshot {
        focused_pane_id: None,
        workspaces,
        tabs,
        panes,
        focused_workspace_id: None,
    })
}

pub fn live_snapshot(records: &[Value]) -> Result<LiveSnapshot> {
    snapshot(records, false)
}

#[cfg(windows)]
pub fn live_snapshot_labeled(records: &[Value]) -> Result<LiveSnapshot> {
    snapshot(records, true)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn record(address: &str, space: &str, tab: &str) -> Value {
        json!({
            "address": address,
            "state": "live",
            "cwd": "C:\\work",
            "labels": { SPACE_LABEL: space, TAB_LABEL: tab },
        })
    }

    #[test]
    fn a_labelled_live_terminal_becomes_a_pane() {
        let pane = live_pane(&record("t2", "sp1", "tb1")).unwrap().expect("pane");
        assert_eq!(pane.workspace_id, "sp1");
        assert_eq!(pane.tab_id, "sp1:ttb1");
        assert_eq!(pane.pane_id, "sp1:pt2");
        assert_eq!(pane.terminal_id, "t2");
        assert_eq!(address_of(&pane.pane_id).unwrap(), "t2");
    }

    #[test]
    fn an_unlabelled_or_finished_terminal_is_not_ours() {
        let mut unlabelled = record("t2", "sp1", "tb1");
        unlabelled["labels"] = json!({});
        assert!(live_pane(&unlabelled).unwrap().is_none());

        let mut finished = record("t2", "sp1", "tb1");
        finished["state"] = json!("finished");
        assert!(live_pane(&finished).unwrap().is_none());

        let mut remote = record("vps/t7", "sp1", "tb1");
        remote["address"] = json!("vps/t7");
        assert!(live_pane(&remote).unwrap().is_none());
    }

    #[test]
    fn a_pane_id_that_is_not_a_core_terminal_is_refused() {
        for bad in ["t7", "sp1:pt2:p3", "sp1:p"] {
            assert!(address_of(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn labels_build_the_workspace_and_tab_set() {
        let records = [record("t2", "sp1", "tb1"), record("t3", "sp1", "tb1")];
        let live = live_snapshot(&records).unwrap();
        assert_eq!(live.workspaces.len(), 1);
        assert_eq!(live.tabs.len(), 1);
        assert_eq!(live.panes.len(), 2);
        assert_eq!(listed_pane_ids(&records).unwrap().len(), 2);
    }
}
