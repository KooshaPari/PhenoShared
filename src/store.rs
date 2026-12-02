// SPDX-FileCopyrightText: 2026 Su Kang Yin <paradyse@gmail.com>
// SPDX-License-Identifier: Apache-2.0

use crate::model::{Config, MAX_BYTES, Snapshot};
use anyhow::{Context, Result, bail, ensure};
use fs2::FileExt;
use serde::{Serialize, de::DeserializeOwned};
use sha2::{Digest, Sha256};
use std::fs::{self, File, OpenOptions};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};

pub fn digest(bytes: &[u8]) -> String {
    format!("{:x}", Sha256::digest(bytes))
}

pub fn now_ms() -> Result<u64> {
    Ok(std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)?
        .as_millis()
        .try_into()?)
}

pub fn session_identity(socket: &Path) -> Result<(PathBuf, String)> {
    ensure!(socket.is_absolute(), "HERDR_SOCKET_PATH must be absolute");
    let name = socket.file_name().context("socket has no filename")?;
    let parent = socket
        .parent()
        .context("socket has no parent")?
        .canonicalize()
        .context("cannot resolve socket directory")?;
    let normalized = normalize_socket_path(parent.join(name));
    let text = normalized
        .to_str()
        .context("non-UTF-8 socket paths are unsupported")?;
    Ok((
        normalized.clone(),
        // Keep the schema-1 namespace stable so a rename cannot lose boot claims.
        digest(format!("cantona.herde-revive\0session-v1\0{text}").as_bytes()),
    ))
}

/// Windows `canonicalize` answers a verbatim path (`\\?\C:\...`, `\\?\UNC\host\...`).
/// Herdr serves its socket as the Win32 pipe `\\.\pipe\<socket path>`, and a verbatim
/// prefix inside a pipe name is not addressable, so strip it before the name is built.
pub fn normalize_socket_path(path: PathBuf) -> PathBuf {
    let Some(text) = path.to_str() else {
        return path;
    };
    if let Some(rest) = text.strip_prefix(r"\\?\UNC\") {
        return PathBuf::from(format!(r"\\{rest}"));
    }
    match text.strip_prefix(r"\\?\") {
        Some(rest) => PathBuf::from(rest),
        None => path,
    }
}

pub fn private_dir(path: &Path) -> Result<()> {
    if !path.exists() {
        let parent = path.parent().context("state directory has no parent")?;
        if !parent.exists() {
            private_dir(parent)?;
        }
        // `mode` takes `&mut self`, so the binding is only mutable on Unix.
        #[cfg_attr(windows, allow(unused_mut))]
        let mut builder = fs::DirBuilder::new();
        #[cfg(unix)]
        {
            use std::os::unix::fs::DirBuilderExt;
            builder.mode(0o700);
        }
        match builder.create(path) {
            Ok(()) => {}
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => {}
            Err(e) => return Err(e.into()),
        }
        sync_dir(path)?;
        sync_dir(parent)?;
    }
    let meta = fs::symlink_metadata(path)?;
    ensure!(
        meta.is_dir() && !meta.file_type().is_symlink(),
        "state directory is not a real directory"
    );
    #[cfg(unix)]
    {
        use std::os::unix::fs::{MetadataExt, PermissionsExt};
        ensure!(
            meta.uid() == nix::unistd::geteuid().as_raw(),
            "state directory has another owner"
        );
        if meta.permissions().mode() & 0o777 != 0o700 {
            fs::set_permissions(path, fs::Permissions::from_mode(0o700))?;
            sync_dir(path)?;
        }
    }
    sync_dir(path.parent().context("state directory has no parent")?)?;
    Ok(())
}

/// Flush a directory entry so a later reader sees it after a crash.
///
/// Unix opens the directory itself and calls `fsync`. Windows has no equivalent
/// through this API: `File::open` on a directory is refused with
/// `Access is denied` (os error 5), so directory durability is left to NTFS
/// rather than pretended.
pub(crate) fn sync_dir(path: &Path) -> Result<()> {
    #[cfg(unix)]
    {
        File::open(path)?.sync_all()?;
    }
    #[cfg(not(unix))]
    {
        let _ = path;
    }
    Ok(())
}

