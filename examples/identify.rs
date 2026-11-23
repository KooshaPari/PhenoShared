// SPDX-FileCopyrightText: 2026 Su Kang Yin <paradyse@gmail.com>
// SPDX-License-Identifier: Apache-2.0

//! Explain what a pane's terminal title identifies, without touching a live session.
//!
//! The title join can answer nothing for three different reasons, and the
//! remedy differs for each: the title may name no session at all, the store may
//! hold no record for that folder, or several records may share the short name.
//! `herdr-revive status` reports the outcome, not the reason, so this example
//! prints each step:
//!
//! ```text
//! herdr-revive identify --title "jcode:c:fox" --cwd C:\src\app
//! ```

use clap::Parser;
use herdr_revive::model::AgentKind;
use herdr_revive::session_store;

#[derive(Parser)]
struct Cli {
    /// Terminal title exactly as Herdr reports it.
    #[arg(long)]
    title: String,
    /// Working directory of the pane.
    #[arg(long)]
    cwd: String,
    /// Foreground pid, when it is known.
    #[arg(long)]
    pid: Option<u32>,
    /// Which harness's store to read: `jcode` or `kcode`.
    #[arg(long, default_value = "jcode")]
    agent: String,
}

fn main() {
    let cli = Cli::parse();
    let agent = match cli.agent.as_str() {
        "jcode" => AgentKind::Jcode,
        "kcode" => AgentKind::Kcode,
        other => {
            eprintln!("identify: unknown agent `{other}`: use jcode or kcode");
            std::process::exit(2);
        }
    };
    match session_store::sessions_dir(agent) {
        Some(dir) => println!("store: {}", dir.display()),
        None => {
            println!("store: unknown (no home directory in this environment)");
            return;
        }
    }
    let Some(name) = session_store::short_name_from_title(&cli.title) else {
        println!("title: names no session");
        return;
    };
    println!("title: names session `{name}`");
    match session_store::find_session(agent, &name, &cli.cwd, cli.pid) {
        Some(id) => println!("session: {id}"),
        None => println!("session: none: no record of `{name}` for this folder is unique"),
    }
}
