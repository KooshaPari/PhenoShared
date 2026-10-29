use crate::{
    acp::Open,
    auth::AuthorizationClass,
    config::{Adapter, Config},
    runtime::Runtime,
};
use serde::{Deserialize, Serialize};
use std::{
    collections::HashMap,
    fs, io,
    path::PathBuf,
    sync::{Arc, Mutex},
};

#[derive(Serialize, Deserialize)]
struct Record {
    id: String,
    owner: String,
    adapter: Adapter,
    mode: String,
    #[serde(default)]
    authorization: AuthorizationClass,
}

fn directory(config: &Config) -> io::Result<PathBuf> {
    let path = config.socket.with_extension("connections");
    if !path.exists() {
        #[cfg(unix)]
        {
            use std::os::unix::fs::DirBuilderExt;
            fs::DirBuilder::new().mode(0o700).create(&path)?;
        }
    }
    let metadata = fs::symlink_metadata(&path)?;
    if metadata.file_type().is_symlink() || !metadata.is_dir() {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "invalid connection store",
        ));
    }
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        if metadata.permissions().mode() & 0o077 != 0 {
            return Err(io::Error::new(
                io::ErrorKind::PermissionDenied,
                "connection store must be private",
            ));
        }
    }
    Ok(path)
}

pub fn history_path(config: &Config, id: &str) -> io::Result<PathBuf> {
    if uuid::Uuid::parse_str(id).is_err() {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "invalid connection id",
        ));
    }
    Ok(directory(config)?.join(format!("{id}.frames")))
}

pub fn save(config: &Config, id: &str, open: &Open) -> io::Result<()> {
    let record = Record {
        id: id.into(),
        owner: open.owner.clone(),
        adapter: open.adapter.clone(),
        mode: open.mode.clone(),
        authorization: open.authorization(),
    };
    let path = history_path(config, id)?.with_extension("json");
    let mut file = crate::auth::private_file(&path)?;
    use io::Write;
    file.write_all(&serde_json::to_vec(&record).map_err(io::Error::other)?)?;
    file.sync_all()
}

pub fn close(config: &Config, id: &str) -> io::Result<()> {
    let path = history_path(config, id)?.with_extension("json");
    fs::rename(&path, path.with_extension("closed"))
}

pub fn load(config: &Config) -> io::Result<HashMap<String, Open>> {
    let mut opens = HashMap::new();
    for entry in fs::read_dir(directory(config)?)? {
        let entry = entry?;
        if entry.path().extension().and_then(|s| s.to_str()) != Some("json") {
            continue;
        }
        if entry.file_type()?.is_symlink() {
            return Err(io::Error::new(
                io::ErrorKind::PermissionDenied,
                "symlink registry",
            ));
        }
        let record: Record =
            serde_json::from_slice(&fs::read(entry.path())?).map_err(io::Error::other)?;
        let runtime = Runtime::restore(history_path(config, &record.id)?)?;
        opens.insert(
            record.id,
            Open::new(
                record.owner,
                record.adapter,
                record.mode,
                record.authorization,
                None,
                Arc::new(Mutex::new(Some(runtime))),
            ),
        );
        if opens.len() > 32 {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "registry capacity",
            ));
        }
    }
    Ok(opens)
}
