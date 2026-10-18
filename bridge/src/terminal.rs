use crate::{auth::Device, config::TerminalBinding, pty::Pty, App};
use axum::extract::ws::{Message, WebSocket};
use base64::Engine;
use serde_json::{json, Value};
use std::{
    io::{self, Read},
    sync::{atomic::Ordering, Arc},
    time::{Duration, Instant},
};
use tokio::sync::watch;

#[derive(Clone)]
pub struct Open {
    pub owner: String,
    pub token_hash: String,
    pub binding: String,
    pub input: bool,
    pub pty: Arc<Pty>,
}

fn binding<'a>(app: &'a App, device: &Device, id: &str) -> io::Result<&'a TerminalBinding> {
    app.config
        .terminals
        .iter()
        .find(|t| t.terminal_id == id && device.workspaces.contains(&t.workspace_id))
        .ok_or_else(|| io::Error::new(io::ErrorKind::PermissionDenied, "terminal unavailable"))
}

fn verify(app: &App, terminal: &TerminalBinding) -> io::Result<()> {
    let program = app
        .config
        .herdr
        .as_ref()
        .ok_or_else(|| io::Error::other("Herdr not configured"))?;
    let mut child = std::process::Command::new(program)
        .args([
            "--session",
            &terminal.herdr_session,
            "pane",
            "get",
            &terminal.pane_id,
        ])
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::null())
        .spawn()?;
    let deadline = Instant::now() + Duration::from_secs(3);
    let status = loop {
        if let Some(status) = child.try_wait()? {
            break status;
        }
        if Instant::now() > deadline {
            let _ = child.kill();
            let _ = child.wait();
            return Err(io::Error::new(
                io::ErrorKind::TimedOut,
                "Herdr lookup timed out",
            ));
        }
        std::thread::sleep(Duration::from_millis(10));
    };
    if !status.success() {
        return Err(io::Error::other("Herdr pane lookup failed"));
    }
    let mut bytes = Vec::new();
    child
        .stdout
        .take()
        .unwrap()
        .take(65537)
        .read_to_end(&mut bytes)?;
    if bytes.len() > 65536 {
        return Err(io::Error::other("Herdr response too large"));
    }
    let value: Value = serde_json::from_slice(&bytes).map_err(io::Error::other)?;
    let body = value.get("result").unwrap_or(&value);
    let pane = body.get("pane").unwrap_or(body);
    let cwd = pane["cwd"]
        .as_str()
        .and_then(|p| std::fs::canonicalize(p).ok());
    let root = app.config.workspaces[&terminal.workspace_id].canonicalize()?;
    if pane["pane_id"] != terminal.pane_id
        || pane["agent_session"]["value"] != terminal.session_id
        || pane["agent_session"]["agent"] != terminal.agent_name
        || !cwd.is_some_and(|p| p.starts_with(root))
    {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "pane/session/workspace identity mismatch",
        ));
    }
    Ok(())
}

fn run(app: &App, target: &TerminalBinding, args: &[&str]) -> io::Result<Value> {
    let program = app
        .config
        .herdr
        .as_ref()
        .ok_or_else(|| io::Error::other("Herdr not configured"))?;
    let mut command = std::process::Command::new(program);
    command
        .args(["--session", &target.herdr_session])
        .args(args)
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::null());
    let output = command.output()?;
    if !output.status.success() {
        return Err(io::Error::other("Herdr request failed"));
    }
    let body: Value = serde_json::from_slice(&output.stdout).map_err(io::Error::other)?;
    if body.get("error").is_some() {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "Herdr rejected request",
        ));
    }
    Ok(body.get("result").cloned().unwrap_or(body))
}

/// Raises/foregrounds the pane behind `target` so an operator sees it.
///
/// Herdr's `agent focus` resolves an agent target by public pane id first, then
/// by unique agent name, so the pane id is authoritative and unambiguous.
pub fn focus(app: &App, device: &Device, params: &Value) -> io::Result<Value> {
    let name = params["terminalId"]
        .as_str()
        .ok_or_else(|| io::Error::other("terminalId required"))?;
    let target = binding(app, device, name)?;
    verify(app, target)?;
    let result = run(app, target, &["agent", "focus", &target.pane_id])?;
    let agent = result["agent"].clone();
    if agent["pane_id"] != target.pane_id {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "Herdr focused an unexpected pane",
        ));
    }
    // Second gate: confirm the raise actually landed, reading the TARGET pane's
    // OWN `focused` flag via `pane get <pane_id>`. A per-pane lookup is not
    // scoped to any tab or workspace, so a cross-tab target verifies correctly.
    //
    // `pane edges --current` is deliberately NOT used here: it reflects the
    // ATTACHED UI TAB, not programmatic focus. After `agent focus` moves focus
    // to a pane in another tab or workspace, `--current` still reports the old
    // attached tab's layout, so a layout read yields a false negative for every
    // cross-tab target. Only a rejected raise may be reported as a failure.
    let pane = run(app, target, &["pane", "get", &target.pane_id])?;
    let pane = pane.get("pane").unwrap_or(&pane);
    if pane["pane_id"] != target.pane_id || pane["focused"] != json!(true) {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "Herdr did not raise the requested pane",
        ));
    }
    Ok(json!({"focused":true,"terminalId":name,"paneId":target.pane_id,
        "sessionId":target.session_id,"verifiedPaneId":target.pane_id,"agent":agent}))
}

