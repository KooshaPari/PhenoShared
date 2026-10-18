use super::*;
use futures_util::SinkExt;
use serde_json::json;
use std::fs;
use tokio_tungstenite::{
    connect_async,
    tungstenite::{client::IntoClientRequest, Message},
};

#[tokio::test]
async fn websocket_replay_and_open_retry_keep_one_process() {
    let temp = tempfile::tempdir().unwrap();
    let registry = Registry::open(&temp.path().join("devices")).unwrap();
    let token = registry.pair("device", vec![]).unwrap();
    let device = registry.authenticate(&token).unwrap();
    let marker = temp.path().join("starts");
    let adapter = config::Adapter {
        harness_id:"synthetic".into(), display_name:"Synthetic test".into(), executable:"/usr/bin/python3".into(),
        args:vec!["-u".into(),"-c".into(),
            "import sys,json,time\nopen(sys.argv[1],'a').write('start\\n')\nfor line in sys.stdin:\n r=json.loads(line); time.sleep(.1); print(json.dumps({'jsonrpc':'2.0','id':r['id'],'result':{'ok':True}}),flush=True)".into(), marker.to_string_lossy().into()],
    };
    let (shutdown, _) = tokio::sync::watch::channel(false);
    let app = Arc::new(App {
        notifications: None,
        shutdown,
        config: Config {
            host_id: "h".into(),
            host_name: "h".into(),
            socket: temp.path().join("s"),
            listen: "127.0.0.1:0".into(),
            tls: None,
            access: None,
            apns: None,
            herdr: None,
            terminals: vec![],
            adapters: vec![adapter],
            workspaces: HashMap::new(),
        },
        registry,
        opens: Mutex::new(HashMap::new()),
        instance_id: "test".into(),
        terminals: Mutex::new(HashMap::new()),
    });
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let address = listener.local_addr().unwrap();
    let router = Router::new()
        .route("/acp/{id}", get(acp_upgrade))
        .with_state(app.clone());
    let server = tokio::spawn(async move {
        axum::serve(listener, router).await.unwrap();
    });
    let mut control = rpc::Connection::new(Some(device));
    assert!(rpc::handle(&app,&mut control,json!({"jsonrpc":"2.0","id":0,"method":"bridge/initialize","params":{"protocolVersions":["1"],"deviceId":"device"}})).get("result").is_some());
    let id = uuid::Uuid::new_v4().to_string();
    let request = json!({"jsonrpc":"2.0","id":1,"method":"acp/open","params":{"harnessId":"synthetic","mode":"browse","connectionId":id}});
    let first = rpc::handle(&app, &mut control, request.clone());
    assert_eq!(first, rpc::handle(&app, &mut control, request));
    assert_eq!(app.opens.lock().unwrap().len(), 1);
    let endpoint = format!("ws://{address}/acp/{id}");
    assert!(connect_async(&endpoint).await.is_err());
    let mut request = endpoint.into_client_request().unwrap();
    request
        .headers_mut()
        .insert("Authorization", format!("Bearer {token}").parse().unwrap());
    let (mut socket, _) = connect_async(request).await.unwrap();
    socket
        .send(Message::Text(
            json!({"jsonrpc":"2.0","id":7,"method":"initialize"})
                .to_string()
                .into(),
        ))
        .await
        .unwrap();
    let response = tokio::time::timeout(std::time::Duration::from_secs(10), socket.next())
        .await
        .unwrap()
        .unwrap()
        .unwrap();
    assert_eq!(
        serde_json::from_str::<Value>(response.to_text().unwrap()).unwrap()["id"],
        7
    );
    socket.close(None).await.unwrap();
    drop(socket);
    tokio::time::sleep(std::time::Duration::from_millis(30)).await;
    let mut request = format!("ws://{address}/acp/{id}?after=0")
        .into_client_request()
        .unwrap();
    request
        .headers_mut()
        .insert("Authorization", format!("Bearer {token}").parse().unwrap());
    let (mut resumed, _) = connect_async(request).await.unwrap();
    let replay = tokio::time::timeout(std::time::Duration::from_secs(10), resumed.next())
        .await
        .unwrap()
        .unwrap()
        .unwrap();
    assert_eq!(replay.to_text().unwrap(), response.to_text().unwrap());
    assert_eq!(fs::read_to_string(marker).unwrap(), "start\n");
    let reopened = rpc::handle(
        &app,
        &mut control,
        json!({"jsonrpc":"2.0","id":"new-client","method":"acp/open","params":{"harnessId":"synthetic","mode":"browse","connectionId":id}}),
    );
    assert_eq!(reopened["result"]["agentHello"]["ok"], true);
    assert_eq!(reopened["result"]["ended"], false);
    let restored = connections::load(&app.config).unwrap();
    assert_eq!(restored.len(), 1);
    assert!(
        restored[&id]
            .runtime
            .lock()
            .unwrap()
            .as_ref()
            .unwrap()
            .after(0)
            .unwrap()
            .1
    );
    rpc::handle(
        &app,
        &mut control,
        json!({"jsonrpc":"2.0","id":2,"method":"acp/close","params":{"connectionId":id}}),
    );
    server.abort();
}

