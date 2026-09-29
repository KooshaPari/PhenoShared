use crate::{auth::Device, App};
use serde_json::{json, Value};
use std::{
    fs, io,
    path::{Component, Path, PathBuf},
};

fn resolve(
    app: &App,
    device: &Device,
    workspace: &str,
    relative: &str,
    allow_missing: bool,
) -> io::Result<PathBuf> {
    if !device.workspaces.iter().any(|w| w == workspace) {
        return Err(io::Error::new(
            io::ErrorKind::PermissionDenied,
            "workspace denied",
        ));
    }
    let root = app
        .config
        .workspaces
        .get(workspace)
        .ok_or_else(|| io::Error::new(io::ErrorKind::NotFound, "workspace unknown"))?
        .canonicalize()?;
    let mut target = root.clone();
    for component in Path::new(relative).components() {
        match component {
            Component::Normal(part) => {
                target.push(part);
                match fs::symlink_metadata(&target) {
                    Ok(m) if m.file_type().is_symlink() => {
                        return Err(io::Error::new(
                            io::ErrorKind::PermissionDenied,
                            "symlink denied",
                        ))
                    }
                    Ok(_) => {}
                    Err(e) if e.kind() == io::ErrorKind::NotFound && allow_missing => {}
                    Err(e) => return Err(e),
                }
            }
            Component::CurDir => {}
            _ => {
                return Err(io::Error::new(
                    io::ErrorKind::PermissionDenied,
                    "invalid path",
                ))
            }
        }
    }
    if !target.starts_with(root) {
        return Err(io::Error::new(io::ErrorKind::PermissionDenied, "escape"));
    }
    Ok(target)
}

fn input<'a>(params: &'a Value, name: &str) -> io::Result<&'a str> {
    params
        .get(name)
        .and_then(Value::as_str)
        .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, format!("missing {name}")))
}

pub fn list(app: &App, device: &Device, params: &Value) -> io::Result<Value> {
    let workspace = input(params, "workspaceId")?;
    let relative = input(params, "path")?;
    let path = resolve(app, device, workspace, relative, false)?;
    let mut entries = Vec::new();
    for entry in fs::read_dir(path)?.take(501) {
        let entry = entry?;
        let kind = entry.file_type()?;
        if kind.is_symlink() {
            continue;
        }
        entries.push(json!({"name": entry.file_name().to_string_lossy(),
            "kind": if kind.is_dir() { "directory" } else { "file" }}));
    }
    if entries.len() > 500 {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "directory too large",
        ));
    }
    Ok(json!({"entries":entries}))
}

pub fn read(app: &App, device: &Device, params: &Value) -> io::Result<Value> {
    let path = resolve(
        app,
        device,
        input(params, "workspaceId")?,
        input(params, "path")?,
        false,
    )?;
    if fs::metadata(&path)?.len() > 1024 * 1024 {
        return Err(io::Error::new(io::ErrorKind::InvalidData, "file too large"));
    }
    let content = fs::read_to_string(path)?;
    Ok(json!({"content":content}))
}

pub fn write(app: &App, device: &Device, params: &Value) -> io::Result<Value> {
    let path = resolve(
        app,
        device,
        input(params, "workspaceId")?,
        input(params, "path")?,
        true,
    )?;
    let content = input(params, "content")?;
    if content.len() > 1024 * 1024 {
        return Err(io::Error::new(
            io::ErrorKind::InvalidInput,
            "content too large",
        ));
    }
    let parent = path
        .parent()
        .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, "path"))?;
    if !parent.is_dir() {
        return Err(io::Error::new(io::ErrorKind::NotFound, "parent"));
    }
    if path.is_dir() {
        return Err(io::Error::new(io::ErrorKind::InvalidInput, "directory"));
    }
    let temp = parent.join(format!(".harnessdesk-{}.tmp", uuid::Uuid::new_v4()));
    use std::io::Write;
    let mut file = crate::auth::private_file(&temp)?;
    let result = (|| {
        file.write_all(content.as_bytes())?;
        file.sync_all()?;
        fs::rename(&temp, &path)
    })();
    if result.is_err() {
        let _ = fs::remove_file(temp);
    }
    result?;
    Ok(json!({"written":content.len()}))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{auth::Registry, config::Config};
    use std::{collections::HashMap, sync::Mutex};
    #[test]
    fn scope_and_escapes() {
        let d = tempfile::tempdir().unwrap();
        let root = d.path().join("root");
        fs::create_dir(&root).unwrap();
        let registry = Registry::open(&d.path().join("devices")).unwrap();
        let token = registry.pair("device", vec!["allowed".into()]).unwrap();
        let device = registry.authenticate(&token).unwrap();
        let app = App {
            config: Config {
                host_id: "h".into(),
                host_name: "h".into(),
                socket: d.path().join("s"),
                listen: "127.0.0.1:0".into(),
                tls: None,
                adapters: vec![],
                workspaces: HashMap::from([("allowed".into(), root.clone())]),
            },
            registry,
            opens: Mutex::new(HashMap::new()),
            instance_id: "test".into(),
        };
        let p = json!({"workspaceId":"allowed","path":"a.txt","content":"hello"});
        write(&app, &device, &p).unwrap();
        assert_eq!(read(&app, &device, &p).unwrap()["content"], "hello");
        assert!(read(
            &app,
            &device,
            &json!({"workspaceId":"allowed","path":"../outside"})
        )
        .is_err());
        #[cfg(unix)]
        {
            std::os::unix::fs::symlink(d.path(), root.join("link")).unwrap();
            assert!(read(
                &app,
                &device,
                &json!({"workspaceId":"allowed","path":"link/outside"})
            )
            .is_err());
        }
        assert!(read(
            &app,
            &device,
            &json!({"workspaceId":"other","path":"a.txt"})
        )
        .is_err());
    }
}