/// Reports whether Herdr can raise panes, so advertisement is never a literal.
pub fn focus_available(app: &App) -> bool {
    app.config.herdr.is_some() && !app.config.terminals.is_empty()
}

pub fn handle(app: &App, device: &Device, method: &str, params: &Value) -> io::Result<Value> {
    let id = params["connectionId"]
        .as_str()
        .ok_or_else(|| io::Error::other("connectionId required"))?;
    if uuid::Uuid::parse_str(id).is_err() {
        return Err(io::Error::other("connectionId must be UUID"));
    }
    let mut opens = app.terminals.lock().unwrap();
    if method == "terminal/attach" {
        let name = params["terminalId"]
            .as_str()
            .ok_or_else(|| io::Error::other("terminalId required"))?;
        let input = params["input"].as_bool().unwrap_or(false);
        let target = binding(app, device, name)?;
        if let Some(existing) = opens.get(id) {
            if existing.owner != device.device_id
                || existing.binding != name
                || existing.input != input
            {
                return Err(io::Error::other("terminal identity mismatch"));
            }
        } else {
            if opens.len() >= 16 {
                return Err(io::Error::other("terminal capacity reached"));
            }
            verify(app, target)?;
            let mut args = vec![
                "--session".into(),
                target.herdr_session.clone(),
                "agent".into(),
                "attach".into(),
                target.pane_id.clone(),
            ];
            if input {
                args.push("--takeover".into());
            }
            let pty = Pty::start(
                app.config.herdr.as_ref().unwrap(),
                &args,
                &app.config.workspaces[&target.workspace_id],
                80,
                24,
            )?;
            opens.insert(
                id.into(),
                Open {
                    owner: device.device_id.clone(),
                    token_hash: device.token_hash.clone(),
                    binding: name.into(),
                    input,
                    pty,
                },
            );
        }
        return Ok(
            json!({"connectionId":id,"endpoint":format!("/terminal/{id}"),"paneId":target.pane_id,"sessionId":target.session_id,"input":input}),
        );
    }
    let open = opens
        .get(id)
        .filter(|o| o.owner == device.device_id)
        .ok_or_else(|| io::Error::other("terminal unknown"))?;
    binding(app, device, &open.binding)?;
    match method {
        "terminal/input" if open.input => {
            let bytes = base64::engine::general_purpose::STANDARD
                .decode(params["data"].as_str().unwrap_or(""))
                .map_err(io::Error::other)?;
            open.pty.input(bytes)?;
            Ok(json!({"queued":true}))
        }
        "terminal/resize" => {
            let cols = params["cols"]
                .as_u64()
                .and_then(|n| u16::try_from(n).ok())
                .unwrap_or(0);
            let rows = params["rows"]
                .as_u64()
                .and_then(|n| u16::try_from(n).ok())
                .unwrap_or(0);
            open.pty.resize(cols, rows)?;
            Ok(json!({"resized":true}))
        }
        "terminal/detach" => {
            let open = opens.remove(id).unwrap();
            open.pty.stop();
            Ok(json!({"detached":true}))
        }
        _ => Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "terminal input not granted",
        )),
    }
}

pub async fn stream(
    mut socket: WebSocket,
    pty: Arc<Pty>,
    mut cursor: u64,
    mut shutdown: watch::Receiver<bool>,
) {
    let Ok(_attachment) = pty.attach(cursor) else {
        let _ = socket.send(Message::Close(None)).await;
        return;
    };
    loop {
        let wake = pty.changed.notified();
        if *shutdown.borrow() {
            break;
        }
        let Ok(frames) = pty.frames(cursor) else {
            let _ = socket
                .send(Message::Close(Some(axum::extract::ws::CloseFrame {
                    code: 4009,
                    reason: "terminal replay expired".into(),
                })))
                .await;
            break;
        };
        for frame in frames {
            cursor = frame.sequence;
            if socket
                .send(Message::Text(serde_json::to_string(&frame).unwrap().into()))
                .await
                .is_err()
            {
                return;
            }
        }
        if pty.ended.load(Ordering::Acquire) {
            break;
        }
        tokio::select! {
            _ = wake => {},
            changed = shutdown.changed() => {
                if changed.is_err() || *shutdown.borrow() { break; }
            }
            message = socket.recv() => {
                if matches!(message,None|Some(Err(_))|Some(Ok(Message::Close(_)))) { break; }
            }
        }
    }
}