/// Builds an App whose config drives Herdr availability off `herdr`/`terminals`.
fn focus_app(temp: &std::path::Path, registry: Registry, herdr: Option<&std::path::Path>) -> (Arc<App>, auth::Device) {
    focus_app_with_panes(temp, registry, herdr, &[("term", "w1:p1")])
}

/// Same as [`focus_app`], but binds each `(terminal_id, pane_id)` pair so a test
/// can place terminals in panes other than the default one.
fn focus_app_with_panes(
    temp: &std::path::Path,
    registry: Registry,
    herdr: Option<&std::path::Path>,
    panes: &[(&str, &str)],
) -> (Arc<App>, auth::Device) {
    let token = registry.pair("device", vec!["workspace".to_string()]).unwrap();
    let device = registry.authenticate(&token).unwrap();
    let workspace = temp.join("workspace");
    std::fs::create_dir_all(&workspace).unwrap();
    let mut workspaces = HashMap::new();
    workspaces.insert("workspace".to_string(), workspace);
    let terminals = match herdr {
        Some(_) => panes
            .iter()
            .map(|(terminal_id, pane_id)| config::TerminalBinding {
                terminal_id: (*terminal_id).into(),
                harness_id: "synthetic".into(),
                session_id: "session".into(),
                workspace_id: "workspace".into(),
                herdr_session: "default".into(),
                pane_id: (*pane_id).into(),
                agent_name: "synthetic".into(),
            })
            .collect(),
        None => vec![],
    };
    let (shutdown, _) = tokio::sync::watch::channel(false);
    let app = Arc::new(App {
        notifications: None,
        shutdown,
        config: Config {
            host_id: "h".into(),
            host_name: "h".into(),
            socket: temp.join("s"),
            listen: "127.0.0.1:0".into(),
            tls: None,
            access: None,
            apns: None,
            herdr: herdr.map(|p| p.into()),
            terminals,
            adapters: vec![],
            workspaces,
        },
        registry,
        opens: Mutex::new(HashMap::new()),
        instance_id: "test".into(),
        terminals: Mutex::new(HashMap::new()),
    });
    (app, device)
}

fn initialized(app: &Arc<App>, device: auth::Device) -> rpc::Connection {
    let mut control = rpc::Connection::new(Some(device));
    assert!(rpc::handle(
        app,
        &mut control,
        json!({"jsonrpc":"2.0","id":0,"method":"bridge/initialize","params":{"protocolVersions":["1"],"deviceId":"device"}}),
    )
    .get("result")
    .is_some());
    control
}

#[test]
fn terminal_focus_is_dispatched_and_rejects_unknown_terminal() {
    let temp = tempfile::tempdir().unwrap();
    let registry = Registry::open(&temp.path().join("devices")).unwrap();
    let (app, device) = focus_app(temp.path(), registry, Some(std::path::Path::new("/usr/bin/true")));
    let mut control = initialized(&app, device);

    // Registered: not "method not found" even though the Herdr identity probe fails.
    let missing = rpc::handle(
        &app,
        &mut control,
        json!({"jsonrpc":"2.0","id":1,"method":"terminal/focus","params":{"terminalId":"absent"}}),
    );
    assert_eq!(missing["error"]["code"], -32004);
    assert_ne!(missing["error"]["message"], "method not found");

    // A configured terminal is accepted by the dispatcher and reaches Herdr.
    let known = rpc::handle(
        &app,
        &mut control,
        json!({"jsonrpc":"2.0","id":2,"method":"terminal/focus","params":{"terminalId":"term"}}),
    );
    assert_ne!(known["error"]["message"], "method not found");
    assert!(known.get("result").is_some() || known["error"]["code"] == -32004);

    // Missing terminalId is rejected cleanly rather than panicking.
    let malformed = rpc::handle(
        &app,
        &mut control,
        json!({"jsonrpc":"2.0","id":3,"method":"terminal/focus","params":{}}),
    );
    assert_eq!(malformed["error"]["code"], -32004);
}

