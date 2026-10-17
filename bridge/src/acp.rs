use crate::{
    auth::{AuthorizationClass, Device},
    config::Adapter,
    App,
};
use axum::extract::ws::{Message, WebSocket};
use futures_util::StreamExt;
use serde_json::Value;
use std::sync::Arc;
use tokio::{
    io::{AsyncBufReadExt, AsyncWriteExt, BufReader},
    process::Command,
    sync::mpsc,
};

#[derive(Clone)]
pub struct Open {
    pub owner: String,
    authorization: AuthorizationClass,
    pub adapter: Adapter,
    pub mode: String,
    pub history: Option<std::path::PathBuf>,
    pub runtime: Arc<std::sync::Mutex<Option<Arc<crate::runtime::Runtime>>>>,
}

impl Open {
    pub fn new(
        owner: String,
        adapter: Adapter,
        mode: String,
        authorization: AuthorizationClass,
        history: Option<std::path::PathBuf>,
        runtime: Arc<std::sync::Mutex<Option<Arc<crate::runtime::Runtime>>>>,
    ) -> Self {
        Self {
            owner,
            adapter,
            mode,
            authorization,
            history,
            runtime,
        }
    }

    pub fn authorization(&self) -> AuthorizationClass {
        self.authorization
    }

    pub fn authorizes(&self, device: &Device, authorization: AuthorizationClass) -> bool {
        self.owner == device.device_id && self.authorization == authorization
    }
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

pub async fn proxy(mut ws: WebSocket, app: Arc<App>, open: Open, device: Device, mut cursor: u64) {
    let mut shutdown = app.shutdown.subscribe();
    let runtime = {
        let mut slot = open.runtime.lock().unwrap();
        if let Some(runtime) = slot.as_ref() {
            runtime.clone()
        } else {
            let (input, receiver) = mpsc::channel(64);
            let runtime = match open.history.clone() {
                Some(path) => crate::runtime::Runtime::persistent(input, path),
                None => crate::runtime::Runtime::new(input),
            };
            let supervisor = tokio::spawn(supervise(
                app.clone(),
                open.clone(),
                device.clone(),
                runtime.clone(),
                receiver,
            ));
            runtime.set_supervisor(supervisor);
            *slot = Some(runtime.clone());
            runtime
        }
    };
    let Ok(_attachment) = runtime.attach(cursor) else {
        let _ = ws
            .send(Message::Close(Some(axum::extract::ws::CloseFrame {
                code: 4009,
                reason: "connection attached or cursor invalid; resync required".into(),
            })))
            .await;
        return;
    };
    loop {
        let notified = runtime.changed.notified();
        if *shutdown.borrow() {
            break;
        }
        let Ok((frames, ended)) = runtime.after(cursor) else {
            let _ = ws
                .send(Message::Close(Some(axum::extract::ws::CloseFrame {
                    code: 4009,
                    reason: "replay cursor expired; resync required".into(),
                })))
                .await;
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
            changed = shutdown.changed() => {
                if changed.is_err() || *shutdown.borrow() { break; }
            }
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

pub(super) async fn supervise(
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
    let mut policy = crate::acp_policy::Policy::new(open.authorization);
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
                if value.get("method").and_then(Value::as_str).is_some() {
                    if !policy.permits(&value, &open, &device, &app) { break; }
                    if let Some(key) = id(&value) {
                        if policy.pending.insert(key,value.clone()).is_some() { break; }
                    }
                } else if let Some(key) = id(&value) {
                    if open.authorization == AuthorizationClass::WebReadOnly { break; }
                    if !policy.agent_pending.remove(&key).is_some_and(|session| policy.owned.contains(&session)) { break; }
                } else { break; }
                if stdin.write_all(raw.as_bytes()).await.is_err() || stdin.write_all(b"\n").await.is_err() { break; }
            }
            from_agent = rx.recv() => {
                let Some(raw) = from_agent else { break; };
                let Some(mut value) = valid_frame(&raw) else { break; };
                policy.update(&value);
                if value.get("method").is_some() {
                    if let Some(key) = id(&value) {
                        let session = value["params"]["sessionId"].as_str().or_else(|| value["params"]["_meta"]["io.phenotype/sessionId"].as_str()).unwrap_or("").to_owned();
                        if open.authorization == AuthorizationClass::WebReadOnly || !policy.owned.contains(&session) {
                            let result = if value["method"] == "session/request_permission" {
                                serde_json::json!({"outcome":{"outcome":"cancelled"}})
                            } else { serde_json::json!({"action":"cancel"}) };
                            let reply = serde_json::json!({"jsonrpc":"2.0","id":value["id"],"result":result}).to_string();
                            if stdin.write_all(format!("{reply}\n").as_bytes()).await.is_err() { break; }
                            continue;
                        }
                        if policy.agent_pending.insert(key,session.clone()).is_some() { break; }
                        if let Some(notifications)=&app.notifications {notifications.enqueue(app.clone(),&device,&open.adapter.harness_id,&session,"decision_required");}
                    }
                } else if let Some(key) = id(&value) {
                    let completed=policy.pending.get(&key).filter(|r|r["method"]=="session/prompt").and_then(|r|r["params"]["sessionId"].as_str()).map(str::to_owned);
                    let initializing = policy.pending.get(&key).is_some_and(|request| request["method"] == "initialize");
                    if !policy.response(&key,&mut value,&device,&app) { break; }
                    if initializing && value.get("result").is_some() { runtime.set_hello(value["result"].clone()); }
                    if value.get("result").is_some(){if let (Some(notifications),Some(session))=(&app.notifications,completed){notifications.enqueue(app.clone(),&device,&open.adapter.harness_id,&session,"turn_finished");}}
                } else { break; }
                if runtime.append(value.to_string()).is_err() { break; }
            }
        }
    }
    let _ = child.kill().await;
    runtime.end();
}

#[cfg(test)]
#[path = "acp_tests.rs"]
mod tests;
