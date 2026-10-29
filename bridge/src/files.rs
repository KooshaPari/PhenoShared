use crate::{auth::Device, App};
use rustix::{
    fd::OwnedFd,
    fs::{self as unix, AtFlags, FileType, Mode, OFlags, CWD},
};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    ffi::OsString,
    fs,
    io::{self, Read, Write},
    path::{Component, Path},
    sync::Mutex,
};

const LIMIT: u64 = 1024 * 1024;
static FILE_WRITE_LOCK: Mutex<()> = Mutex::new(());

fn input<'a>(params: &'a Value, name: &str) -> io::Result<&'a str> {
    params
        .get(name)
        .and_then(Value::as_str)
        .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, format!("missing {name}")))
}

fn parts(path: &str) -> io::Result<Vec<OsString>> {
    Path::new(path)
        .components()
        .filter_map(|part| match part {
            Component::CurDir => None,
            Component::Normal(name) => Some(Ok(name.into())),
            _ => Some(Err(io::Error::new(
                io::ErrorKind::PermissionDenied,
                "invalid relative path",
            ))),
        })
        .collect()
}

fn directory(parent: impl std::os::fd::AsFd, name: &Path) -> io::Result<OwnedFd> {
    Ok(unix::openat(
        parent,
        name,
        OFlags::RDONLY | OFlags::DIRECTORY | OFlags::NOFOLLOW | OFlags::CLOEXEC,
        Mode::empty(),
    )?)
}

fn root(app: &App, device: &Device, workspace: &str) -> io::Result<OwnedFd> {
    if !device.workspaces.iter().any(|id| id == workspace) {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "workspace denied",
        ));
    }
    let path = app
        .config
        .workspaces
        .get(workspace)
        .ok_or_else(|| io::Error::new(io::ErrorKind::NotFound, "workspace unknown"))?
        .canonicalize()?;
    let mut fd = directory(CWD, Path::new("/"))?;
    for part in path.components() {
        if let Component::Normal(name) = part {
            fd = directory(&fd, Path::new(name))?;
        }
    }
    Ok(fd)
}

fn parent(app: &App, device: &Device, params: &Value) -> io::Result<(OwnedFd, OsString)> {
    let mut fd = root(app, device, input(params, "workspaceId")?)?;
    let mut parts = parts(input(params, "path")?)?;
    let name = parts
        .pop()
        .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, "file path required"))?;
    for part in parts {
        fd = directory(&fd, Path::new(&part))?;
    }
    Ok((fd, name))
}

fn contents(parent: &OwnedFd, name: &OsString) -> io::Result<String> {
    let fd = unix::openat(
        parent,
        Path::new(name),
        OFlags::RDONLY | OFlags::NOFOLLOW | OFlags::CLOEXEC | OFlags::NONBLOCK,
        Mode::empty(),
    )?;
    let file = fs::File::from(fd);
    if !file.metadata()?.is_file() {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "regular files only",
        ));
    }
    let mut data = String::new();
    file.take(LIMIT + 1).read_to_string(&mut data)?;
    if data.len() as u64 > LIMIT {
        return Err(io::Error::new(io::ErrorKind::InvalidData, "file too large"));
    }
    Ok(data)
}

fn revision(text: &str) -> String {
    hex::encode(Sha256::digest(text.as_bytes()))
}

pub fn list(app: &App, device: &Device, params: &Value) -> io::Result<Value> {
    let mut fd = root(app, device, input(params, "workspaceId")?)?;
    for part in parts(input(params, "path")?)? {
        fd = directory(&fd, Path::new(&part))?;
    }
    let mut entries = Vec::new();
    for entry in unix::Dir::read_from(&fd)? {
        let entry = entry?;
        let name = entry.file_name().to_string_lossy();
        if name == "." || name == ".." {
            continue;
        }
        let stat = unix::statat(&fd, entry.file_name(), AtFlags::SYMLINK_NOFOLLOW)?;
        let kind = FileType::from_raw_mode(stat.st_mode);
        if kind != FileType::RegularFile && kind != FileType::Directory {
            continue;
        }
        entries.push(
            json!({"name":name,"kind":if kind == FileType::Directory {"directory"} else {"file"}}),
        );
        if entries.len() > 500 {
            return Err(io::Error::new(
                io::ErrorKind::InvalidData,
                "directory too large",
            ));
        }
    }
    entries.sort_by_key(|row| row["name"].as_str().unwrap_or("").to_owned());
    Ok(json!({"entries":entries}))
}

