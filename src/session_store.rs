// SPDX-FileCopyrightText: 2026 Su Kang Yin <paradyse@gmail.com>
// SPDX-License-Identifier: Apache-2.0

//! Agent session identity recovered from the harness's own session store.
//!
//! Herdr Core reports a pane's agent state but exposes no verb that carries a
//! session identity: its reporter pushes lifecycle only, so `agent_session` is
//! absent for every pane Herdr Core manages. The agent still knows which
//! session it is running, in two places that need no initial argv:
//!
//! * the pane's terminal title, which names the session the TUI is showing
//!   (`jcode/grove Herb`, `jcode:c:peak/dove`), and
//! * the agent's own session record under `~/.jcode/sessions` or
//!   `~/.kcode/sessions`, which carries `short_name`, `working_dir` and
//!   `last_pid`.
//!
//! Joining the two identifies the session exactly when the join is unique. It
//! is deliberately silent otherwise: a store that cannot name one session is
//! not evidence for any session, and a resume built on a guess would open the
//! wrong conversation.

use crate::model::AgentKind;
use serde::Deserialize;
use std::fs;
use std::path::{Path, PathBuf};

/// The one session record field set identity needs.
#[derive(Deserialize)]
struct SessionRecord {
    id: String,
    #[serde(default)]
    short_name: Option<String>,
    #[serde(default)]
    working_dir: Option<String>,
    #[serde(default)]
    last_pid: Option<u32>,
}

/// The session short name a pane's terminal title names.
///
/// Two title grammars reach a terminal, both written by the harness itself:
/// the decorated TUI title (`🦌+ jcode/grove Herb`, which the harness's own
/// window-title reader parses) and the process title (`jcode:c:peak/dove`,
/// `jcode:c:fox`). A server title (`jcode:s:…`) and a title with no session in
/// it name nothing.
pub fn short_name_from_title(title: &str) -> Option<String> {
    for prefix in ["jcode:", "kcode:"] {
        if let Some(rest) = title.rsplit_once(prefix).map(|(_, rest)| rest) {
            // `s:` is the server process, which owns no session.
            if rest.starts_with("s:") {
                return None;
            }
            let rest = rest
                .strip_prefix("c:")
                .or_else(|| rest.strip_prefix("d:"))
                .unwrap_or(rest);
            let name = rest.rsplit('/').next().unwrap_or(rest);
            return normalize(name);
        }
    }
    for marker in ["jcode/", "kcode/"] {
        let Some((_, rest)) = title.rsplit_once(marker) else {
            continue;
        };
        // Live metrics follow " · " and a custom title is bracketed.
        let rest = rest.split(" · ").next().unwrap_or(rest);
        let rest = rest.split('[').next().unwrap_or(rest).trim();
        let name = rest.split_whitespace().last().unwrap_or(rest);
        return normalize(name);
    }
    for marker in ["jcode ", "kcode "] {
        let Some((_, rest)) = title.rsplit_once(marker) else {
            continue;
        };
        // Live metrics only accompany a real session label. The bare
        // `<icon> jcode Octopus` form is the product's own animal fallback,
        // which is indistinguishable from a session named after that same
        // animal, so a title carrying no metrics answers nothing.
        let Some((label, _metrics)) = rest.split_once(" · ") else {
            continue;
        };
        if let Some(name) = label.split_whitespace().last() {
            return normalize(name);
        }
    }
    None
}

fn normalize(token: &str) -> Option<String> {
    let normalized: String = token
        .trim()
        .trim_matches(|c: char| !c.is_ascii_alphanumeric() && c != '-')
        .to_ascii_lowercase();
    (!normalized.is_empty()).then_some(normalized)
}