fn open_read(path: &Path) -> Result<File> {
    let mut opts = OpenOptions::new();
    opts.read(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        opts.custom_flags(nix::libc::O_NOFOLLOW | nix::libc::O_NONBLOCK);
    }
    let file = opts.open(path).context("cannot open input file")?;
    ensure!(file.metadata()?.is_file(), "input is not a regular file");
    Ok(file)
}

pub fn read_bytes(path: &Path) -> Result<Vec<u8>> {
    let file = open_read(path)?;
    ensure!(
        file.metadata()?.len() <= MAX_BYTES as u64,
        "input exceeds size limit"
    );
    let mut bytes = Vec::with_capacity(8192);
    file.take(MAX_BYTES as u64 + 1).read_to_end(&mut bytes)?;
    ensure!(bytes.len() <= MAX_BYTES, "input exceeds size limit");
    Ok(bytes)
}

pub fn read_json<T: DeserializeOwned>(path: &Path) -> Result<T> {
    serde_json::from_slice(&read_bytes(path)?)
        .map_err(|_| anyhow::anyhow!("invalid JSON or schema in state file"))
}

pub fn load_config(dir: &Path) -> Result<Config> {
    let path = dir.join("config.toml");
    let config = match fs::symlink_metadata(&path) {
        Ok(_) => {
            let bytes = read_bytes(&path)?;
            let text = std::str::from_utf8(&bytes).context("config must be UTF-8")?;
            toml::from_str(text)
                .map_err(|_| anyhow::anyhow!("invalid config.toml (unknown fields are rejected)"))?
        }
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Config::default(),
        Err(e) => return Err(e.into()),
    };
    config.validate()?;
    Ok(config)
}

pub fn atomic_json(path: &Path, value: &impl Serialize) -> Result<()> {
    let bytes = serde_json::to_vec_pretty(value)?;
    ensure!(bytes.len() <= MAX_BYTES, "output exceeds size limit");
    atomic_write(path, &bytes)
}

pub fn atomic_write(path: &Path, bytes: &[u8]) -> Result<()> {
    let parent = path.parent().context("output has no directory")?;
    if let Ok(meta) = fs::symlink_metadata(path) {
        ensure!(
            meta.is_file() && !meta.file_type().is_symlink(),
            "refusing to replace non-regular file"
        );
    }
    let mut temp = tempfile::NamedTempFile::new_in(parent)?;
    temp.write_all(bytes)
        .context("temporary write failed; previous state preserved")?;
    temp.as_file()
        .sync_all()
        .context("temporary file sync failed; previous state preserved")?;
    temp.persist(path)
        .map_err(|e| e.error)
        .context("atomic replacement failed")?;
    sync_dir(parent).context("directory sync failed; replacement durability uncertain")?;
    Ok(())
}

pub struct Store {
    pub root: PathBuf,
    pub session: String,
    pub spaces: PathBuf,
}
pub struct Lock {
    _file: File,
}

