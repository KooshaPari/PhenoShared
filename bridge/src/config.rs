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
pub struct Tls {
    pub certificate: PathBuf,
    pub private_key: PathBuf,
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CloudflareAccess {
    pub listen: String,
    pub team_domain: String,
    #[serde(default)]
    pub audience: String,
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TerminalBinding {
    pub terminal_id: String,
    pub harness_id: String,
    pub session_id: String,
    pub workspace_id: String,
    pub herdr_session: String,
    pub pane_id: String,
    pub agent_name: String,
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Config {
    pub host_id: String,
    pub host_name: String,
    pub socket: PathBuf,
    pub listen: String,
    #[serde(default)]
    pub tls: Option<Tls>,
    #[serde(default)]
    pub access: Option<CloudflareAccess>,
    #[serde(default)]
    pub apns: Option<crate::apns::Config>,
    #[serde(default)]
    pub herdr: Option<PathBuf>,
    #[serde(default)]
    pub terminals: Vec<TerminalBinding>,
    pub adapters: Vec<Adapter>,
    pub workspaces: HashMap<String, PathBuf>,
}

impl Config {
    pub fn load(path: &Path) -> io::Result<Self> {
        let data = fs::read(path)?;
        let mut config: Self = serde_json::from_slice(&data)
            .map_err(|e| io::Error::new(io::ErrorKind::InvalidData, e))?;
        if let Some(access) = &mut config.access {
            if let Some(value) = std::env::var_os("HDESK_ACCESS_AUD") {
                access.audience = value.into_string().map_err(|_| {
                    io::Error::new(io::ErrorKind::InvalidInput, "invalid HDESK_ACCESS_AUD")
                })?;
            }
        }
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
        if let Some(herdr) = &config.herdr {
            if !herdr.is_absolute() || !herdr.is_file() {
                return Err(io::Error::other("invalid Herdr executable"));
            }
        }
        if config.terminals.iter().any(|t| {
            t.terminal_id.is_empty()
                || t.pane_id.is_empty()
                || t.herdr_session.is_empty()
                || t.agent_name.is_empty()
                || !config.workspaces.contains_key(&t.workspace_id)
        }) {
            return Err(io::Error::other("invalid terminal binding"));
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
        let private = match addr.ip() {
            std::net::IpAddr::V4(ip) => {
                ip.is_loopback()
                    || ip.is_private()
                    || ip.is_link_local()
                    || (ip.octets()[0] == 100 && (64..=127).contains(&ip.octets()[1]))
            }
            std::net::IpAddr::V6(ip) => {
                ip.is_loopback() || ip.is_unique_local() || ip.is_unicast_link_local()
            }
        };
        if !private || (!addr.ip().is_loopback() && config.tls.is_none()) {
            return Err(io::Error::new(
                io::ErrorKind::PermissionDenied,
                "listen must be private; non-loopback TCP requires TLS",
            ));
        }
        if let Some(access) = &config.access {
            let access_addr: std::net::SocketAddr = access.listen.parse().map_err(|_| {
                io::Error::new(io::ErrorKind::InvalidInput, "invalid Access listen address")
            })?;
            if !access_addr.ip().is_loopback()
                || access_addr.port() == 0
                || access_addr == addr
                || !valid_team_domain(&access.team_domain)
                || access.audience.trim().is_empty()
                || access.audience.trim() != access.audience
            {
                return Err(io::Error::new(
                    io::ErrorKind::PermissionDenied,
                    "Access listener must be a distinct loopback address with a team domain and audience",
                ));
            }
        }
        Ok(config)
    }
}

fn valid_team_domain(domain: &str) -> bool {
    !domain.is_empty()
        && domain.len() <= 253
        && domain.split('.').all(|label| {
            !label.is_empty()
                && label.len() <= 63
                && label
                    .bytes()
                    .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-')
                && label.as_bytes()[0].is_ascii_alphanumeric()
                && label.as_bytes()[label.len() - 1].is_ascii_alphanumeric()
        })
}
