//! Native desktop proof-of-concept: a Slint window over the ocgo console API.
//!
//! Deliberately a read-only client of the existing loopback console:
//!   ocgo console &            # the Go side keeps owning the listener, the token and the policy
//!   ocgo-desktop-poc          # this app only reads /api/status and /api/keys
//!
//! Usage: ocgo-desktop-poc [--base http://127.0.0.1:8792] [--token TOKEN]
//! The token comes from --token, OCGO_CONSOLE_TOKEN, or ~/.ocgo/console.token (0600).

mod client;

use std::sync::Arc;

use slint::{ComponentHandle, ModelRc, VecModel};

slint::include_modules!();

fn main() -> Result<(), slint::PlatformError> {
    let mut base = std::env::var("OCGO_CONSOLE_URL")
        .unwrap_or_else(|_| "http://127.0.0.1:8792".to_string());
    let mut token: Option<String> = None;
    let mut once = false;

    let mut args = std::env::args().skip(1);
    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--base" => {
                if let Some(value) = args.next() {
                    base = value;
                }
            }
            "--token" => token = args.next(),
            // Headless smoke test: refresh once, show the frame, quit. Lets a display-less host
            // (xvfb / CI) prove the Slint component actually instantiates and paints.
            "--once" => once = true,
            "--help" | "-h" => {
                println!(
                    "ocgo-desktop-poc [--base http://127.0.0.1:8792] [--token TOKEN] [--once]\n\
                     \n\
                     Reads the running console's /api/status and /api/keys.\n\
                     --once refreshes, paints one frame and exits (headless smoke test).\n\
                     Start it with: ocgo console --proxy"
                );
                return Ok(());
            }
            other => {
                eprintln!("ocgo-desktop-poc: unknown argument {other}");
                std::process::exit(2);
            }
        }
    }

    let endpoint = match client::Endpoint::parse(&base) {
        Ok(endpoint) => endpoint,
        Err(err) => {
            eprintln!("ocgo-desktop-poc: {err}");
            std::process::exit(2);
        }
    };
    let token = match token {
        Some(token) => token,
        None => match client::token_from_env_or_file() {
            Ok(token) => token,
            Err(err) => {
                eprintln!("ocgo-desktop-poc: {err}");
                eprintln!("start the console first (ocgo console) or pass --token");
                std::process::exit(2);
            }
        },
    };

    let client = Arc::new(client::Client::new(endpoint, token));
    let ui = AppWindow::new()?;
    ui.set_headline(format!("console {}", client.endpoint().as_str()).into());
    ui.set_subhead(
        "reading /api/status and /api/keys with the token the console owns"
            .into(),
    );

    let handle = ui.as_weak();
    let client_for_refresh = client.clone();
    ui.on_refresh(move || {
        let handle = handle.clone();
        let client = client_for_refresh.clone();
        if let Some(ui) = handle.upgrade() {
            ui.set_busy(true);
            ui.set_message("".into());
        }
        // Fetch off the UI thread: the console's own endpoints can take seconds when providers
        // are slow, and a blocked event loop in a window manager reads as a hung app.
        std::thread::spawn(move || {
            let result = client.status().and_then(|status| {
                client.keys().map(|keys| (status, keys))
            });
            let _ = slint::invoke_from_event_loop(move || {
                let Some(ui) = handle.upgrade() else { return };
                ui.set_busy(false);
                match result {
                    Ok((status, keys)) => {
                        ui.set_message(
                            if status.ok {
                                "".into()
                            } else {
                                "the console reports ok=false".into()
                            },
                        );
                        ui.set_total(status.keys.total);
                        ui.set_ready(status.keys.ready);
                        ui.set_cooling(status.keys.cooling);
                        ui.set_headline(
                            format!(
                                "ocgo {} · {} key(s) · pool {}",
                                if status.version.is_empty() { "?" } else { &status.version },
                                status.keys.total,
                                if status.pool.hosted { "hosted here" } else { "not mounted" }
                            )
                            .into(),
                        );
                        let mut subhead = format!(
                            "updated {} · env {}",
                            status.generated_at,
                            status.env_file
                        );
                        if !status.families_without_ready_key.is_empty() {
                            subhead.push_str(&format!(
                                " · NO READY KEY: {}",
                                status.families_without_ready_key.join(", ")
                            ));
                        }
                        ui.set_subhead(subhead.into());
                        ui.set_families(family_rows(&status));
                        ui.set_keys(key_rows(&keys));
                    }
                    Err(err) => {
                        ui.set_message(format!("{err}").into());
                    }
                }
                if once {
                    // Give the loop a moment to paint, then leave. A 0 ms quit would exit before
                    // the first frame, which would prove nothing.
                    let weak = handle.clone();
                    slint::Timer::single_shot(std::time::Duration::from_millis(400), move || {
                        if let Some(ui) = weak.upgrade() {
                            let _ = ui.hide();
                        }
                        let _ = slint::quit_event_loop();
                    });
                }
            });
        });
    });

    ui.invoke_refresh();
    ui.run()
}

fn family_rows(status: &client::Status) -> ModelRc<FamilyRow> {
    let rows: Vec<FamilyRow> = status
        .families
        .iter()
        .map(|(name, counts)| FamilyRow {
            name: name.as_str().into(),
            ready: counts.ready,
            cooling: counts.cooling,
        })
        .collect();
    ModelRc::new(VecModel::from(rows))
}

fn key_rows(keys: &client::Keys) -> ModelRc<KeyRow> {
    let rows: Vec<KeyRow> = keys
        .rows()
        .into_iter()
        .map(|row| KeyRow {
            name: row.name.into(),
            provider: row.provider.into(),
            status: row.status.into(),
            five_hour: row.five_hour,
            weekly: row.weekly,
            monthly: row.monthly,
            error: row.error.into(),
            detail: row.detail.into(),
        })
        .collect();
    ModelRc::new(VecModel::from(rows))
}

#[cfg(test)]
mod tests {
    use super::*;
    use slint::Model;

    #[test]
    fn family_rows_preserve_ready_and_cooling() {
        let mut status = client::Status::default();
        status.families.insert(
            "ocgo".into(),
            client::Counts {
                ready: 3,
                cooling: 1,
                total: 4,
            },
        );
        let rows = family_rows(&status);
        assert_eq!(rows.row_count(), 1);
        assert_eq!(rows.row_data(0).unwrap().ready, 3);
        assert_eq!(rows.row_data(0).unwrap().cooling, 1);
    }

    #[test]
    fn key_rows_carry_every_window_through_the_binding() {
        let keys: client::Keys = serde_json::from_str(
            r#"{"keys":[{"name":"OC_1_API_KEY","provider":"ocgo","status":"ready",
                 "windows":[{"kind":"5h","usedPercent":12.0},
                            {"kind":"Weekly","usedPercent":34.0},
                            {"kind":"Monthly","usedPercent":56.0}]}]}"#,
        )
        .expect("parse");
        let rows = key_rows(&keys);
        assert_eq!(rows.row_count(), 1);
        let row = rows.row_data(0).unwrap();
        assert_eq!(row.five_hour, 12.0);
        assert_eq!(row.weekly, 34.0);
        assert_eq!(row.monthly, 56.0);
        assert_eq!(row.name.as_str(), "OC_1_API_KEY");
    }
}