impl Store {
    pub fn new(state: &Path, session: String) -> Result<Self> {
        private_dir(state)?;
        let root = state.join(&session);
        let spaces = state.join("spaces");
        private_dir(&spaces)?;
        private_dir(&root)?;
        for name in ["snapshots", "boots"] {
            private_dir(&root.join(name))?;
        }
        Ok(Self {
            root,
            session,
            spaces,
        })
    }
    pub fn try_lock(&self) -> Result<Option<Lock>> {
        self.lock_at(&self.root.join("operation.lock"))
    }
    pub fn try_space_lock(&self) -> Result<Option<Lock>> {
        self.lock_at(&self.spaces.join("library.lock"))
    }
    fn lock_at(&self, path: &Path) -> Result<Option<Lock>> {
        let mut opts = OpenOptions::new();
        opts.read(true).write(true).create(true).truncate(false);
        #[cfg(unix)]
        {
            use std::os::unix::fs::OpenOptionsExt;
            opts.mode(0o600)
                .custom_flags(nix::libc::O_NOFOLLOW | nix::libc::O_NONBLOCK);
        }
        let file = opts.open(path)?;
        ensure!(file.metadata()?.is_file(), "lock is not a regular file");
        match file.try_lock_exclusive() {
            Ok(()) => Ok(Some(Lock { _file: file })),
            Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => Ok(None),
            Err(e) => Err(e.into()),
        }
    }
    pub fn snapshot_path(&self, name: Option<&str>) -> Result<PathBuf> {
        match name {
            Some(name) => {
                validate_name(name)?;
                Ok(self.spaces.join(format!("{name}.json")))
            }
            None => Ok(self.root.join("latest.json")),
        }
    }
    pub fn read_snapshot(&self, path: &Path) -> Result<Snapshot> {
        let snapshot: Snapshot = read_json(path)?;
        snapshot.validate()?;
        ensure!(
            snapshot.session == self.session,
            "cross-session snapshot refused; use explicit named-space import"
        );
        Ok(snapshot)
    }
    /// Rewrites the session's latest snapshot without archiving it: for a
    /// save that changes nothing but its time.
    pub fn refresh_latest(&self, snapshot: &Snapshot) -> Result<()> {
        snapshot.validate()?;
        ensure!(
            snapshot.session == self.session,
            "snapshot session mismatch"
        );
        let bytes = serde_json::to_vec_pretty(snapshot)?;
        ensure!(bytes.len() <= MAX_BYTES, "output exceeds size limit");
        atomic_write(&self.snapshot_path(None)?, &bytes)
    }
    pub fn save(&self, snapshot: &Snapshot, name: Option<&str>, retention: usize) -> Result<()> {
        snapshot.validate()?;
        ensure!(
            name.is_some() || snapshot.session == self.session,
            "snapshot session mismatch"
        );
        let path = self.snapshot_path(name)?;
        let archive = if name.is_none() {
            let bytes = serde_json::to_vec(snapshot)?;
            Some(self.root.join("snapshots").join(format!(
                "{:020}-{}.json",
                snapshot.created_ms,
                &digest(&bytes)[..16]
            )))
        } else {
            None
        };
        let bytes = serde_json::to_vec_pretty(snapshot)?;
        ensure!(bytes.len() <= MAX_BYTES, "output exceeds size limit");
        if let Some(archive) = archive {
            atomic_write(&archive, &bytes)?;
        }
        atomic_write(&path, &bytes)?;
        if name.is_none() {
            let files = self.list("snapshots")?;
            let remove_count = files.len().saturating_sub(retention);
            for file in files.into_iter().take(remove_count) {
                fs::remove_file(file)?;
            }
            sync_dir(&self.root.join("snapshots"))?;
        }
        Ok(())
    }
    pub fn list(&self, subdir: &str) -> Result<Vec<PathBuf>> {
        ensure!(
            matches!(subdir, "spaces" | "snapshots" | "boots"),
            "invalid state category"
        );
        let mut paths = Vec::new();
        let directory = if subdir == "spaces" {
            self.spaces.clone()
        } else {
            self.root.join(subdir)
        };
        for entry in fs::read_dir(directory)? {
            let entry = entry?;
            if entry.path().extension().is_some_and(|ext| ext == "json") {
                ensure!(entry.file_type()?.is_file(), "non-regular state entry");
                paths.push(entry.path());
            }
        }
        paths.sort();
        Ok(paths)
    }
}

pub fn validate_name(name: &str) -> Result<()> {
    if name.is_empty()
        || name.len() > 64
        || !name
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
    {
        bail!("space name must be 1..64 ASCII letters, digits, hyphens or underscores");
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::normalize_socket_path;
    use std::path::PathBuf;

    #[test]
    fn normalize_strips_verbatim_drive_prefix() {
        let got = normalize_socket_path(PathBuf::from(
            r"\\?\C:\Users\koosh\AppData\Roaming\herdr\herdr.sock",
        ));
        assert_eq!(
            got,
            PathBuf::from(r"C:\Users\koosh\AppData\Roaming\herdr\herdr.sock")
        );
    }

    #[test]
    fn normalize_turns_verbatim_unc_into_unc() {
        let got = normalize_socket_path(PathBuf::from(r"\\?\UNC\server\share\herdr.sock"));
        assert_eq!(got, PathBuf::from(r"\\server\share\herdr.sock"));
    }

    #[test]
    fn normalize_leaves_plain_paths_unchanged() {
        let plain = PathBuf::from("/home/user/.herdr/herdr.sock");
        assert_eq!(normalize_socket_path(plain.clone()), plain);
    }
}
