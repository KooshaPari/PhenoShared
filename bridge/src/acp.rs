use crate::{auth::Device, config::Adapter, App};
use axum::extract::ws::{Message, WebSocket};
use futures_util::{SinkExt, StreamExt};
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

pub async fn proxy(mut ws: WebSocket, app: Arc<App>, open: Open, device: Device) {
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
            let _ = ws.send(Message::Close(None)).await;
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
    loop {
        tokio::select! {
            incoming = ws.next() => {
                let Some(Ok(Message::Text(raw))) = incoming else { break; };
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
                if ws.send(Message::Text(raw.into())).await.is_err() { break; }
            }
        }
    }
    let _ = child.kill().await;
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn ids_keep_type() {
        assert_ne!(
            id(&serde_json::json!({"id":1})),
            id(&serde_json::json!({"id":"1"}))
        );
    }
}