pub fn read(app: &App, device: &Device, params: &Value) -> io::Result<Value> {
    let (parent, name) = parent(app, device, params)?;
    let content = contents(&parent, &name)?;
    Ok(json!({"revision":revision(&content),"content":content,"mimeType":"text/plain"}))
}

pub fn write(app: &App, device: &Device, params: &Value) -> io::Result<Value> {
    // Keep the revision check and replacement in one critical section. The service
    // handles writes in one process, so this also orders unconditional writes against
    // conditional writes that use expectedRevision.
    let _write_guard = FILE_WRITE_LOCK
        .lock()
        .map_err(|_| io::Error::other("file write lock poisoned"))?;
    let (parent, name) = parent(app, device, params)?;
    let content = input(params, "content")?;
    if content.len() as u64 > LIMIT {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "content too large",
        ));
    }
    let mode = match unix::statat(&parent, Path::new(&name), AtFlags::SYMLINK_NOFOLLOW) {
        Ok(stat) if FileType::from_raw_mode(stat.st_mode) == FileType::RegularFile => {
            Mode::from_bits_truncate(stat.st_mode & 0o777)
        }
        Ok(_) => {
            return Err(io::Error::new(
                io::ErrorKind::PermissionDenied,
                "regular files only",
            ))
        }
        Err(rustix::io::Errno::NOENT) => Mode::RUSR | Mode::WUSR,
        Err(error) => return Err(error.into()),
    };
    if let Some(expected) = params.get("expectedRevision").and_then(Value::as_str) {
        if revision(&contents(&parent, &name)?) != expected {
            return Err(io::Error::new(
                io::ErrorKind::AlreadyExists,
                "file changed; reload before saving",
            ));
        }
    }
    let temp = format!(".harnessdesk-{}.tmp", uuid::Uuid::new_v4());
    let fd = unix::openat(
        &parent,
        temp.as_str(),
        OFlags::WRONLY | OFlags::CREATE | OFlags::EXCL | OFlags::NOFOLLOW | OFlags::CLOEXEC,
        mode,
    )?;
    let mut file = fs::File::from(fd);
    let result = (|| {
        file.write_all(content.as_bytes())?;
        file.sync_all()?;
        unix::renameat(&parent, temp.as_str(), &parent, Path::new(&name))?;
        Ok::<(), io::Error>(())
    })();
    if result.is_err() {
        let _ = unix::unlinkat(&parent, temp.as_str(), AtFlags::empty());
    }
    result?;
    Ok(json!({"written":content.len(),"revision":revision(content)}))
}

pub fn diff(app: &App, device: &Device, params: &Value) -> io::Result<Value> {
    let (parent, name) = parent(app, device, params)?;
    contents(&parent, &name)?;
    let root = root(app, device, input(params, "workspaceId")?)?;
    let mut command = git_diff_command(input(params, "path")?);
    command
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::piped())
        .stderr(std::process::Stdio::null());
    use std::os::unix::process::CommandExt;
    // fchdir is async-signal-safe; the owned descriptor fixes the authorized root.
    unsafe {
        command.pre_exec(move || rustix::process::fchdir(&root).map_err(io::Error::from));
    }
    let mut child = command.spawn()?;
    let mut bytes = Vec::new();
    child
        .stdout
        .take()
        .unwrap()
        .take(LIMIT + 1)
        .read_to_end(&mut bytes)?;
    if bytes.len() as u64 > LIMIT {
        let _ = child.kill();
        let _ = child.wait();
        return Err(io::Error::new(io::ErrorKind::InvalidData, "diff too large"));
    }
    if !child.wait()?.success() {
        return Err(io::Error::other("diff unavailable"));
    }
    let content = String::from_utf8(bytes).map_err(io::Error::other)?;
    Ok(json!({"content":content,"base":"HEAD","trackedOnly":true}))
}

fn git_diff_command(path: &str) -> std::process::Command {
    let mut command = std::process::Command::new("git");
    command
        .env_clear()
        .env("PATH", std::env::var_os("PATH").unwrap_or_default())
        .env("GIT_CONFIG_NOSYSTEM", "1")
        .env("GIT_CONFIG_GLOBAL", "/dev/null")
        .env("GIT_OPTIONAL_LOCKS", "0")
        .args([
            "--no-pager",
            "-c",
            "core.fsmonitor=false",
            "diff",
            "--no-ext-diff",
            "--no-textconv",
            "--no-color",
            "HEAD",
            "--",
            path,
        ]);
    command
}

#[cfg(test)]
#[path = "files_tests.rs"]
mod tests;
