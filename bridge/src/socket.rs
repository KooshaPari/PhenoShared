use std::fs::OpenOptions;
use std::{
    fs, io,
    os::unix::fs::OpenOptionsExt,
    os::unix::fs::{FileTypeExt, MetadataExt, PermissionsExt},
    path::{Path, PathBuf},
};
use tokio::net::UnixStream;

#[derive(Clone, Copy)]
struct Identity {
    device: u64,
    inode: u64,
}

impl Identity {
    fn of(metadata: &fs::Metadata) -> Self {
        Self {
            device: metadata.dev(),
            inode: metadata.ino(),
        }
    }

    fn matches(self, metadata: &fs::Metadata) -> bool {
        self.device == metadata.dev() && self.inode == metadata.ino()
    }
}

pub struct BoundSocketPath {
    path: PathBuf,
    identity: Identity,
}

impl BoundSocketPath {
    pub fn capture(path: &Path) -> io::Result<Self> {
        validate_parent(path)?;
        let metadata = fs::symlink_metadata(path)?;
        if !metadata.file_type().is_socket() {
            return Err(io::Error::new(
                io::ErrorKind::InvalidInput,
                "bound path is not a Unix socket",
            ));
        }
        Ok(Self {
            path: path.to_owned(),
            identity: Identity::of(&metadata),
        })
    }
}

fn validate_parent(path: &Path) -> io::Result<()> {
    let parent = path.parent().unwrap_or_else(|| Path::new("."));
    let metadata = fs::symlink_metadata(parent)?;
    if metadata.file_type().is_symlink() || !metadata.is_dir() {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "socket parent must be a real directory",
        ));
    }
    if metadata.permissions().mode() & 0o022 != 0 {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "socket parent must not be group or world writable",
        ));
    }
    Ok(())
}

impl Drop for BoundSocketPath {
    fn drop(&mut self) {
        let Ok(metadata) = fs::symlink_metadata(&self.path) else {
            return;
        };
        if metadata.file_type().is_socket() && self.identity.matches(&metadata) {
            let _ = fs::remove_file(&self.path);
        }
    }
}

pub async fn recover_stale(path: &Path) -> io::Result<()> {
    validate_parent(path)?;
    let _lock = recovery_lock(path)?;
    let metadata = match fs::symlink_metadata(path) {
        Ok(metadata) => metadata,
        Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(()),
        Err(error) => return Err(error),
    };
    if !metadata.file_type().is_socket() {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "refusing to replace a non-socket path",
        ));
    }

    match UnixStream::connect(path).await {
        Ok(_) => Err(io::Error::new(
            io::ErrorKind::AddrInUse,
            "bridge socket is already accepting connections",
        )),
        Err(error) if error.kind() == io::ErrorKind::ConnectionRefused => {
            let current = fs::symlink_metadata(path)?;
            if !current.file_type().is_socket() || !Identity::of(&metadata).matches(&current) {
                return Err(io::Error::new(
                    io::ErrorKind::AddrInUse,
                    "socket path changed during stale-socket check",
                ));
            }
            fs::remove_file(path)
        }
        Err(error) => Err(error),
    }
}

