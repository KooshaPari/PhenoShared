use crate::{apns, auth::Device, App};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    collections::HashMap,
    fs,
    io::{self, Write},
    path::PathBuf,
    sync::{
        atomic::{AtomicU64, Ordering},
        Arc, Mutex,
    },
};

#[derive(Clone, Serialize, Deserialize)]
struct Registration {
    token: String,
    topic: String,
    sandbox: bool,
    pair_hash: String,
}

pub struct Notifications {
    provider: apns::Provider,
    path: PathBuf,
    registrations: Mutex<HashMap<String, Registration>>,
    slots: Arc<tokio::sync::Semaphore>,
    pub accepted: AtomicU64,
    pub failed: AtomicU64,
}

impl Notifications {
    pub fn new(config: apns::Config, path: PathBuf) -> io::Result<Arc<Self>> {
        let registrations = if path.exists() {
            use std::os::unix::fs::PermissionsExt;
            if fs::metadata(&path)?.permissions().mode() & 0o077 != 0 {
                return Err(io::Error::other("push registry must be private"));
            }
            serde_json::from_slice(&fs::read(&path)?).map_err(io::Error::other)?
        } else {
            HashMap::new()
        };
        Ok(Arc::new(Self {
            provider: apns::Provider::new(config)?,
            path,
            registrations: Mutex::new(registrations),
            slots: Arc::new(tokio::sync::Semaphore::new(8)),
            accepted: AtomicU64::new(0),
            failed: AtomicU64::new(0),
        }))
    }

    fn save(&self, items: &HashMap<String, Registration>) -> io::Result<()> {
        let temp = self
            .path
            .with_extension(format!("{}.tmp", uuid::Uuid::new_v4()));
        let mut file = crate::auth::private_file(&temp)?;
        file.write_all(&serde_json::to_vec(items).map_err(io::Error::other)?)?;
        file.sync_all()?;
        fs::rename(temp, &self.path)
    }

    pub fn handle(&self, device: &Device, method: &str, params: &Value) -> io::Result<Value> {
        let mut guard = self.registrations.lock().unwrap();
        let mut updated = guard.clone();
        if method == "notifications/revoke" {
            updated.remove(&device.device_id);
        } else {
            let token = params["token"].as_str().unwrap_or("");
            let topic = params["topic"].as_str().unwrap_or("");
            let environment = params["environment"].as_str().unwrap_or("");
            if token.is_empty()
                || token.len() > 1024
                || !token.len().is_multiple_of(2)
                || !token.bytes().all(|b| b.is_ascii_hexdigit())
                || !self.provider.permits_topic(topic)
                || !["sandbox", "production"].contains(&environment)
            {
                return Err(io::Error::other("invalid push registration"));
            }
            updated.insert(
                device.device_id.clone(),
                Registration {
                    token: token.into(),
                    topic: topic.into(),
                    sandbox: environment == "sandbox",
                    pair_hash: device.token_hash.clone(),
                },
            );
        }
        self.save(&updated)?;
        *guard = updated;
        Ok(json!({"registered":method=="notifications/register"}))
    }

    pub fn enqueue(
        self: &Arc<Self>,
        app: Arc<App>,
        device: &Device,
        harness: &str,
        session: &str,
        kind: &str,
    ) {
        let registration = self
            .registrations
            .lock()
            .unwrap()
            .get(&device.device_id)
            .cloned();
        let Some(registration) = registration else {
            return;
        };
        if registration.pair_hash != device.token_hash {
            return;
        }
        let Ok(permit) = self.slots.clone().try_acquire_owned() else {
            self.failed.fetch_add(1, Ordering::Relaxed);
            return;
        };
        let service = self.clone();
        let device_id = device.device_id.clone();
        let payload = apns::payload(&app.config.host_id, harness, session, kind);
        tokio::spawn(async move {
            let _permit = permit;
            if app
                .registry
                .authenticate_token_hash(&registration.pair_hash)
                .is_none()
            {
                return;
            }
            let still_registered = service
                .registrations
                .lock()
                .unwrap()
                .get(&device_id)
                .is_some_and(|current| {
                    current.token == registration.token
                        && current.topic == registration.topic
                        && current.sandbox == registration.sandbox
                        && current.pair_hash == registration.pair_hash
                });
            if !still_registered {
                return;
            }
            match service
                .provider
                .send(
                    &registration.token,
                    &registration.topic,
                    registration.sandbox,
                    payload,
                )
                .await
            {
                Ok(200) => {
                    service.accepted.fetch_add(1, Ordering::Relaxed);
                }
                result => {
                    service.failed.fetch_add(1, Ordering::Relaxed);
                    if matches!(result, Ok(410)) {
                        let mut items = service.registrations.lock().unwrap();
                        if items
                            .get(&device_id)
                            .is_some_and(|item| item.token == registration.token)
                        {
                            let mut updated = items.clone();
                            updated.remove(&device_id);
                            if service.save(&updated).is_ok() {
                                *items = updated;
                            }
                        }
                    }
                }
            }
        });
    }
}
