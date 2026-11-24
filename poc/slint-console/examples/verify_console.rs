//! Nonvisual, end-to-end check of the desktop client's authenticated API compatibility.
//!
//! It drives the SAME `client` module the window uses (pulled in with `#[path]`), so a pass here
//! proves the real request path: loopback guard, bearer header, wire-contract decoding. It never
//! constructs a window, so it is safe on a headless or in-use desktop.
//!
//! Usage:
//!   cargo run --example verify_console -- --base http://127.0.0.1:8811 --token TOKEN
//!   OCGO_CONSOLE_TOKEN=... cargo run --example verify_console -- --base http://localhost:8792
//!
//! Exit codes: 0 both endpoints decoded, 1 transport/status/decode failure, 2 usage/endpoint guard.
//! The token is never printed.

// The example deliberately exercises a subset of the shared views, so a field it does not read is
// not dead code; allow it rather than silently dropping contract fields from the module.
#[allow(dead_code)]
#[path = "../src/client.rs"]
mod client;

fn main() {
    let mut base =
        std::env::var("OCGO_CONSOLE_URL").unwrap_or_else(|_| "http://127.0.0.1:8792".to_string());
    let mut token: Option<String> = None;

    let mut args = std::env::args().skip(1);
    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--base" => {
                if let Some(value) = args.next() {
                    base = value;
                }
            }
            "--token" => token = args.next(),
            "--help" | "-h" => {
                println!(
                    "verify_console [--base http://127.0.0.1:8792] [--token TOKEN]\n\
                     Nonvisual check of /api/status and /api/keys. Never opens a window."
                );
                return;
            }
            other => {
                eprintln!("verify_console: unknown argument {other}");
                std::process::exit(2);
            }
        }
    }

    let endpoint = match client::Endpoint::parse(&base) {
        Ok(endpoint) => endpoint,
        Err(err) => {
            eprintln!("verify_console: {err}");
            std::process::exit(2);
        }
    };
    let token = match token {
        Some(token) => token,
        None => match client::token_from_env_or_file() {
            Ok(token) => token,
            Err(err) => {
                eprintln!("verify_console: {err}");
                std::process::exit(2);
            }
        },
    };

    let client = client::Client::new(endpoint, token);
    let status = match client.status() {
        Ok(status) => status,
        Err(err) => {
            eprintln!("verify_console: /api/status: {err}");
            std::process::exit(1);
        }
    };
    let keys = match client.keys() {
        Ok(keys) => keys,
        Err(err) => {
            eprintln!("verify_console: /api/keys: {err}");
            std::process::exit(1);
        }
    };

    let rows = keys.rows();
    println!(
        "verify_console: base {} ok={} version {} keys total={} ready={} cooling={} rows={} pool_hosted={}",
        client.endpoint().as_str(),
        status.ok,
        if status.version.is_empty() { "?" } else { &status.version },
        status.keys.total,
        status.keys.ready,
        status.keys.cooling,
        rows.len(),
        status.pool.hosted
    );
    let family_count = status.families.len();
    let family_summary: Vec<String> = status
        .families
        .iter()
        .map(|(name, counts)| format!("{name}:{}/{}", counts.ready, counts.cooling))
        .collect();
    println!(
        "verify_console: families={family_count} [{}]",
        family_summary.join(" ")
    );
    if !status.families_without_ready_key.is_empty() {
        println!(
            "verify_console: families_without_ready_key={}",
            status.families_without_ready_key.join(",")
        );
    }
    for row in rows.iter().take(4) {
        println!(
            "verify_console: row provider={} status={} five_hour={:.1} weekly={:.1} monthly={:.1}",
            row.provider, row.status, row.five_hour, row.weekly, row.monthly
        );
    }
}