fn recovery_lock(path: &Path) -> io::Result<fs::File> {
    let parent = path.parent().unwrap_or_else(|| Path::new("."));
    let mut name = path
        .file_name()
        .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, "socket path has no filename"))?
        .to_os_string();
    name.push(".lock");
    let lock_path = parent.join(name);
    let before = match fs::symlink_metadata(&lock_path) {
        Ok(metadata) => {
            if metadata.file_type().is_symlink()
                || !metadata.is_file()
                || metadata.permissions().mode() & 0o077 != 0
            {
                return Err(io::Error::new(
                    io::ErrorKind::PermissionDenied,
                    "socket recovery lock must be a private regular file",
                ));
            }
            Some(Identity::of(&metadata))
        }
        Err(error) if error.kind() == io::ErrorKind::NotFound => None,
        Err(error) => return Err(error),
    };
    let file = OpenOptions::new()
        .create(true)
        .truncate(false)
        .read(true)
        .write(true)
        .mode(0o600)
        .open(&lock_path)?;
    let opened = file.metadata()?;
    let current = fs::symlink_metadata(&lock_path)?;
    if !opened.is_file()
        || current.file_type().is_symlink()
        || !current.is_file()
        || !Identity::of(&opened).matches(&current)
        || before.is_some_and(|identity| !identity.matches(&opened))
        || opened.permissions().mode() & 0o077 != 0
    {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "socket recovery lock changed or is not private",
        ));
    }
    rustix::fs::flock(&file, rustix::fs::FlockOperation::NonBlockingLockExclusive)
        .map_err(io::Error::from)?;
    Ok(file)
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::net::UnixListener;

    async fn wait_for_refused(path: &Path) {
        tokio::time::timeout(std::time::Duration::from_secs(1), async {
            loop {
                if UnixStream::connect(path)
                    .await
                    .is_err_and(|error| error.kind() == io::ErrorKind::ConnectionRefused)
                {
                    break;
                }
                tokio::time::sleep(std::time::Duration::from_millis(5)).await;
            }
        })
        .await
        .unwrap();
    }

    #[tokio::test]
    async fn active_socket_is_preserved() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("bridge.sock");
        let listener = UnixListener::bind(&path).unwrap();
        assert_eq!(
            recover_stale(&path).await.unwrap_err().kind(),
            io::ErrorKind::AddrInUse
        );
        assert!(UnixStream::connect(&path).await.is_ok());
        drop(listener);
    }

    #[tokio::test]
    async fn stale_socket_is_removed_and_can_be_rebound() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("bridge.sock");
        drop(UnixListener::bind(&path).unwrap());
        wait_for_refused(&path).await;
        recover_stale(&path).await.unwrap();
        assert!(!path.exists());
        let listener = UnixListener::bind(&path).unwrap();
        drop(listener);
    }

    #[tokio::test]
    async fn recovery_lock_serializes_stale_socket_removal() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("bridge.sock");
        drop(UnixListener::bind(&path).unwrap());
        wait_for_refused(&path).await;
        let lock = recovery_lock(&path).unwrap();
        assert!(recover_stale(&path).await.is_err());
        assert!(path.exists());
        drop(lock);
        recover_stale(&path).await.unwrap();
        assert!(!path.exists());
    }

    #[tokio::test]
    async fn non_socket_path_is_never_removed() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("bridge.sock");
        fs::write(&path, b"preserve").unwrap();
        assert_eq!(
            recover_stale(&path).await.unwrap_err().kind(),
            io::ErrorKind::PermissionDenied
        );
        assert_eq!(fs::read(path).unwrap(), b"preserve");
    }

    #[cfg(unix)]
    #[tokio::test]
    async fn symlink_path_is_never_followed_or_removed() {
        let dir = tempfile::tempdir().unwrap();
        let target = dir.path().join("target");
        let path = dir.path().join("bridge.sock");
        fs::write(&target, b"preserve").unwrap();
        std::os::unix::fs::symlink(&target, &path).unwrap();
        assert_eq!(
            recover_stale(&path).await.unwrap_err().kind(),
            io::ErrorKind::PermissionDenied
        );
        assert!(fs::symlink_metadata(&path)
            .unwrap()
            .file_type()
            .is_symlink());
        assert_eq!(fs::read(target).unwrap(), b"preserve");
    }

    #[tokio::test]
    async fn cleanup_does_not_remove_a_replacement_path() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("bridge.sock");
        let listener = UnixListener::bind(&path).unwrap();
        let owned = BoundSocketPath::capture(&path).unwrap();
        let moved = dir.path().join("moved.sock");
        fs::rename(&path, &moved).unwrap();
        fs::write(&path, b"replacement").unwrap();
        drop(owned);
        assert_eq!(fs::read(&path).unwrap(), b"replacement");
        drop(listener);
    }
}
