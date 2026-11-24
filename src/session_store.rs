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

use crate::model::{AgentKind, AgentSessionMode, CommandSpec};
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

/// Whether a session id is durable in the harness's own store.
///
/// `--resume <id>` only works once the harness has written
/// `<store>/sessions/<id>.json`, and when it writes that record is its own
/// business: measured on the desk, kcode holds one while it runs, jcode does
/// not hold one a minute into a session but holds one later. A save therefore
/// can record a session the store does not have yet, and a resume sent for it
/// is answered with "No session found".
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Durability {
    /// The store holds this session's record.
    Durable,
    /// The store is known and holds no record for this id.
    Missing { store: PathBuf },
    /// Revive knows no store layout for this agent, so it claims nothing.
    Unchecked,
}

/// Whether `session_id` is durable in `agent`'s store.
pub fn durability(agent: AgentKind, session_id: &str) -> Durability {
    durability_in(agent, session_id, sessions_dir(agent).as_deref())
}

fn durability_in(agent: AgentKind, session_id: &str, store: Option<&Path>) -> Durability {
    let Some(store) = store else {
        return Durability::Unchecked;
    };
    // An id a launcher would refuse names no session to look up.
    if session_id.is_empty() || matches!(agent, AgentKind::Claude | AgentKind::Codex) {
        return Durability::Unchecked;
    }
    if dir_records(store, session_id) {
        Durability::Durable
    } else {
        Durability::Missing {
            store: store.to_path_buf(),
        }
    }
}

/// Why a saved agent command has no durable session behind it, when its store
/// says so. `None` when the record exists or when revive cannot check it: a
/// claim it cannot prove is not a refusal.
pub fn missing_record(command: &CommandSpec) -> Option<String> {
    missing_record_in(
        command,
        sessions_dir(AgentKind::Jcode).as_deref(),
        sessions_dir(AgentKind::Kcode).as_deref(),
    )
}

fn missing_record_in(
    command: &CommandSpec,
    jcode: Option<&Path>,
    kcode: Option<&Path>,
) -> Option<String> {
    let CommandSpec::Agent {
        agent,
        session_id,
        session_mode,
        ..
    } = command
    else {
        return None;
    };
    // A create-mode launch starts a session; it resumes nothing.
    if *session_mode == AgentSessionMode::Create {
        return None;
    }
    let store = match agent {
        AgentKind::Jcode => jcode,
        AgentKind::Kcode => kcode,
        _ => None,
    };
    match durability_in(*agent, session_id, store) {
        Durability::Missing { store } => Some(format!(
            "{} session {session_id} has no record in {}: the store holds no record for it, so \
             the harness would answer a resume with 'No session found'",
            agent.name(),
            store.display()
        )),
        Durability::Durable | Durability::Unchecked => None,
    }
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
    let jcode = sessions_dir(AgentKind::Jcode);
    let kcode = sessions_dir(AgentKind::Kcode);
    agent_of_id_in(session_id, jcode.as_deref(), kcode.as_deref())
}

/// The one store that records `session_id`, over stores named explicitly.
///
/// Two stores name two different harnesses, and one id in both means the label
/// cannot say which conversation it is: that is ambiguity, and no owner is the
/// only safe answer. A store that cannot be read names nothing rather than
/// everything.
fn agent_of_id_in(
    session_id: &str,
    jcode: Option<&Path>,
    kcode: Option<&Path>,
) -> Option<AgentKind> {
    if session_id.is_empty() {
        return None;
    }
    let owners: Vec<AgentKind> = [(AgentKind::Jcode, jcode), (AgentKind::Kcode, kcode)]
        .into_iter()
        .filter(|(_, dir)| dir.is_some_and(|dir| dir_records(dir, session_id)))
        .map(|(agent, _)| agent)
        .collect();
    match owners.as_slice() {
        [only] => Some(*only),
        _ => None,
    }
}

