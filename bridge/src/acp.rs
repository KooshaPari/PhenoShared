use crate::{auth::Device, config::Adapter, App};
use axum::extract::ws::{Message, WebSocket};
use futures_util::StreamExt;
use serde_json::Value;
use std::{collections::HashSet, sync::Arc};
use tokio::{
    io::{AsyncBufReadExt, AsyncWriteExt, BufReader},
    process::Command,
    sync::mpsc,
};

#[derive(Clone)]
pub struct Open {
    pub owner: String,
    pub adapter: Adapter,
    pub mode: String,
    pub runtime: Arc<std::sync::Mutex<Option<Arc<crate::runtime::Runtime>>>>,
}

fn id(value: &Value) -> Option<String> {
    let id = value.get("id")?;
    if id.is_string() || id.is_number() {
        Some(id.to_string())
    } else {
        None
    }
}

fn valid_frame(raw: &str) -> Option<Value> {
    let value: Value = serde_json::from_str(raw).ok()?;
    if value.get("jsonrpc")?.as_str()? != "2.0" {
        return None;
    }
    Some(value)
}

fn inside(device: &Device, app: &App, path: &str) -> bool {
    let Ok(target) = std::fs::canonicalize(path) else {
        return false;
    };
    device
        .workspaces
        .iter()
        .filter_map(|name| app.config.workspaces.get(name))
        .filter_map(|root| std::fs::canonicalize(root).ok())
        .any(|root| target.starts_with(root))
}

fn permitted_client_request(
    value: &Value,
    open: &Open,
    device: &Device,
    app: &App,
    owned: &HashSet<String>,
) -> bool {
    let Some(method) = value.get("method").and_then(Value::as_str) else {
        return true;
    };
    let params = value.get("params").unwrap_or(&Value::Null);
    match method {
        "initialize" => true,
        "session/list" => true,
        "session/new" if open.mode == "new" => {
            params
                .get("cwd")
                .and_then(Value::as_str)
                .is_some_and(|p| inside(device, app, p))
                && params
                    .get("mcpServers")
                    .and_then(Value::as_array)
                    .is_some_and(Vec::is_empty)
        }
        "session/load" if open.mode == "browse" => {
            params
                .get("cwd")
                .and_then(Value::as_str)
                .is_some_and(|p| inside(device, app, p))
                && params
                    .get("mcpServers")
                    .and_then(Value::as_array)
                    .is_some_and(Vec::is_empty)
                && params.get("_meta").is_none()
                && params.get("additionalDirectories").is_none()
        }
        "session/prompt" | "session/cancel" => params
            .get("sessionId")
            .and_then(Value::as_str)
            .is_some_and(|s| owned.contains(s)),
        _ => false,
    }
}

pub async fn proxy(mut ws: WebSocket, app: Arc<App>, open: Open, device: Device, mut cursor: u64) {
    let runtime = {
        let mut slot = open.runtime.lock().unwrap();
        slot.get_or_insert_with(|| {
            let (input, receiver) = mpsc::channel(64);
            let runtime = crate::runtime::Runtime::new(input);
            tokio::spawn(supervise(
                app.clone(),
                open.clone(),
                device.clone(),
                runtime.clone(),
                receiver,
            ));
            runtime
        })
        .clone()
    };
    let Ok(_attachment) = runtime.attach(cursor) else {
        let _ = ws.send(Message::Close(None)).await;
        return;
    };
    loop {
        let notified = runtime.changed.notified();
        let Ok((frames, ended)) = runtime.after(cursor) else {
            break;
        };
        for (sequence, raw) in frames {
            if ws.send(Message::Text(raw.into())).await.is_err() {
                return;
            }
            cursor = sequence;
        }
        if ended {
            break;
        }
        tokio::select! {
            _ = notified => {},
            incoming = ws.next() => {
                match incoming {
                    Some(Ok(Message::Text(raw))) => {
                        if runtime.input.send(raw.to_string()).await.is_err() { break; }
                    }
                    Some(Ok(Message::Ping(_))) | Some(Ok(Message::Pong(_))) => {},
                    _ => break,
                }
            }
        }
    }
}

async fn supervise(
    app: Arc<App>,
    open: Open,
    device: Device,
    runtime: Arc<crate::runtime::Runtime>,
    mut input: mpsc::Receiver<String>,
) {
    let mut child = match Command::new(&open.adapter.executable)
        .args(&open.adapter.args)
        .kill_on_drop(true)
        .stdin(std::process::Stdio::piped())
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::null())
        .spawn()
    {
        Ok(child) => child,
        Err(_) => {
            runtime.end();
            return;
        }
    };
    let Some(mut stdin) = child.stdin.take() else {
        return;
    };
    let Some(stdout) = child.stdout.take() else {
        return;
    };
    let (tx, mut rx) = mpsc::channel::<String>(64);
    tokio::spawn(async move {
        let mut lines = BufReader::new(stdout).lines();
        while let Ok(Some(line)) = lines.next_line().await {
            if tx.send(line).await.is_err() {
                break;
            }
        }
    });
    let mut client_pending = HashSet::new();
    let mut agent_pending = HashSet::new();
    let mut owned = HashSet::new();
    let mut new_requests = HashSet::new();
    let mut lifecycle = tokio::time::interval(std::time::Duration::from_secs(30));
    loop {
        tokio::select! {
            _ = lifecycle.tick() => {
                if runtime.detached_expired() || app.registry.authenticate_token_hash(&device.token_hash).is_none() { break; }
            },
            _ = runtime.stop.notified() => { break; },
            incoming = input.recv() => {
                if app.registry.authenticate_token_hash(&device.token_hash).is_none() { break; }
                let Some(raw) = incoming else { break; };
                let Some(value) = valid_frame(&raw) else { break; };
                if let Some(method) = value.get("method").and_then(Value::as_str) {
                    if !permitted_client_request(&value, &open, &device, &app, &owned) { break; }
                    if let Some(key) = id(&value) {
                        if !client_pending.insert(key.clone()) { break; }
                        if method == "session/new" { new_requests.insert(key); }
                    }
                } else if let Some(key) = id(&value) {
                    if !agent_pending.remove(&key) { break; }
                } else { break; }
                if stdin.write_all(raw.as_bytes()).await.is_err() || stdin.write_all(b"\n").await.is_err() { break; }
            }
            from_agent = rx.recv() => {
                let Some(raw) = from_agent else { break; };
                let Some(value) = valid_frame(&raw) else { break; };
                if value.get("method").is_some() {
                    if let Some(key) = id(&value) {
                        if !agent_pending.insert(key) { break; }
                    }
                } else if let Some(key) = id(&value) {
                    if !client_pending.remove(&key) { break; }
                    if new_requests.remove(&key) {
                        if let Some(session) = value.pointer("/result/sessionId").and_then(Value::as_str) {
                            owned.insert(session.to_owned());
                        }
                    }
                } else { break; }
                runtime.append(raw);
            }
        }
    }
    let _ = child.kill().await;
    runtime.end();
}

#[cfg(test)]
#[path = "acp_tests.rs"]
mod tests;
