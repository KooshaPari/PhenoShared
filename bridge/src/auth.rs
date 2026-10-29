use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    collections::HashMap,
    fs, io,
    path::{Path, PathBuf},
    sync::Mutex,
};

/// Selected by a trusted transport, never by RPC parameters.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum AuthorizationClass {
    // Historical persisted connections were exclusively native.
    #[default]
    Native,
    WebReadOnly,
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Device {
    pub device_id: String,
    pub token_hash: String,
    pub workspaces: Vec<String>,
    pub revoked: bool,
}

pub struct Registry {
    path: PathBuf,
    devices: Mutex<HashMap<String, Device>>,
}

impl Registry {
    pub fn open(path: &Path) -> io::Result<Self> {
        let devices = if path.exists() {
            check_private(path)?;
            serde_json::from_slice(&fs::read(path)?)
                .map_err(|e| io::Error::new(io::ErrorKind::InvalidData, e))?
        } else {
            HashMap::new()
        };
        Ok(Self {
            path: path.to_path_buf(),
            devices: Mutex::new(devices),
        })
    }

    pub fn pair(&self, device_id: &str, workspaces: Vec<String>) -> io::Result<String> {
        if device_id.is_empty()
            || !device_id
                .bytes()
                .all(|b| b.is_ascii_alphanumeric() || b == b'-')
        {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "invalid device ID",
            ));
        }
        let token = format!(
            "{}{}",
            uuid::Uuid::new_v4().simple(),
            uuid::Uuid::new_v4().simple()
        );
        self.devices.lock().unwrap().insert(
            device_id.into(),
            Device {
                device_id: device_id.into(),
                token_hash: hash(&token),
                workspaces,
                revoked: false,
            },
        );
        self.save()?;
        Ok(token)
    }

    pub fn revoke(&self, device_id: &str) -> io::Result<bool> {
        let mut guard = self.devices.lock().unwrap();
        let found = if let Some(device) = guard.get_mut(device_id) {
            device.revoked = true;
            true
        } else {
            false
        };
        drop(guard);
        if found {
            self.save()?;
        }
        Ok(found)
    }

    pub fn authenticate(&self, token: &str) -> Option<Device> {
        self.refresh().ok()?;
        let candidate = hash(token);
        self.devices
            .lock()
            .unwrap()
            .values()
            .find(|d| !d.revoked && constant_time_eq(&d.token_hash, &candidate))
            .cloned()
    }

    pub fn authenticate_token_hash(&self, token_hash: &str) -> Option<Device> {
        self.refresh().ok()?;
        self.devices
            .lock()
            .unwrap()
            .values()
            .find(|d| !d.revoked && constant_time_eq(&d.token_hash, token_hash))
            .cloned()
    }

    fn refresh(&self) -> io::Result<()> {
        check_private(&self.path)?;
        let data = fs::read(&self.path)?;
        let devices = serde_json::from_slice(&data).map_err(io::Error::other)?;
        *self.devices.lock().unwrap() = devices;
        Ok(())
    }

    fn save(&self) -> io::Result<()> {
        let bytes = serde_json::to_vec(&*self.devices.lock().unwrap()).map_err(io::Error::other)?;
        let temp = self.path.with_extension("tmp");
        use std::io::Write;
        let mut file = private_file(&temp)?;
        file.write_all(&bytes)?;
        file.sync_all()?;
        fs::rename(temp, &self.path)
    }
}

fn hash(token: &str) -> String {
    hex::encode(Sha256::digest(token.as_bytes()))
}

fn constant_time_eq(a: &str, b: &str) -> bool {
    if a.len() != b.len() {
        return false;
    }
    a.bytes()
        .zip(b.bytes())
        .fold(0u8, |diff, (x, y)| diff | (x ^ y))
        == 0
}

pub fn private_file(path: &Path) -> io::Result<fs::File> {
    let mut opts = fs::OpenOptions::new();
    opts.write(true).create_new(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        opts.mode(0o600);
    }
    opts.open(path)
}

fn check_private(path: &Path) -> io::Result<()> {
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        if fs::metadata(path)?.permissions().mode() & 0o077 != 0 {
            return Err(io::Error::new(
                io::ErrorKind::PermissionDenied,
                "device registry must be mode 0600",
            ));
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn pair_revoke_and_reload() {
        let d = tempfile::tempdir().unwrap();
        let p = d.path().join("devices.json");
        let r = Registry::open(&p).unwrap();
        let token = r.pair("phone-1", vec!["project".into()]).unwrap();
        assert_eq!(r.authenticate(&token).unwrap().workspaces, vec!["project"]);
        assert!(Registry::open(&p).unwrap().authenticate(&token).is_some());
        assert!(Registry::open(&p).unwrap().revoke("phone-1").unwrap());
        assert!(r.authenticate(&token).is_none());
    }
}