/// The session a running agent process is attached to, by its own pid.
///
/// A harness that has a client link writes `<home>/<agent>/client_sessions/<pid>`
/// holding the session id, which is the only identity left for an agent that is
/// still sitting at its prompt: no `sessions/<id>.json` exists until it writes
/// one, and its argv carries no resume flag because nothing resumed it. One
/// pid recorded in both stores is ambiguity, exactly as a shared id is.
pub fn session_of_pid(pid: u32) -> Option<(AgentKind, String)> {
    let jcode = sessions_dir(AgentKind::Jcode)
        .and_then(|dir| dir.parent().map(|p| p.join("client_sessions")));
    let kcode = sessions_dir(AgentKind::Kcode)
        .and_then(|dir| dir.parent().map(|p| p.join("client_sessions")));
    session_of_pid_in(pid, jcode.as_deref(), kcode.as_deref())
}

fn session_of_pid_in(
    pid: u32,
    jcode: Option<&Path>,
    kcode: Option<&Path>,
) -> Option<(AgentKind, String)> {
    if pid == 0 {
        return None;
    }
    let owners: Vec<(AgentKind, String)> = [(AgentKind::Jcode, jcode), (AgentKind::Kcode, kcode)]
        .into_iter()
        .filter_map(|(agent, dir)| {
            let id = dir.and_then(|dir| fs::read_to_string(dir.join(pid.to_string())).ok())?;
            let id = id.trim();
            (!id.is_empty()).then(|| (agent, id.to_string()))
        })
        .collect();
    match owners.as_slice() {
        [only] => Some(only.clone()),
        _ => None,
    }
}

