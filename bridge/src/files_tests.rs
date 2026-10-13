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
        notifications: None,
        shutdown: tokio::sync::watch::channel(false).0,
        config: Config {
            host_id: "h".into(),
            host_name: "h".into(),
            socket: d.path().join("s"),
            listen: "127.0.0.1:0".into(),
            tls: None,
            access: None,
            apns: None,
            herdr: None,
            terminals: vec![],
            adapters: vec![],
            workspaces: HashMap::from([("allowed".into(), root.clone())]),
        },
        registry,
        opens: Mutex::new(HashMap::new()),
        instance_id: "test".into(),
        terminals: Mutex::new(HashMap::new()),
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

#[test]
fn replacement_races_do_not_follow_symlinks_and_revisions_fail_closed() {
    let d = tempfile::tempdir().unwrap();
    let root = d.path().join("root");
    let outside = d.path().join("outside");
    fs::create_dir_all(root.join("sub")).unwrap();
    fs::create_dir(&outside).unwrap();
    fs::write(root.join("sub/data"), "inside").unwrap();
    fs::write(outside.join("data"), "secret").unwrap();
    let registry = Registry::open(&d.path().join("devices")).unwrap();
    let token = registry.pair("device", vec!["allowed".into()]).unwrap();
    let device = registry.authenticate(&token).unwrap();
    let app = App {
        notifications: None,
        shutdown: tokio::sync::watch::channel(false).0,
        config: Config {
            host_id: "h".into(),
            host_name: "h".into(),
            socket: d.path().join("s"),
            listen: "127.0.0.1:0".into(),
            tls: None,
            access: None,
            apns: None,
            herdr: None,
            terminals: vec![],
            adapters: vec![],
            workspaces: HashMap::from([("allowed".into(), root.clone())]),
        },
        registry,
        opens: Mutex::new(HashMap::new()),
        instance_id: "test".into(),
        terminals: Mutex::new(HashMap::new()),
    };
    let swap_root = root.clone();
    let swap = std::thread::spawn(move || {
        for _ in 0..200 {
            fs::rename(swap_root.join("sub"), swap_root.join("held")).unwrap();
            std::os::unix::fs::symlink(&outside, swap_root.join("sub")).unwrap();
            fs::remove_file(swap_root.join("sub")).unwrap();
            fs::rename(swap_root.join("held"), swap_root.join("sub")).unwrap();
        }
    });
    let request = json!({"workspaceId":"allowed","path":"sub/data"});
    for _ in 0..500 {
        if let Ok(value) = read(&app, &device, &request) {
            assert_eq!(value["content"], "inside");
        }
    }
    swap.join().unwrap();
    assert!(write(&app,&device,&json!({"workspaceId":"allowed","path":"sub/data","content":"changed","expectedRevision":"stale"})).is_err());
    assert_eq!(read(&app, &device, &request).unwrap()["content"], "inside");
    let revision = read(&app, &device, &request).unwrap()["revision"]
        .as_str()
        .unwrap()
        .to_owned();
    write(&app,&device,&json!({"workspaceId":"allowed","path":"sub/data","content":"changed","expectedRevision":revision})).unwrap();
    assert_eq!(read(&app, &device, &request).unwrap()["content"], "changed");
}
