use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    fs, io,
    path::{Path, PathBuf},
};

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Adapter {
    pub harness_id: String,
    pub display_name: String,
    pub executable: PathBuf,
    pub args: Vec<String>,
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Config {
    pub host_id: String,
    pub host_name: String,
    pub socket: PathBuf,
    pub listen: String,
    pub adapters: Vec<Adapter>,
    pub workspaces: HashMap<String, PathBuf>,
}

impl Config {
    pub fn load(path: &Path) -> io::Result<Self> {
        let data = fs::read(path)?;
        let config: Self = serde_json::from_slice(&data)
            .map_err(|e| io::Error::new(io::ErrorKind::InvalidData, e))?;
        if config.host_id.is_empty()
            || config.adapters.iter().any(|a| {
                a.harness_id.is_empty() || !a.executable.is_absolute() || !a.executable.is_file()
            })
        {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "invalid host or adapter",
            ));
        }
        for root in config.workspaces.values() {
            if !root.is_absolute() || !root.is_dir() {
                return Err(io::Error::new(
                    io::ErrorKind::InvalidInput,
                    "invalid workspace",
                ));
            }
        }
        let addr: std::net::SocketAddr = config
            .listen
            .parse()
            .map_err(|_| io::Error::new(io::ErrorKind::InvalidInput, "invalid listen address"))?;
        if !addr.ip().is_loopback() {
            return Err(io::Error::new(
                io::ErrorKind::PermissionDenied,
                "non-loopback TCP requires TLS; this build only serves loopback",
            ));
        }
        Ok(config)
    }
}
