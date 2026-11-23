// SPDX-FileCopyrightText: 2026 Phenotype (fork addition)
// SPDX-License-Identifier: Apache-2.0

// Phenotype fork (0.3.1-hc.1): the native Windows surface lives in `src/winapp.rs`
// and is exercised by `tests/winapp_cli.rs`. This suite keeps the shared half
// exact on Windows: jcode and kcode are recognised as resumable agents and their
// resume argv is `<executable> --resume <id>` (a flag, not a subcommand).
#![cfg(windows)]

use herdr_revive::model::{AgentKind, AgentSessionMode, CommandSpec, Config, agent_launcher};

#[test]
fn windows_recognises_jcode_and_kcode_session_identity() {
    let id = "01234567-89ab-cdef-0123-456789abcdef";
    for (agent, executable) in [(AgentKind::Jcode, "jcode"), (AgentKind::Kcode, "kcode")] {
        assert_eq!(AgentKind::from_name(executable), Some(agent));
        assert_eq!(agent.name(), executable);
        assert_eq!(agent.executable(), executable);
        assert_eq!(agent_launcher(&[executable.to_string()]), Some(agent));

        let command = CommandSpec::Agent {
            executable: executable.into(),
            agent,
            session_id: id.into(),
            session_mode: AgentSessionMode::Resume,
            claude_config_dir: None,
            claude_home: None,
            null_stdio: [false; 3],
        };
        assert_eq!(command.argv().unwrap(), [executable, "--resume", id]);
    }
    assert!(AgentKind::from_name("jcode-dev").is_none());

    let mut cfg = Config::default();
    cfg.agent_extra_args
        .insert("jcode".into(), vec!["--model".into(), "m".into()]);
    cfg.agent_extra_args
        .insert("kcode".into(), vec!["--model".into(), "m".into()]);
    cfg.validate().unwrap();
}

/// A real `jcode` session ID is `session_<label>_<epoch_ms>_<hex>`, not a UUID.
/// Validating it as a UUID would refuse every session jcode actually writes, so
/// the exact-resume path is checked against a real-shaped ID per agent.
#[test]
fn windows_accepts_a_real_jcode_session_id_but_not_for_a_uuid_agent() {
    let jcode_id = "session_skunk_1795441925087_84bbe7a2ab1c937a";
    for (agent, executable) in [(AgentKind::Jcode, "jcode"), (AgentKind::Kcode, "kcode")] {
        let command = CommandSpec::Agent {
            executable: executable.into(),
            agent,
            session_id: jcode_id.into(),
            session_mode: AgentSessionMode::Resume,
            claude_config_dir: None,
            claude_home: None,
            null_stdio: [false; 3],
        };
        assert_eq!(
            command.argv().unwrap(),
            [executable, "--resume", jcode_id],
            "{executable} must resume a real jcode-shaped session ID"
        );
    }

    let uuid_agent = CommandSpec::Agent {
        executable: "claude".into(),
        agent: AgentKind::Claude,
        session_id: jcode_id.into(),
        session_mode: AgentSessionMode::Resume,
        claude_config_dir: None,
        claude_home: None,
        null_stdio: [false; 3],
    };
    assert!(
        uuid_agent.argv().is_err(),
        "a UUID-addressed agent must not accept a jcode-shaped ID"
    );

    let malformed = CommandSpec::Agent {
        executable: "jcode".into(),
        agent: AgentKind::Jcode,
        session_id: "session_bad id".into(),
        session_mode: AgentSessionMode::Resume,
        claude_config_dir: None,
        claude_home: None,
        null_stdio: [false; 3],
    };
    assert!(
        malformed.argv().is_err(),
        "whitespace is never a session ID"
    );
}
