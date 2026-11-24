// SPDX-FileCopyrightText: 2026 Su Kang Yin <paradyse@gmail.com>
// SPDX-License-Identifier: Apache-2.0

//! Capture on native Windows.
//!
//! Herdr Core on Windows reports a pane's foreground job as concrete process
//! records (`panes.process_info`: pid, name, argv, cmdline, cwd) instead of a
//! readable process table. Those records are the whole of the identity
//! evidence, so this capture derives every command from them and refuses to
//! guess where they are silent:
//!
//! * argv missing or empty: the pane is saved with no command, because a
//!   `cmdline` string cannot be re-split into argv without guessing quoting.
//! * an agent whose exact resume ID is neither reported by Herdr nor present in
//!   its own argv: the session it names in the pane's terminal title, joined to
//!   its own session record for that folder, is the identity left. Herdr Core
//!   exposes no verb that carries a session, so this is the only path it has.
//! * a pane that kept no argv (only its own shell is running): the session
//!   Herdr reports for the pane is the only exact identity, so a resume is
//!   derived from that report alone.
//! * an agent reported for a pane whose launcher is not an agent launcher:
//!   refused, exactly as on Unix.
//!
//! What Windows capture does not have, and therefore does not claim: stdio
//! redirection detection (there are no `null_stdio` promises), the
//! permission-denied fallback to a typed command line, and layout capture.

use crate::command::{agent_command, command_for, reported_session_command, unidentifiable};
use crate::model::*;
use crate::session_store;
use crate::transport::Host;
use anyhow::{Context, Result, ensure};

/// Capture the live session. Warnings name every pane saved without a command
/// and why, so a resume is never silently weakened.
pub fn capture(
    host: &mut impl Host,
    session: &str,
    workspace: Option<&str>,
    _config: &Config,
) -> Result<Snapshot> {
    let live = host.snapshot()?;
    crate::planner::index_live(&live)?;
    if let Some(id) = workspace {
        ensure!(
            live.workspaces.iter().any(|w| w.workspace_id == id),
            "named workspace is not present"
        );
    }
    let mut panes = Vec::new();
    for pane in live
        .panes
        .iter()
        .filter(|p| workspace.is_none_or(|id| id == p.workspace_id))
    {
        panes.push(saved_pane(host, pane)?);
    }
    panes.sort_by(|a, b| a.pane_id.cmp(&b.pane_id));
    let snapshot = Snapshot {
        tool: TOOL.into(),
        schema: SCHEMA,
        session: session.into(),
        created_ms: crate::store::now_ms()?,
        scope: workspace.map_or(Scope::Session, |id| Scope::Space {
            workspace_id: id.into(),
        }),
        panes,
        // Layout capture needs terminal geometry that the Windows pane API
        // does not expose; restoring without it keeps every pane's command.
        layout: Vec::new(),
        focused_workspace_id: live.focused_workspace_id,
    };
    snapshot.validate()?;
    Ok(snapshot)
}

fn saved_pane(host: &mut impl Host, pane: &LivePane) -> Result<SavedPane> {
    let info = host.process_info(&pane.pane_id)?;
    let shell = info.shell_pid.context("capture requires shell PID")?;
    let foreground = select_foreground(&info, shell);
    let resumable = pane
        .agent
        .as_deref()
        .and_then(AgentKind::from_name)
        .or_else(|| {
            foreground
                .and_then(|process| process.argv.as_deref())
                .and_then(agent_launcher)
        });
    let mut cwd = pane.cwd.clone();

    let command = match foreground.map(|process| (process, foreground_argv(&info.pane_id, process)))
    {
        // Nothing but the pane's own shell is running, so there is no argv to
        // derive identity from; the report Herdr holds for the pane is the only
        // exact identity left, and it needs no initial argv.
        None => reported_session_command(pane).or_else(|| title_session_command(pane, None)),
        Some((_process, None)) => None,
        Some((process, Some(argv))) => {
            cwd = process.cwd.clone().or(cwd);
            match command_for(&argv, reported_session(pane, &argv)?) {
                Ok(command) => command,
                // A live agent that reported itself before it was given a resume
                // flag names no session in its argv, so the report reproduces it;
                // a Core host reports no session at all, so the title names it.
                Err(error) => match reported_session_command(pane)
                    .or_else(|| pid_session_command(&argv, process.pid))
                    .or_else(|| title_session_command(pane, Some(process.pid)))
                {
                    Some(command) => Some(command),
                    None => return Err(error),
                },
            }
        }
    };

    // An agent pane without a command would otherwise restore as a fresh
    // session, which is never the same session: say so per pane.
    if command.is_none()
        && let Some(agent) = resumable
    {
        eprintln!(
            "herdr-revive: warning: pane {}: {} has no exact resume ID; saved without a command",
            pane.pane_id,
            agent.name()
        );
    }
    // A jcode or kcode session is only durable once the harness writes its
    // record, which only exists once the harness has written it. A save of a
    // running agent can therefore be recorded exactly and still not be
    // resumable yet; the warning says so per pane and restore refuses it
    // rather than typing a resume the harness would reject.
    if let Some(reason) = command.as_ref().and_then(session_store::missing_record) {
        eprintln!(
            "herdr-revive: warning: pane {}: saved exactly, but not resumable yet: {reason}",
            pane.pane_id
        );
    }

    Ok(SavedPane {
        workspace_id: pane.workspace_id.clone(),
        tab_id: pane.tab_id.clone(),
        pane_id: pane.pane_id.clone(),
        cwd: cwd.context("pane cwd unavailable")?,
        command,
    })
}

