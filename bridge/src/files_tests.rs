use super::*;
use crate::{auth::Registry, config::Config};
use std::{
    collections::HashMap,
    ffi::OsString,
    process::Command,
    sync::{Arc, Barrier, Mutex},
};

fn app_for(root: &std::path::Path, state: &std::path::Path) -> (App, Device) {
    let registry = Registry::open(&state.join("devices")).unwrap();
    let token = registry.pair("device", vec!["allowed".into()]).unwrap();
    let device = registry.authenticate(&token).unwrap();
    let app = App {
        notifications: None,
        shutdown: tokio::sync::watch::channel(false).0,
        config: Config {
            host_id: "h".into(),
            host_name: "h".into(),
            socket: state.join("s"),
            listen: "127.0.0.1:0".into(),
            tls: None,
            access: None,
            apns: None,
            herdr: None,
            terminals: vec![],
            adapters: vec![],
            workspaces: HashMap::from([("allowed".into(), root.to_path_buf())]),
        },
        registry,
        opens: Mutex::new(HashMap::new()),
        instance_id: "test".into(),
        terminals: Mutex::new(HashMap::new()),
    };
    (app, device)
}

struct RestoreGitEnvironment(Vec<(&'static str, Option<OsString>)>);

impl RestoreGitEnvironment {
    fn override_values(values: &[(&'static str, &std::ffi::OsStr)]) -> Self {
        let original = values
            .iter()
            .map(|(key, _)| (*key, std::env::var_os(key)))
            .collect();
        for (key, value) in values {
            // This test intentionally exercises inherited process environment variables.
            unsafe { std::env::set_var(key, value) };
        }
        Self(original)
    }
}

impl Drop for RestoreGitEnvironment {
    fn drop(&mut self) {
        for (key, value) in self.0.drain(..) {
            match value {
                Some(value) => unsafe { std::env::set_var(key, value) },
                None => unsafe { std::env::remove_var(key) },
            }
        }
    }
}

fn git(repo: &std::path::Path, args: &[&str]) {
    let status = Command::new("git")
        .arg("-C")
        .arg(repo)
        .args(args)
        .status()
        .unwrap();
    assert!(status.success(), "git {args:?} failed");
}

fn commit_fixture(repo: &std::path::Path, content: &str) {
    git(repo, &["init", "--quiet"]);
    git(repo, &["config", "user.name", "HarnessDesk test"]);
    git(
        repo,
        &["config", "user.email", "harnessdesk-test@example.invalid"],
    );
    fs::write(repo.join("file.txt"), content).unwrap();
    git(repo, &["add", "file.txt"]);
    git(repo, &["commit", "--quiet", "-m", "fixture"]);
}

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

#[test]
fn expected_revision_allows_only_one_concurrent_writer() {
    let d = tempfile::tempdir().unwrap();
    let root = d.path().join("root");
    fs::create_dir(&root).unwrap();
    fs::write(root.join("a.txt"), "initial").unwrap();
    let (app, device) = app_for(&root, d.path());
    let app = Arc::new(app);
    let initial = read(
        &app,
        &device,
        &json!({"workspaceId":"allowed","path":"a.txt"}),
    )
    .unwrap()["revision"]
        .as_str()
        .unwrap()
        .to_owned();

    let writers = 12;
    let barrier = Arc::new(Barrier::new(writers));
    let handles = (0..writers)
        .map(|index| {
            let app = Arc::clone(&app);
            let device = device.clone();
            let barrier = Arc::clone(&barrier);
            let expected = initial.clone();
            std::thread::spawn(move || {
                let content = format!("writer-{index}:{}", "x".repeat(256 * 1024));
                barrier.wait();
                let result = write(
                    &app,
                    &device,
                    &json!({
                        "workspaceId":"allowed",
                        "path":"a.txt",
                        "content":content,
                        "expectedRevision":expected
                    }),
                );
                (content, result.is_ok())
            })
        })
        .collect::<Vec<_>>();
    let results = handles
        .into_iter()
        .map(|handle| handle.join().unwrap())
        .collect::<Vec<_>>();

    let winners = results.iter().filter(|(_, succeeded)| *succeeded).count();
    assert_eq!(winners, 1);
    let final_content = read(
        &app,
        &device,
        &json!({"workspaceId":"allowed","path":"a.txt"}),
    )
    .unwrap()["content"]
        .as_str()
        .unwrap()
        .to_owned();
    assert!(results
        .iter()
        .any(|(content, succeeded)| *succeeded && content == &final_content));
}

#[test]
fn diff_ignores_inherited_git_repository_and_index_overrides() {
    let d = tempfile::tempdir().unwrap();
    let authorized = d.path().join("authorized");
    let external = d.path().join("external");
    fs::create_dir(&authorized).unwrap();
    fs::create_dir(&external).unwrap();
    commit_fixture(&authorized, "authorized base\n");
    commit_fixture(&external, "external base\n");
    fs::write(authorized.join("file.txt"), "authorized changed\n").unwrap();
    fs::write(external.join("file.txt"), "external changed\n").unwrap();

    let (app, device) = app_for(&authorized, d.path());
    let git_dir = external.join(".git");
    let index = git_dir.join("index");
    let _restore = RestoreGitEnvironment::override_values(&[
        ("GIT_DIR", git_dir.as_os_str()),
        ("GIT_WORK_TREE", external.as_os_str()),
        ("GIT_INDEX_FILE", index.as_os_str()),
    ]);

    let result = diff(
        &app,
        &device,
        &json!({"workspaceId":"allowed","path":"file.txt"}),
    )
    .unwrap();
    let content = result["content"].as_str().unwrap();
    assert!(content.contains("authorized changed"));
    assert!(!content.contains("external changed"));
}