#[test]
fn capability_advertisement_tracks_real_herdr_availability() {
    let temp = tempfile::tempdir().unwrap();
    let registry = Registry::open(&temp.path().join("devices")).unwrap();
    let (with_herdr, device) = focus_app(temp.path(), registry, Some(std::path::Path::new("/usr/bin/true")));
    let mut control = initialized(&with_herdr, device);
    let advertised = rpc::handle(
        &with_herdr,
        &mut control,
        json!({"jsonrpc":"2.0","id":1,"method":"bridge/initialize","params":{"protocolVersions":["1"],"deviceId":"device"}}),
    );
    assert_eq!(advertised["result"]["capabilities"]["terminalFocus"], "1");
    let health = rpc::handle(&with_herdr, &mut control, json!({"jsonrpc":"2.0","id":2,"method":"bridge/health"}));
    assert_eq!(health["result"]["herdrTerminal"], true);

    let registry = Registry::open(&temp.path().join("devices2")).unwrap();
    let (without_herdr, device) = focus_app(temp.path(), registry, None);
    let mut control = initialized(&without_herdr, device);
    let advertised = rpc::handle(
        &without_herdr,
        &mut control,
        json!({"jsonrpc":"2.0","id":1,"method":"bridge/initialize","params":{"protocolVersions":["1"],"deviceId":"device"}}),
    );
    assert!(advertised["result"]["capabilities"].get("terminalFocus").is_none());
    let health = rpc::handle(&without_herdr, &mut control, json!({"jsonrpc":"2.0","id":2,"method":"bridge/health"}));
    assert_eq!(health["result"]["herdrTerminal"], false);
}

/// Writes an executable fake Herdr that answers the calls `terminal::focus`
/// makes and records the argv of every invocation, so focus verification can be
/// exercised deterministically without live panes.
///
/// `attached_pane`/`attached_tab` model the UI-side facts that made the old
/// `pane edges --current` gate wrong: the attached tab keeps reporting its own
/// layout and its own focused pane even after focus moves to another tab.
/// `focused_pane` is the pane that actually holds programmatic focus.
fn fake_herdr(
    dir: &std::path::Path,
    cwd: &std::path::Path,
    attached_pane: &str,
    attached_tab: &str,
    focused_pane: &str,
) -> std::path::PathBuf {
    // Interpolated into the fake's source as Python literals, so the Rust side
    // never has to escape braces inside a format string.
    let (log, cwd, attached_pane, attached_tab, focused_pane) = (
        repr(&dir.join("herdr.log").to_string_lossy()),
        repr(&cwd.to_string_lossy()),
        repr(attached_pane),
        repr(attached_tab),
        repr(focused_pane),
    );
    let script = r#"#!/usr/bin/env python3
import json,sys
argv = sys.argv[1:]
with open(LOG, "a") as f:
    f.write(json.dumps(argv) + "\n")
assert argv[:1] == ["--session"], argv
rest = argv[2:]
# Identity probe, issued by terminal::verify before any focus is attempted.
if rest[:2] == ["pane", "get"]:
    pane = rest[2]
    print(json.dumps({"id": "cli:pane:get", "result": {"type": "pane", "pane": {
        "pane_id": pane, "cwd": CWD, "focused": pane == FOCUSED_PANE,
        "agent_session": {"agent": "synthetic", "value": "session"}}}}))
elif rest[:2] == ["agent", "focus"]:
    pane = rest[2]
    print(json.dumps({"id": "cli:agent:focus", "result": {"agent": {
        "pane_id": pane, "tab_id": "w9:t9", "workspace_id": "w9", "agent": "synthetic"}}}))
elif rest[:2] == ["pane", "edges"]:
    # The attached tab's layout: stale w.r.t. programmatic focus by construction.
    print(json.dumps({"id": "cli:pane:edges", "result": {"edges": {"layout": {
        "tab_id": ATTACHED_TAB, "workspace_id": "w1",
        "focused_pane_id": ATTACHED_PANE,
        "panes": [{"pane_id": ATTACHED_PANE}]}}}}))
else:
    sys.exit(1)
"#
    .replace("LOG", &log)
    .replace("CWD", &cwd)
    .replace("ATTACHED_PANE", &attached_pane)
    .replace("ATTACHED_TAB", &attached_tab)
    .replace("FOCUSED_PANE", &focused_pane);
    let path = dir.join("herdr");
    fs::write(&path, script).unwrap();
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(&path, fs::Permissions::from_mode(0o755)).unwrap();
    }
    path
}