/// The agent, session name and folder a pane's own terminal title names.
fn title_identity(pane: &LivePane) -> Option<(AgentKind, String, &str)> {
    let agent = pane.agent.as_deref().and_then(AgentKind::from_name)?;
    let title = pane.terminal_title.as_deref()?;
    let short_name = session_store::short_name_from_title(title)?;
    let cwd = pane.cwd.as_deref()?;
    Some((agent, short_name, cwd))
}

/// The resume command the pane's own terminal title names.
///
/// Herdr Core exposes no verb that carries a session identity, so a Core pane
/// never holds `agent_session`. The agent still names its session in the title
/// it writes, and its own store records which session that name belongs to in
/// this folder; neither half is an argv, and both are required. A store that
/// cannot name exactly one session answers nothing, so the caller still refuses
/// rather than guessing.
fn title_session_command(pane: &LivePane, pid: Option<u32>) -> Option<CommandSpec> {
    let (agent, short_name, cwd) = title_identity(pane)?;
    let dir = session_store::sessions_dir(agent)?;
    resume_from_store(&dir, agent, &short_name, cwd, pid)
}

/// The resume command the running agent's own client record names.
///
/// A harness writes `<home>/<agent>/client_sessions/<pid>` for the process it is
/// attached to, so the foreground pid alone names the exact session: no resume
/// flag was given, no title is needed, and the store that answered also says
/// which harness owns the conversation. An id the agent would not accept, or a
/// pid both stores record, answers nothing.
fn pid_session_command(argv: &[String], pid: u32) -> Option<CommandSpec> {
    let agent = agent_launcher(argv)?;
    let (owner, session_id) = session_store::session_of_pid(pid)?;
    if owner != agent {
        return None;
    }
    agent_command(argv, agent, session_id).ok()
}

/// The resume command for the one session `short_name` records in `dir`.
fn resume_from_store(
    dir: &std::path::Path,
    agent: AgentKind,
    short_name: &str,
    cwd: &str,
    pid: Option<u32>,
) -> Option<CommandSpec> {
    let session_id = session_store::find_in_dir(dir, short_name, cwd, pid)?;
    agent_command(&[agent.executable().to_string()], agent, session_id).ok()
}

/// Whether the pane runs nothing but its own shell, so a command may be typed
/// into it without clobbering a foreground program. Restore re-reads this right
/// before it sends anything.
pub fn idle_shell(host: &mut impl Host, pane_id: &str) -> Result<bool> {
    let info = host.process_info(pane_id)?;
    let Some(shell) = info.shell_pid else {
        return Ok(false);
    };
    Ok(select_foreground(&info, shell).is_none())
}

/// The pane's foreground program: the reported job entry that is not the pane's
/// own shell. Herdr reports one record for a single foreground program and one
/// topmost record for an agent chain, so more than one non-shell record means
/// the group leader is the one to reproduce.
fn select_foreground(info: &ProcessInfo, shell: u32) -> Option<&ForegroundProcess> {
    let mut candidates = info
        .foreground_processes
        .iter()
        .filter(|p| !is_pane_shell(p, shell));
    let first = candidates.next()?;
    Some(match info.foreground_process_group_id {
        Some(group) => info
            .foreground_processes
            .iter()
            .find(|p| p.pid == group)
            .unwrap_or(first),
        None => first,
    })
}

/// Whether a process *is* the pane's shell rather than a job running in it.
///
/// Core's pane PID is the pane's own root process. When Herdr started the pane
/// as `terminal.run(argv=["jcode.exe"])` that root is the agent, and dropping it
/// as "just the shell" would throw away the only identity the pane has. A root
/// whose program is not named is still treated as the shell, because an unnamed
/// root cannot be shown to be a job.
fn is_pane_shell(process: &ForegroundProcess, shell: u32) -> bool {
    if process.pid != shell {
        return false;
    }
    let named = process
        .name
        .as_deref()
        .or(process.argv0.as_deref())
        .or_else(|| {
            process
                .argv
                .as_deref()
                .and_then(|argv| argv.first())
                .map(String::as_str)
        });
    named.is_none_or(crate::model::is_shell_name)
}

