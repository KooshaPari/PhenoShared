use crate::{
    acp::Open,
    auth::{AuthorizationClass, Device},
    App,
};
use serde_json::{json, Value};
use std::sync::Arc;

pub struct Connection {
    pub device: Option<Device>,
    pub initialized: bool,
    authorization: AuthorizationClass,
}

impl Connection {
    pub fn new(device: Option<Device>) -> Self {
        Self::with_authorization(device, AuthorizationClass::Native)
    }

    pub fn with_authorization(device: Option<Device>, authorization: AuthorizationClass) -> Self {
        Self {
            device,
            initialized: false,
            authorization,
        }
    }
}

fn error(id: Value, code: i64, message: &str) -> Value {
    json!({"jsonrpc":"2.0","id":id,"error":{"code":code,"message":message}})
}

fn opened(id: &str, open: &Open) -> Value {
    let runtime = open.runtime.lock().unwrap();
    json!({"connectionId":id,"endpoint":format!("/acp/{id}"),"transportVersion":"1",
        "replay":true,"agentHello":runtime.as_ref().and_then(|r| r.hello()),
        "ended":runtime.as_ref().is_some_and(|r| r.ended())})
}

pub fn handle(app: &Arc<App>, connection: &mut Connection, req: Value) -> Value {
    let id = req.get("id").cloned().unwrap_or(Value::Null);
    if req.get("jsonrpc").and_then(Value::as_str) != Some("2.0")
        || !(id.is_number() || id.is_string())
    {
        return error(id, -32600, "invalid request");
    }
    let Some(method) = req.get("method").and_then(Value::as_str) else {
        return error(id, -32600, "method required");
    };
    let params = req.get("params").cloned().unwrap_or(json!({}));
    if method == "bridge/initialize" {
        if !params
            .get("protocolVersions")
            .and_then(Value::as_array)
            .is_some_and(|v| v.contains(&json!("1")))
        {
            return error(id, -32001, "protocol version unsupported");
        }
        if connection.device.is_none() {
            connection.device = params
                .get("authToken")
                .and_then(Value::as_str)
                .and_then(|t| app.registry.authenticate(t));
        }
        let Some(device) = &connection.device else {
            return error(id, -32002, "unauthorized");
        };
        if params.get("deviceId").and_then(Value::as_str) != Some(&device.device_id) {
            return error(id, -32002, "device mismatch");
        }
        if app
            .registry
            .authenticate_token_hash(&device.token_hash)
            .is_none()
        {
            return error(id, -32002, "device revoked");
        }
        connection.initialized = true;
        let adapters: Vec<Value> = app
            .config
            .adapters
            .iter()
            .map(|a| {
                json!({
                    "harnessId":a.harness_id,"displayName":a.display_name,"adapterVersion":"0.1",
                    "acp":{"available":a.executable.is_file(),"transport":"websocket"},
                    "capabilities":{"acpProxy":"1"}
                })
            })
            .collect();
        let terminals = crate::terminal::readiness(app, device);
        let terminal_ready = terminals.iter().any(|t| t["focusAvailable"] == true);
        let mut capabilities = json!({"filesList":"1","filesRead":"1","filesWrite":"1","filesDiff":"1","filesPreview":"1"});
        if terminal_ready {
            for key in [
                "terminalAttach",
                "terminalInput",
                "terminalResize",
                "terminalFocus",
            ] {
                capabilities[key] = json!("1");
            }
        }
        if app.notifications.is_some() {
            capabilities["notifications"] = json!("1");
        }
        if connection.authorization == AuthorizationClass::WebReadOnly {
            capabilities = json!({});
        }
        return json!({"jsonrpc":"2.0","id":id,"result":{
            "protocolVersion":"1","bridgeInstanceId":app.instance_id,
            "hostId":app.config.host_id,"hostName":app.config.host_name,
            "adapters":adapters,"capabilities":capabilities,
            "workspaces":device.workspaces,
            "terminals":if connection.authorization == AuthorizationClass::Native{terminals}else{vec![]}
        }});
    }
    if !connection.initialized {
        return error(id, -32003, "initialize first");
    }
    let Some(device) = &connection.device else {
        return error(id, -32002, "unauthorized");
    };
    if app
        .registry
        .authenticate_token_hash(&device.token_hash)
        .is_none()
    {
        return error(id, -32002, "device revoked");
    }
    if connection.authorization == AuthorizationClass::WebReadOnly
        && !matches!(method, "bridge/health" | "acp/open" | "acp/close")
    {
        return error(id, -32004, "read-only connection");
    }
    let result = match method {
        "bridge/health" => Ok(json!({"ready":true,"hostId":app.config.host_id,
            "bridgeInstanceId":app.instance_id,"remoteTls":app.config.tls.is_some(),
            "apns":app.notifications.is_some(),
            "herdrTerminal":crate::terminal::readiness(app, device).iter().any(|t|t["focusAvailable"] == true)})),
        "acp/open" => {
            let harness = params
                .get("harnessId")
                .and_then(Value::as_str)
                .unwrap_or("");
            let mode = params.get("mode").and_then(Value::as_str).unwrap_or("");
            if mode != "browse" {
                Err("mode unsupported")
            } else if let Some(adapter) = app
                .config
                .adapters
                .iter()
                .find(|a| a.harness_id == harness && a.executable.is_file())
            {
                let Some(connection_id) = params.get("connectionId").and_then(Value::as_str) else {
                    return error(id, -32602, "client-generated connectionId required");
                };
                if uuid::Uuid::parse_str(connection_id).is_err() {
                    return error(id, -32602, "connectionId must be UUID");
                }
                let connection_id = connection_id.to_owned();
                let mut opens = app.opens.lock().unwrap();
                if let Some(existing) = opens.get(&connection_id) {
                    if !existing.authorizes(device, connection.authorization)
                        || existing.adapter.harness_id != harness
                        || existing.mode != mode
                        || existing.adapter.executable != adapter.executable
                        || existing.adapter.args != adapter.args
                    {
                        return error(id, -32004, "connection identity mismatch");
                    }
                    return json!({"jsonrpc":"2.0","id":id,"result":opened(&connection_id,existing)});
                }
                if opens.len() >= 32 {
                    return error(id, -32004, "connection capacity reached");
                }
                opens.insert(
                    connection_id.clone(),
                    Open::new(
                        device.device_id.clone(),
                        adapter.clone(),
                        mode.into(),
                        connection.authorization,
                        crate::connections::history_path(&app.config, &connection_id).ok(),
                        Arc::new(std::sync::Mutex::new(None)),
                    ),
                );
                if crate::connections::save(
                    &app.config,
                    &connection_id,
                    opens.get(&connection_id).unwrap(),
                )
                .is_err()
                {
                    opens.remove(&connection_id);
                    return error(id, -32004, "connection persistence failed");
                }
                Ok(opened(&connection_id, opens.get(&connection_id).unwrap()))
            } else {
                Err("adapter unavailable")
            }
        }
        "acp/close" => {
            let key = params
                .get("connectionId")
                .and_then(Value::as_str)
                .unwrap_or("");
            let mut opens = app.opens.lock().unwrap();
            if opens
                .get(key)
                .is_some_and(|o| o.authorizes(device, connection.authorization))
            {
                if crate::connections::close(&app.config, key).is_err() {
                    return error(id, -32004, "connection close persistence failed");
                }
                if let Some(open) = opens.remove(key) {
                    if let Some(runtime) = open.runtime.lock().unwrap().as_ref() {
                        runtime.stop.notify_one();
                    }
                }
                Ok(json!({"closed":true}))
            } else {
                Err("connection unknown")
            }
        }
        "terminal/focus" => crate::terminal::focus(app, device, &params)
            .map_err(|_| "terminal focus denied or unavailable"),
        "terminal/attach" | "terminal/input" | "terminal/resize" | "terminal/detach" => {
            crate::terminal::handle(app, device, method, &params)
                .map_err(|_| "terminal operation denied or unavailable")
        }
        "notifications/register" | "notifications/revoke" => app
            .notifications
            .as_ref()
            .ok_or("notifications unavailable")
            .and_then(|n| {
                n.handle(device, method, &params)
                    .map_err(|_| "notification registration failed")
            }),
        "files/list" => crate::files::list(app, device, &params).map_err(|_| "file access denied"),
        "files/read" | "files/preview" => {
            crate::files::read(app, device, &params).map_err(|_| "file access denied")
        }
        "files/diff" => crate::files::diff(app, device, &params).map_err(|_| "diff unavailable"),
        "files/write" => {
            crate::files::write(app, device, &params).map_err(|_| "file access denied")
        }
        _ => return error(id, -32601, "method not found"),
    };
    match result {
        Ok(value) => json!({"jsonrpc":"2.0","id":id,"result":value}),
        Err(message) => error(id, -32004, message),
    }
}
