use crate::{
    acp::Open,
    auth::{AuthorizationClass, Device},
    App,
};
use serde_json::Value;
use std::collections::{HashMap, HashSet};

#[derive(Default)]
pub struct Policy {
    pub pending: HashMap<String, Value>,
    pub agent_pending: HashMap<String, String>,
    pub owned: HashSet<String>,
    known: HashMap<String, String>,
    controllers: Vec<String>,
    authorization: AuthorizationClass,
}

pub fn inside(device: &Device, app: &App, path: &str) -> bool {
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

impl Policy {
    pub fn new(authorization: AuthorizationClass) -> Self {
        Self {
            authorization,
            ..Self::default()
        }
    }

    pub fn permits(&self, value: &Value, open: &Open, device: &Device, app: &App) -> bool {
        if open.authorization() == AuthorizationClass::WebReadOnly {
            let method = value.get("method").and_then(Value::as_str);
            if !matches!(method, Some("initialize" | "session/list" | "session/load"))
                || value.pointer("/params/_meta").is_some()
            {
                return false;
            }
        }
        let Some(method) = value.get("method").and_then(Value::as_str) else {
            return true;
        };
        let params = value.get("params").unwrap_or(&Value::Null);
        match method {
            "initialize" | "session/list" => true,
            "session/load" if open.mode == "browse" => {
                let Some(session) = params.get("sessionId").and_then(Value::as_str) else {
                    return false;
                };
                let Some(cwd) = params.get("cwd").and_then(Value::as_str) else {
                    return false;
                };
                self.known.get(session).is_some_and(|p| p == cwd)
                    && inside(device, app, cwd)
                    && params
                        .get("mcpServers")
                        .and_then(Value::as_array)
                        .is_some_and(Vec::is_empty)
                    && params.get("additionalDirectories").is_none()
                    && params.get("_meta").is_none_or(|meta| {
                        meta.as_object().is_some_and(|fields| {
                            fields
                                .iter()
                                .all(|(key, value)| self.controllers.contains(key) && value == true)
                        })
                    })
            }
            "session/prompt" | "session/cancel" => params
                .get("sessionId")
                .and_then(Value::as_str)
                .is_some_and(|id| self.owned.contains(id)),
            _ => false,
        }
    }

    pub fn response(&mut self, key: &str, value: &mut Value, device: &Device, app: &App) -> bool {
        let Some(request) = self.pending.remove(key) else {
            return false;
        };
        if self.authorization == AuthorizationClass::WebReadOnly {
            self.owned.clear();
            for pointer in ["/result/agentCapabilities/_meta", "/result/_meta"] {
                if let Some(meta) = value.pointer_mut(pointer).and_then(Value::as_object_mut) {
                    meta.remove("jcode.interactionController");
                    meta.remove("io.phenotype/interactionController");
                }
            }
        }
        match request.get("method").and_then(Value::as_str).unwrap_or("") {
            "initialize" => {
                self.controllers = [
                    "jcode.interactionController",
                    "io.phenotype/interactionController",
                ]
                .iter()
                .filter(|key| value["result"]["agentCapabilities"]["_meta"][**key] == true)
                .map(|key| key.to_string())
                .collect();
            }
            "session/list" => {
                if let Some(rows) = value
                    .pointer_mut("/result/sessions")
                    .and_then(Value::as_array_mut)
                {
                    rows.retain(|row| {
                        row.get("cwd")
                            .and_then(Value::as_str)
                            .is_some_and(|p| inside(device, app, p))
                    });
                    for row in rows {
                        if let (Some(id), Some(cwd)) =
                            (row["sessionId"].as_str(), row["cwd"].as_str())
                        {
                            self.known.insert(id.into(), cwd.into());
                        }
                    }
                }
            }
            "session/load" => {
                if let Some(session) = request["params"]["sessionId"].as_str() {
                    if self.controllers.iter().any(|key| {
                        request["params"]["_meta"][key] == true
                            && value["result"]["_meta"][key] == true
                    }) {
                        self.owned.insert(session.into());
                    } else {
                        self.owned.remove(session);
                    }
                }
            }
            _ => {}
        }
        true
    }

    pub fn update(&mut self, value: &Value) {
        if value["method"] != "session/update" {
            return;
        }
        if let Some(session) = value["params"]["sessionId"].as_str() {
            if self
                .controllers
                .iter()
                .any(|key| value["params"]["update"]["_meta"][key] == false)
            {
                self.owned.remove(session);
                self.agent_pending.retain(|_, id| id != session);
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{
        auth::Registry,
        config::{Adapter, Config},
    };
    use serde_json::json;
    use std::sync::{Arc, Mutex};
    #[test]
    fn control_requires_matching_grant_and_loss_revokes_it() {
        let dir = tempfile::tempdir().unwrap();
        let registry = Registry::open(&dir.path().join("devices")).unwrap();
        let token = registry.pair("device", vec!["root".into()]).unwrap();
        let device = registry.authenticate(&token).unwrap();
        let cwd = dir.path().to_str().unwrap();
        let app = App {
            notifications: None,
            shutdown: tokio::sync::watch::channel(false).0,
            config: Config {
                host_id: "h".into(),
                host_name: "h".into(),
                socket: dir.path().join("s"),
                listen: "127.0.0.1:0".into(),
                tls: None,
                access: None,
                apns: None,
                herdr: None,
                terminals: vec![],
                adapters: vec![],
                workspaces: HashMap::from([("root".into(), dir.path().into())]),
            },
            registry,
            opens: Mutex::new(HashMap::new()),
            instance_id: "i".into(),
            terminals: Mutex::new(HashMap::new()),
        };
        let open = Open::new(
            "device".into(),
            Adapter {
                harness_id: "kcode".into(),
                display_name: "KCode".into(),
                executable: "/bin/echo".into(),
                args: vec![],
            },
            "browse".into(),
            AuthorizationClass::Native,
            None,
            Arc::new(Mutex::new(None)),
        );
        let mut policy = Policy::default();
        let prompt = json!({"method":"session/prompt","params":{"sessionId":"session"}});
        assert!(!policy.permits(&prompt, &open, &device, &app));
        policy
            .pending
            .insert("init".into(), json!({"method":"initialize"}));
        policy.response("init",&mut json!({"result":{"agentCapabilities":{"_meta":{"jcode.interactionController":true}}}}),&device,&app);
        policy
            .pending
            .insert("list".into(), json!({"method":"session/list"}));
        let mut list = json!({"result":{"sessions":[{"sessionId":"session","cwd":cwd},{"sessionId":"other","cwd":"/"}]}});
        policy.response("list", &mut list, &device, &app);
        assert_eq!(list["result"]["sessions"].as_array().unwrap().len(), 1);
        let load = json!({"method":"session/load","params":{"sessionId":"session","cwd":cwd,"mcpServers":[],"_meta":{"jcode.interactionController":true}}});
        assert!(policy.permits(&load, &open, &device, &app));
        policy.pending.insert("load".into(), load);
        policy.response(
            "load",
            &mut json!({"result":{"_meta":{"jcode.interactionController":true}}}),
            &device,
            &app,
        );
        assert!(policy.permits(&prompt, &open, &device, &app));
        policy.update(&json!({"method":"session/update","params":{"sessionId":"session","update":{"sessionUpdate":"session_info_update","_meta":{"jcode.interactionController":false}}}}));
        assert!(!policy.permits(&prompt, &open, &device, &app));
    }
}