fn foreground_argv(pane: &str, process: &ForegroundProcess) -> Option<Vec<String>> {
    let Some(argv) = process.argv.clone().filter(|argv| !argv.is_empty()) else {
        unidentifiable(
            pane,
            "Herdr reported no argv for the foreground program, and a cmdline string cannot be re-split exactly",
        );
        return None;
    };
    match validate_argv(&argv) {
        Ok(()) => Some(argv),
        Err(error) => {
            unidentifiable(
                pane,
                &format!("the reported argv is not usable ({error:#})"),
            );
            None
        }
    }
}

/// The agent session Herdr itself reports for this pane, when it belongs to the
/// agent that argv runs. A session reported for a different agent would resume
/// the wrong conversation, so it is dropped with a warning instead.
fn reported_session<'a>(pane: &'a LivePane, argv: &[String]) -> Result<Option<&'a AgentSession>> {
    let Some(session) = pane.agent_session.as_ref() else {
        return Ok(None);
    };
    let running = agent_launcher(argv).map(|agent| agent.name().to_string());
    if running.as_deref() != Some(session.agent.as_str()) {
        eprintln!(
            "herdr-revive: warning: pane {}: Herdr reports a {} session but the foreground program is {}; ignoring it",
            pane.pane_id,
            session.agent,
            running.as_deref().unwrap_or("not an agent")
        );
        return Ok(None);
    }
    Ok(Some(session))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn process(pid: u32, argv: Option<&[&str]>) -> ForegroundProcess {
        ForegroundProcess {
            pid,
            argv: argv.map(|argv| argv.iter().map(|s| s.to_string()).collect()),
            ..ForegroundProcess::default()
        }
    }

    fn info(processes: Vec<ForegroundProcess>, group: Option<u32>) -> ProcessInfo {
        ProcessInfo {
            pane_id: "w1:p1".into(),
            shell_pid: Some(1),
            foreground_process_group_id: group,
            foreground_processes: processes,
            shell_name: Some("pwsh.exe".into()),
        }
    }

    #[test]
    fn an_idle_shell_has_no_foreground_program() {
        let info = info(vec![process(1, Some(&["pwsh.exe"]))], Some(1));
        assert!(select_foreground(&info, 1).is_none());
    }

    #[test]
    fn an_agent_started_as_the_pane_root_is_the_foreground_program() {
        // `terminal.run(argv=["jcode.exe"])` makes the agent the pane's root, so
        // its PID equals the pane PID. It is still the job to remember.
        let info = info(
            vec![process(
                26488,
                Some(&[r"C:\Users\koosh\jcode.exe", "--resume", "session_x"]),
            )],
            Some(26488),
        );
        let chosen = select_foreground(&info, 26488).expect("the agent is the job");
        assert_eq!(chosen.pid, 26488);
    }

    #[test]
    fn an_unnamed_pane_root_stays_the_shell() {
        let info = info(vec![process(7, None)], Some(7));
        assert!(select_foreground(&info, 7).is_none());
    }

    #[test]
    fn a_single_foreground_program_is_the_job() {
        let info = info(
            vec![process(1, Some(&["pwsh.exe"])), process(42, Some(&["rg"]))],
            Some(42),
        );
        assert_eq!(select_foreground(&info, 1).map(|p| p.pid), Some(42));
    }

    #[test]
    fn the_group_leader_wins_when_several_are_reported() {
        let info = info(
            vec![
                process(1, Some(&["pwsh.exe"])),
                process(42, Some(&["jcode"])),
                process(43, Some(&["node"])),
            ],
            Some(42),
        );
        assert_eq!(select_foreground(&info, 1).map(|p| p.pid), Some(42));
    }

    #[test]
    fn argv_is_required_for_an_exact_command() {
        let without_argv = process(42, None);
        assert!(foreground_argv("w1:p1", &without_argv).is_none());
        let with_argv = process(42, Some(&["rg", "needle", "."]));
        assert_eq!(
            foreground_argv("w1:p1", &with_argv).expect("argv"),
            vec!["rg".to_string(), "needle".to_string(), ".".to_string()]
        );
    }

    fn shell_only_pane() -> LivePane {
        LivePane {
            workspace_id: "w1".into(),
            tab_id: "w1:t1".into(),
            pane_id: "w1:p1".into(),
            terminal_id: "term_a".into(),
            cwd: Some("C:\\work".into()),
            agent: None,
            agent_session: None,
            terminal_title: None,
        }
    }

    fn jcode_session() -> AgentSession {
        AgentSession {
            source: "herdr:jcode".into(),
            agent: "jcode".into(),
            kind: "id".into(),
            value: "session_skunk_1795441925087_84bbe7a2ab1c937a".into(),
        }
    }

    #[test]
    fn a_reported_session_resumes_a_pane_that_kept_no_argv() {
        let mut pane = shell_only_pane();
        pane.agent_session = Some(jcode_session());
        let command = reported_session_command(&pane).expect("command");
        assert_eq!(
            command.argv().expect("argv"),
            vec![
                "jcode".to_string(),
                "--resume".to_string(),
                "session_skunk_1795441925087_84bbe7a2ab1c937a".to_string()
            ]
        );
    }

    #[test]
    fn a_kcode_report_resumes_kcode() {
        let mut pane = shell_only_pane();
        pane.agent_session = Some(AgentSession {
            source: "herdr:kcode".into(),
            agent: "kcode".into(),
            kind: "id".into(),
            value: "session_ant_1791700258468_d56c3f871c03e946".into(),
        });
        let command = reported_session_command(&pane).expect("command");
        assert_eq!(command.argv().expect("argv")[0], "kcode".to_string());
    }

    #[test]
    fn a_pane_with_no_reported_session_stays_commandless() {
        assert!(reported_session_command(&shell_only_pane()).is_none());
    }

    #[test]
    fn a_session_attributed_elsewhere_is_not_trusted() {
        let mut pane = shell_only_pane();
        pane.agent_session = Some(AgentSession {
            source: "plugin:other".into(),
            ..jcode_session()
        });
        assert!(reported_session_command(&pane).is_none());
    }

    #[test]
    fn a_session_for_another_agent_than_the_running_one_is_not_trusted() {
        let mut pane = shell_only_pane();
        pane.agent = Some("codex".into());
        pane.agent_session = Some(jcode_session());
        assert!(reported_session_command(&pane).is_none());
    }

    #[test]
    fn a_non_id_reference_is_not_an_exact_session() {
        let mut pane = shell_only_pane();
        pane.agent_session = Some(AgentSession {
            kind: "path".into(),
            ..jcode_session()
        });
        assert!(reported_session_command(&pane).is_none());
    }

    #[test]
    fn an_unusable_session_id_is_never_a_command() {
        let mut pane = shell_only_pane();
        pane.agent_session = Some(AgentSession {
            value: "session_bad id".into(),
            ..jcode_session()
        });
        assert!(reported_session_command(&pane).is_none());
    }

    fn titled_pane(title: &str) -> LivePane {
        LivePane {
            agent: Some("jcode".into()),
            terminal_title: Some(title.into()),
            ..shell_only_pane()
        }
    }

    /// A store holding one record, written into a scratch folder.
    fn store_with_record(record: &str) -> tempfile::TempDir {
        let root = tempfile::tempdir().expect("store");
        let sessions = root.path().join("sessions");
        fs::create_dir_all(&sessions).expect("sessions dir");
        fs::write(sessions.join("s.json"), record).expect("record");
        root
    }

    #[test]
    fn a_title_resumes_the_session_the_agents_own_store_records() {
        let root = store_with_record(
            r#"{"id":"session_herb_1","short_name":"herb","working_dir":"C:\\work","last_pid":42}"#,
        );
        let command = resume_from_store(
            &root.path().join("sessions"),
            AgentKind::Jcode,
            "herb",
            "C:\\work",
            Some(42),
        )
        .expect("command");
        assert_eq!(
            command.argv().expect("argv"),
            vec![
                "jcode".to_string(),
                "--resume".to_string(),
                "session_herb_1".to_string()
            ]
        );
    }

    #[test]
    fn a_title_naming_no_stored_session_stays_commandless() {
        let root = store_with_record(
            r#"{"id":"session_cow_2","short_name":"cow","working_dir":"C:\\work","last_pid":42}"#,
        );
        assert!(
            resume_from_store(
                &root.path().join("sessions"),
                AgentKind::Jcode,
                "herb",
                "C:\\work",
                Some(42)
            )
            .is_none()
        );
    }

    #[test]
    fn a_title_the_pane_names_resolves_to_its_identity() {
        let pane = titled_pane("\u{1f98c}+ jcode/grove Herb");
        let (agent, short_name, cwd) = title_identity(&pane).expect("identity");
        assert_eq!(agent, AgentKind::Jcode);
        assert_eq!(short_name, "herb");
        assert_eq!(cwd, "C:\\work");
    }

    #[test]
    fn the_product_animal_fallback_names_no_session() {
        assert!(title_session_command(&titled_pane("\u{1f419} jcode Octopus"), Some(42)).is_none());
    }

    #[test]
    fn a_pane_with_no_title_names_no_session() {
        let mut pane = shell_only_pane();
        pane.agent = Some("jcode".into());
        assert!(title_session_command(&pane, None).is_none());
    }
}