fn dir_records(dir: &Path, session_id: &str) -> bool {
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
        record(
            tmp.path(),
            "c.json",
            "session_herb_3",
            "herb",
            "/elsewhere",
            10,
        );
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

    /// A store holding `<id>.json`, so ownership has something to read.
    fn store_with(root: &Path, name: &str, ids: &[&str]) -> std::path::PathBuf {
        let dir = root.join(name);
        fs::create_dir_all(&dir).expect("store dir");
        for id in ids {
            record(&dir, &format!("{id}.json"), id, "herb", "/w", 1);
        }
        dir
    }

    #[test]
    fn a_label_recorded_by_exactly_one_store_names_that_harness() {
        let tmp = tempfile::tempdir().expect("tempdir");
        let jcode = store_with(tmp.path(), "jcode", &["session_a"]);
        let kcode = store_with(tmp.path(), "kcode", &["session_b"]);
        assert_eq!(
            agent_of_id_in("session_a", Some(&jcode), Some(&kcode)),
            Some(AgentKind::Jcode)
        );
        assert_eq!(
            agent_of_id_in("session_b", Some(&jcode), Some(&kcode)),
            Some(AgentKind::Kcode)
        );
    }

    #[test]
    fn an_id_both_stores_record_is_ambiguity_not_a_choice() {
        let tmp = tempfile::tempdir().expect("tempdir");
        let jcode = store_with(tmp.path(), "jcode", &["session_shared"]);
        let kcode = store_with(tmp.path(), "kcode", &["session_shared"]);
        assert_eq!(
            agent_of_id_in("session_shared", Some(&jcode), Some(&kcode)),
            None,
            "one id in two stores cannot say which harness owns the conversation"
        );
    }

    #[test]
    fn an_id_no_store_records_names_nothing() {
        let tmp = tempfile::tempdir().expect("tempdir");
        let jcode = store_with(tmp.path(), "jcode", &["session_a"]);
        assert_eq!(agent_of_id_in("session_zzz", Some(&jcode), None), None);
        assert_eq!(agent_of_id_in("session_a", None, None), None);
    }

    #[test]
    fn an_empty_label_names_nothing() {
        let tmp = tempfile::tempdir().expect("tempdir");
        let jcode = store_with(tmp.path(), "jcode", &[""]);
        assert_eq!(agent_of_id_in("", Some(&jcode), None), None);
    }

    fn client_link(dir: &Path, pid: u32, id: &str) {
        fs::create_dir_all(dir).expect("client dir");
        fs::write(dir.join(pid.to_string()), id).expect("client record");
    }

    #[test]
    fn a_running_pid_names_the_session_its_harness_attached_it_to() {
        let tmp = tempfile::tempdir().expect("tempdir");
        let jcode = tmp.path().join("jcode");
        client_link(&jcode, 4242, "session_mosquito_1_aa\n");
        assert_eq!(
            session_of_pid_in(4242, Some(&jcode), None),
            Some((AgentKind::Jcode, "session_mosquito_1_aa".to_string()))
        );
    }

    #[test]
    fn a_pid_both_stores_record_is_ambiguity() {
        let tmp = tempfile::tempdir().expect("tempdir");
        let jcode = tmp.path().join("jcode");
        let kcode = tmp.path().join("kcode");
        client_link(&jcode, 4242, "session_mosquito_1_aa");
        client_link(&kcode, 4242, "session_boar_2_bb");
        assert_eq!(session_of_pid_in(4242, Some(&jcode), Some(&kcode)), None);
    }

    #[test]
    fn a_pid_no_store_records_names_nothing() {
        let tmp = tempfile::tempdir().expect("tempdir");
        let jcode = tmp.path().join("jcode");
        client_link(&jcode, 4242, "session_mosquito_1_aa");
        assert_eq!(session_of_pid_in(9999, Some(&jcode), None), None);
        assert_eq!(session_of_pid_in(0, Some(&jcode), None), None);
    }

    #[test]
    fn an_empty_client_record_names_nothing() {
        let tmp = tempfile::tempdir().expect("tempdir");
        let jcode = tmp.path().join("jcode");
        client_link(&jcode, 4242, "  \n");
        assert_eq!(session_of_pid_in(4242, Some(&jcode), None), None);
    }

    #[test]
    fn a_store_that_cannot_be_read_names_nothing() {
        let tmp = tempfile::tempdir().expect("tempdir");
        let absent = tmp.path().join("absent");
        assert_eq!(agent_of_id_in("session_a", Some(&absent), None), None);
    }

    fn agent_command(agent: AgentKind, id: &str, mode: AgentSessionMode) -> CommandSpec {
        CommandSpec::Agent {
            executable: agent.executable().to_string(),
            agent,
            session_id: id.to_string(),
            session_mode: mode,
            claude_config_dir: None,
            claude_home: None,
            null_stdio: [false; 3],
        }
    }

    #[test]
    fn a_record_the_store_holds_is_durable() {
        let tmp = tempfile::tempdir().expect("tempdir");
        let jcode = store_with(tmp.path(), "jcode", &["session_a"]);
        assert_eq!(
            durability_in(AgentKind::Jcode, "session_a", Some(&jcode)),
            Durability::Durable
        );
    }

    #[test]
    fn a_session_the_store_never_wrote_is_not_resumable_yet() {
        let tmp = tempfile::tempdir().expect("tempdir");
        let jcode = store_with(tmp.path(), "jcode", &["session_a"]);
        assert_eq!(
            durability_in(AgentKind::Jcode, "session_killed", Some(&jcode)),
            Durability::Missing { store: jcode }
        );
    }

    #[test]
    fn the_harness_own_backup_counts_as_a_record() {
        // Measured on the desk: kcode keeps `<id>.json` and `<id>.bak`, and a
        // restore resumes from the backup, so a store holding only the backup
        // still holds the session. Counting the .json alone would refuse a
        // resume the harness would answer.
        let tmp = tempfile::tempdir().expect("tempdir");
        let kcode = store_with(tmp.path(), "kcode", &[]);
        record(&kcode, "session_a.bak", "session_a", "herb", "/w", 1);
        assert_eq!(
            durability_in(AgentKind::Kcode, "session_a", Some(&kcode)),
            Durability::Durable
        );
    }

    #[test]
    fn an_agent_without_a_known_store_is_unchecked() {
        let tmp = tempfile::tempdir().expect("tempdir");
        let dir = store_with(tmp.path(), "jcode", &["session_a"]);
        // Passing a dir for an agent whose layout revive does not know claims
        // nothing, so no refusal is built on it.
        assert_eq!(
            durability_in(AgentKind::Claude, "session_a", Some(&dir)),
            Durability::Unchecked
        );
        assert_eq!(
            durability_in(AgentKind::Codex, "session_a", Some(&dir)),
            Durability::Unchecked
        );
        for agent in [AgentKind::Gemini, AgentKind::Copilot, AgentKind::Cursor] {
            assert_eq!(
                durability_in(agent, "session_a", None),
                Durability::Unchecked
            );
        }
    }

    #[test]
    fn an_empty_session_id_is_unchecked_rather_than_missing() {
        let tmp = tempfile::tempdir().expect("tempdir");
        let jcode = store_with(tmp.path(), "jcode", &["session_a"]);
        assert_eq!(
            durability_in(AgentKind::Jcode, "", Some(&jcode)),
            Durability::Unchecked
        );
    }

    #[test]
    fn a_recorded_agent_command_is_not_refused() {
        let tmp = tempfile::tempdir().expect("tempdir");
        let jcode = store_with(tmp.path(), "jcode", &["session_a"]);
        let command = agent_command(AgentKind::Jcode, "session_a", AgentSessionMode::Resume);
        assert_eq!(missing_record_in(&command, Some(&jcode), None), None);
    }

    #[test]
    fn an_agent_command_without_a_record_names_its_store_and_why() {
        let tmp = tempfile::tempdir().expect("tempdir");
        let jcode = store_with(tmp.path(), "jcode", &["session_a"]);
        let command = agent_command(AgentKind::Jcode, "session_killed", AgentSessionMode::Resume);
        let reason = missing_record_in(&command, Some(&jcode), None)
            .expect("an unwritten session cannot be resumed");
        assert!(reason.contains("session_killed"), "{reason}");
        assert!(reason.contains(&jcode.display().to_string()), "{reason}");
        assert!(reason.contains("holds no record for it"), "{reason}");
    }

    #[test]
    fn each_store_answers_only_for_its_own_harness() {
        let tmp = tempfile::tempdir().expect("tempdir");
        let jcode = store_with(tmp.path(), "jcode", &["session_j"]);
        let kcode = store_with(tmp.path(), "kcode", &["session_k"]);
        // The id exists in the other store only: still missing for this one.
        assert!(
            missing_record_in(
                &agent_command(AgentKind::Kcode, "session_j", AgentSessionMode::Resume),
                Some(&jcode),
                Some(&kcode)
            )
            .is_some()
        );
        assert_eq!(
            missing_record_in(
                &agent_command(AgentKind::Kcode, "session_k", AgentSessionMode::Resume),
                Some(&jcode),
                Some(&kcode)
            ),
            None
        );
    }

    #[test]
    fn a_create_launch_and_a_plain_program_are_never_refused() {
        let tmp = tempfile::tempdir().expect("tempdir");
        let jcode = store_with(tmp.path(), "jcode", &["session_a"]);
        let create = agent_command(AgentKind::Jcode, "session_new", AgentSessionMode::Create);
        assert_eq!(missing_record_in(&create, Some(&jcode), None), None);
        let program = CommandSpec::Program {
            argv: vec!["pwsh".into()],
        };
        assert_eq!(missing_record_in(&program, Some(&jcode), None), None);
        // An agent revive knows no store for is not refused either.
        let claude = agent_command(AgentKind::Claude, "some-uuid", AgentSessionMode::Resume);
        assert_eq!(missing_record_in(&claude, None, None), None);
    }
}