/// Renders a string as a Python literal.
fn repr(value: &str) -> String {
    format!("{value:?}")
}

/// Gate 2 must verify the TARGET pane's own `focused` flag, not the attached
/// tab's layout, so a cross-tab or cross-workspace target still verifies and a
/// genuinely unraised pane still fails.
#[test]
fn terminal_focus_verifies_pane_scoped_across_tabs() {
    // The raised pane lives in tab w9:t9 while the UI is still attached to
    // w1:t1, whose layout reports a completely different focused pane.
    let temp = tempfile::tempdir().unwrap();
    let cwd = temp.path().join("workspace");
    std::fs::create_dir_all(&cwd).unwrap();
    let herdr = fake_herdr(temp.path(), &cwd, "w1:p1", "w1:t1", "w9:p9");
    let registry = Registry::open(&temp.path().join("devices")).unwrap();
    let (app, device) =
        focus_app_with_panes(temp.path(), registry, Some(&herdr), &[("term", "w9:p9")]);
    let mut control = initialized(&app, device);
    let raised = rpc::handle(
        &app,
        &mut control,
        json!({"jsonrpc":"2.0","id":1,"method":"terminal/focus","params":{"terminalId":"term"}}),
    );
    assert!(raised.get("error").is_none(), "cross-tab focus must not be denied: {raised}");
    assert_eq!(raised["result"]["focused"], true);
    assert_eq!(raised["result"]["verifiedPaneId"], "w9:p9");
    assert_eq!(raised["result"]["agent"]["pane_id"], "w9:p9");

    // Verification must come from `pane get <target>`, never from the attached tab.
    let log = fs::read_to_string(temp.path().join("herdr.log")).unwrap();
    let calls: Vec<Vec<String>> = log
        .lines()
        .map(|line| serde_json::from_str::<Vec<String>>(line).unwrap())
        .collect();
    assert!(
        calls.iter().any(|c| c.get(2).map(String::as_str) == Some("pane")
            && c.get(3).map(String::as_str) == Some("get")
            && c.get(4).map(String::as_str) == Some("w9:p9")),
        "focus must verify the target pane directly: {calls:?}"
    );
    assert!(
        !calls.iter().any(|c| c.get(2).map(String::as_str) == Some("edges")),
        "focus must not depend on the tab-scoped edges layout: {calls:?}"
    );
}

/// A raise that never landed must never be reported as a successful wake, even
/// though the attached tab's layout happens to name the target pane.
#[test]
fn terminal_focus_rejects_pane_that_was_not_raised() {
    let temp = tempfile::tempdir().unwrap();
    // The attached tab's focused_pane_id equals the target, but the target's own
    // pane-scoped `focused` flag is false: the raise did not happen.
    let cwd = temp.path().join("workspace");
    std::fs::create_dir_all(&cwd).unwrap();
    let herdr = fake_herdr(temp.path(), &cwd, "w9:p9", "w1:t1", "w1:p1");
    let registry = Registry::open(&temp.path().join("devices")).unwrap();
    let (app, device) =
        focus_app_with_panes(temp.path(), registry, Some(&herdr), &[("term", "w9:p9")]);
    let mut control = initialized(&app, device);
    let unraised = rpc::handle(
        &app,
        &mut control,
        json!({"jsonrpc":"2.0","id":1,"method":"terminal/focus","params":{"terminalId":"term"}}),
    );
    assert_eq!(unraised["error"]["code"], -32004);
    assert!(unraised.get("result").is_none(), "an unraised pane must never report focused");
}