/// Where `agent` writes its session records, when revive knows the layout.
pub fn sessions_dir(agent: AgentKind) -> Option<PathBuf> {
    let (home_var, dir) = match agent {
        AgentKind::Jcode => ("JCODE_HOME", ".jcode"),
        AgentKind::Kcode => ("KCODE_HOME", ".kcode"),
        _ => return None,
    };
    if let Some(root) = std::env::var_os(home_var) {
        return Some(PathBuf::from(root).join("sessions"));
    }
    let home = std::env::var_os("HOME").or_else(|| std::env::var_os("USERPROFILE"))?;
    Some(PathBuf::from(home).join(dir).join("sessions"))
}

/// The session ID that `short_name` names in `agent`'s store, running in `cwd`.
///
/// A short name is not unique across a store's history, so the answer is
/// accepted only when the store names exactly one session for that folder. When
/// several share the name, `pid` breaks the tie only if it, too, names exactly
/// one: `last_pid` may be a server's or a client's, so it narrows a choice and
/// never makes one.
pub fn find_session(
    agent: AgentKind,
    short_name: &str,
    cwd: &str,
    pid: Option<u32>,
) -> Option<String> {
    let dir = sessions_dir(agent)?;
    find_in_dir(&dir, short_name, cwd, pid)
}

/// The agent whose own store records `session_id`, when exactly one does.
///
/// A terminal label names a session id but never the harness that wrote it,
/// and both stores are visible from one machine, so a shared id would resume
/// the wrong conversation's harness. Only one owner is an answer; the agent's
/// own record file (`<store>/sessions/<id>.json`) is the evidence.
pub fn agent_of_id(session_id: &str) -> Option<AgentKind> {
    if session_id.is_empty() {
        return None;
    }
    let mut owners = [AgentKind::Jcode, AgentKind::Kcode]
        .into_iter()
        .filter(|agent| store_records(*agent, session_id));
    match (owners.next(), owners.next()) {
        (Some(only), None) => Some(only),
        _ => None,
    }
}

fn store_records(agent: AgentKind, session_id: &str) -> bool {
    let Some(dir) = sessions_dir(agent) else {
        return false;
    };
    let Ok(entries) = fs::read_dir(dir) else {
        return false;
    };
    entries.flatten().any(|entry| {
        entry
            .path()
            .file_stem()
            .and_then(|stem| stem.to_str())
            .is_some_and(|stem| stem == session_id)
    })
}

pub(crate) fn find_in_dir(
    dir: &Path,
    short_name: &str,
    cwd: &str,
    pid: Option<u32>,
) -> Option<String> {
    let entries = fs::read_dir(dir).ok()?;
    let mut matches: Vec<SessionRecord> = Vec::new();
    for entry in entries.flatten() {
        if entry.path().extension().and_then(|e| e.to_str()) != Some("json") {
            continue;
        }
        // A record caught mid-write is not evidence; it is skipped, not fatal.
        let Ok(text) = fs::read_to_string(entry.path()) else {
            continue;
        };
        let Ok(record) = serde_json::from_str::<SessionRecord>(&text) else {
            continue;
        };
        let named = record
            .short_name
            .as_deref()
            .is_some_and(|name| name.eq_ignore_ascii_case(short_name));
        let in_folder = record
            .working_dir
            .as_deref()
            .is_some_and(|dir| same_dir(dir, cwd));
        if named && in_folder {
            matches.push(record);
        }
    }
    if let [only] = matches.as_slice() {
        return Some(only.id.clone());
    }
    let pid = pid?;
    let mut narrowed = matches.into_iter().filter(|r| r.last_pid == Some(pid));
    match (narrowed.next(), narrowed.next()) {
        (Some(only), None) => Some(only.id),
        _ => None,
    }
}

/// Whether two recorded folders are the same folder.
///
/// Windows folds case and accepts either separator; Unix does neither.
fn same_dir(a: &str, b: &str) -> bool {
    fn norm(path: &str) -> String {
        let path = path.strip_prefix(r"\\?\").unwrap_or(path);
        let path = path.trim_end_matches(['/', '\\']);
        if cfg!(windows) {
            path.replace('/', "\\").to_ascii_lowercase()
        } else {
            path.to_string()
        }
    }
    norm(a) == norm(b)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn record(dir: &Path, name: &str, id: &str, short: &str, cwd: &str, pid: u32) {
        let mut file = fs::File::create(dir.join(name)).expect("create");
        write!(
            file,
            r#"{{"id":"{id}","short_name":"{short}","working_dir":"{cwd}","last_pid":{pid}}}"#
        )
        .expect("write");
    }

    #[test]
    fn a_decorated_tui_title_names_its_session() {
        assert_eq!(
            short_name_from_title("\u{1f98c}+ jcode/grove Herb"),
            Some("herb".into())
        );
        assert_eq!(
            short_name_from_title("\u{1f310} jcode Fox · last ~18s"),
            Some("fox".into())
        );
        // The product's own animal fallback names no session.
        assert_eq!(short_name_from_title("\u{1f419} jcode Octopus"), None);
    }

    #[test]
    fn a_process_title_names_its_session() {
        assert_eq!(
            short_name_from_title("jcode:c:peak/dove"),
            Some("dove".into())
        );
        assert_eq!(short_name_from_title("jcode:c:fox"), Some("fox".into()));
        assert_eq!(short_name_from_title("jcode:d:swan"), Some("swan".into()));
    }

    #[test]
    fn a_title_without_a_session_names_nothing() {
        assert_eq!(
            short_name_from_title(r"Administrator: C:\Program Files\PowerShell\7\pwsh.exe"),
            None
        );
        assert_eq!(short_name_from_title("jcode:s:peak"), None);
    }

    #[test]
    fn one_record_for_the_folder_identifies_the_session() {
        let tmp = tempfile::tempdir().expect("tempdir");
        record(tmp.path(), "a.json", "session_herb_1", "herb", "/w", 10);
        record(tmp.path(), "b.json", "session_cow_2", "cow", "/w", 10);
        record(tmp.path(), "c.json", "session_herb_3", "herb", "/elsewhere", 10);
        assert_eq!(
            find_in_dir(tmp.path(), "herb", "/w", None),
            Some("session_herb_1".into())
        );
    }

    #[test]
    fn a_repeated_short_name_needs_the_pid_to_break_the_tie() {
        let tmp = tempfile::tempdir().expect("tempdir");
        record(tmp.path(), "a.json", "session_herb_1", "herb", "/w", 10);
        record(tmp.path(), "b.json", "session_herb_2", "herb", "/w", 20);
        assert_eq!(find_in_dir(tmp.path(), "herb", "/w", None), None);
        assert_eq!(
            find_in_dir(tmp.path(), "herb", "/w", Some(20)),
            Some("session_herb_2".into())
        );
    }

    #[test]
    fn a_tie_the_pid_cannot_break_stays_unidentified() {
        let tmp = tempfile::tempdir().expect("tempdir");
        record(tmp.path(), "a.json", "session_herb_1", "herb", "/w", 10);
        record(tmp.path(), "b.json", "session_herb_2", "herb", "/w", 10);
        assert_eq!(find_in_dir(tmp.path(), "herb", "/w", Some(10)), None);
    }

    #[test]
    fn a_half_written_record_is_skipped() {
        let tmp = tempfile::tempdir().expect("tempdir");
        fs::write(tmp.path().join("broken.json"), b"{\"id\":").expect("write");
        record(tmp.path(), "a.json", "session_herb_1", "herb", "/w", 10);
        assert_eq!(
            find_in_dir(tmp.path(), "herb", "/w", None),
            Some("session_herb_1".into())
        );
    }

    #[test]
    fn a_missing_store_identifies_nothing() {
        let tmp = tempfile::tempdir().expect("tempdir");
        assert_eq!(
            find_in_dir(&tmp.path().join("absent"), "herb", "/w", None),
            None
        );
    }
}
