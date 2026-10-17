use super::*;
use crate::{auth::Registry, config::Config, rpc};
use std::{collections::HashMap, fs, os::unix::fs::PermissionsExt, path::Path, sync::Mutex};

fn fixture(root: &Path) -> (Arc<App>, Device) {
    fs::create_dir(root.join("workspace")).unwrap();
    let program = root.join("herdr-fixture");
    fs::write(&program, r#"#!/usr/bin/python3
import json, os, pathlib, sys, time
root = pathlib.Path(__file__).parent
mode = (root / 'mode').read_text() if (root / 'mode').exists() else 'good'
args = sys.argv[3:]
with (root / 'calls').open('a') as log: log.write(json.dumps(args) + '\n')
if mode == 'hang' and args[:2] == ['agent', 'focus']:
    (root / 'pid').write_text(str(os.getpid()))
    time.sleep(60)
if mode == 'flood':
    print('x' * 70000)
    sys.exit(0)
if mode == 'inherited-pipe':
    pid = os.fork()
    if pid == 0:
        time.sleep(60)
        os._exit(0)
    print('{}', flush=True)
    sys.exit(0)
if args[:2] == ['pane', 'get']:
    result = {'pane': {'pane_id': 'wrong' if mode == 'stale' else 'w1:p1',
        'cwd': str(root / 'workspace'), 'agent_session': {'value': 'session', 'agent': 'synthetic'}}}
elif args[:2] == ['agent', 'focus']:
    if mode == 'reject':
        print(json.dumps({'error': {'message': 'not available'}}))
        sys.exit(0)
    result = {'agent': {'pane_id': 'wrong' if mode == 'wrong-agent' else 'w1:p1'}}
else:
    result = {'edges': {'layout': {'focused_pane_id': 'wrong' if mode == 'wrong-layout' else 'w1:p1'}}}
print(json.dumps({'result': result}))
"#).unwrap();
    fs::set_permissions(&program, fs::Permissions::from_mode(0o700)).unwrap();
    let registry = Registry::open(&root.join("devices")).unwrap();
    let token = registry.pair("device", vec!["workspace".into()]).unwrap();
    let device = registry.authenticate(&token).unwrap();
    let (shutdown, _) = watch::channel(false);
    let app = Arc::new(App {
        notifications: None,
        terminals: Mutex::new(HashMap::new()),
        shutdown,
        registry,
        opens: Mutex::new(HashMap::new()),
        instance_id: "fixture".into(),
        config: Config {
            host_id: "fixture".into(),
            host_name: "fixture".into(),
            socket: root.join("socket"),
            listen: "127.0.0.1:0".into(),
            tls: None,
            access: None,
            apns: None,
            herdr: Some(program),
            adapters: vec![],
            workspaces: HashMap::from([("workspace".into(), root.join("workspace"))]),
            terminals: vec![TerminalBinding {
                terminal_id: "term".into(),
                harness_id: "fixture".into(),
                session_id: "session".into(),
                workspace_id: "workspace".into(),
                herdr_session: "isolated".into(),
                pane_id: "w1:p1".into(),
                agent_name: "synthetic".into(),
            }],
        },
    });
    (app, device)
}

fn rpc_call(app: &Arc<App>, device: &Device, method: &str, params: Value) -> Value {
    let mut connection = rpc::Connection::new(Some(device.clone()));
    connection.initialized = true;
    rpc::handle(
        app,
        &mut connection,
        json!({"jsonrpc":"2.0","id":1,"method":method,"params":params}),
    )
}

#[test]
fn focus_reports_only_the_exact_verified_pane() {
    let root = tempfile::tempdir().unwrap();
    let (app, device) = fixture(root.path());
    let reply = rpc_call(
        &app,
        &device,
        "terminal/focus",
        json!({"terminalId":"term"}),
    );
    assert_eq!(reply["result"]["focused"], true);
    assert_eq!(reply["result"]["paneId"], "w1:p1");
    assert_eq!(reply["result"]["verifiedPaneId"], "w1:p1");
    assert_eq!(reply["result"]["sessionId"], "session");
    let calls = fs::read_to_string(root.path().join("calls")).unwrap();
    assert!(calls.contains("[\"agent\", \"focus\", \"w1:p1\"]"));
    assert!(!calls.contains("attach"));
    for mode in ["stale", "reject", "wrong-agent", "wrong-layout"] {
        fs::write(root.path().join("mode"), mode).unwrap();
        let reply = rpc_call(
            &app,
            &device,
            "terminal/focus",
            json!({"terminalId":"term"}),
        );
        assert_eq!(reply["error"]["code"], -32004, "{mode}: {reply}");
        assert!(reply.get("result").is_none());
    }
}

#[test]
fn readiness_is_device_scoped_and_requires_a_live_matching_binding() {
    let root = tempfile::tempdir().unwrap();
    let (app, device) = fixture(root.path());
    let hello = |device: &Device| {
        rpc_call(
            &app,
            device,
            "bridge/initialize",
            json!({"protocolVersions":["1"],"deviceId":device.device_id}),
        )
    };
    let ready = hello(&device);
    assert_eq!(ready["result"]["capabilities"]["terminalFocus"], "1");
    assert_eq!(ready["result"]["terminals"][0]["focusAvailable"], true);
    assert_eq!(
        rpc_call(&app, &device, "bridge/health", json!({}))["result"]["herdrTerminal"],
        true
    );
    fs::remove_file(root.path().join("calls")).unwrap();
    let restricted_token = app.registry.pair("restricted", vec![]).unwrap();
    let restricted = app.registry.authenticate(&restricted_token).unwrap();
    let hidden = hello(&restricted);
    assert!(hidden["result"]["capabilities"]
        .get("terminalFocus")
        .is_none());
    assert_eq!(hidden["result"]["terminals"], json!([]));
    assert_eq!(
        rpc_call(&app, &restricted, "bridge/health", json!({}))["result"]["herdrTerminal"],
        false
    );
    assert!(rpc_call(
        &app,
        &restricted,
        "terminal/focus",
        json!({"terminalId":"term"})
    )
    .get("error")
    .is_some());
    assert!(
        !root.path().join("calls").exists(),
        "unauthorized requests must not invoke Herdr"
    );
    fs::write(root.path().join("mode"), "stale").unwrap();
    let stale = hello(&device);
    assert!(stale["result"]["capabilities"]
        .get("terminalFocus")
        .is_none());
    assert_eq!(stale["result"]["terminals"][0]["focusAvailable"], false);
    assert_eq!(
        rpc_call(&app, &device, "bridge/health", json!({}))["result"]["herdrTerminal"],
        false
    );
    app.registry.revoke("device").unwrap();
    assert_eq!(hello(&device)["error"]["code"], -32002);
    assert_eq!(
        rpc_call(
            &app,
            &device,
            "terminal/focus",
            json!({"terminalId":"term"})
        )["error"]["code"],
        -32002
    );
}

#[test]
fn focus_and_inherited_pipes_have_a_deadline_and_output_limit() {
    let root = tempfile::tempdir().unwrap();
    let (app, device) = fixture(root.path());
    fs::write(root.path().join("mode"), "hang").unwrap();
    let started = Instant::now();
    let error = focus(&app, &device, &json!({"terminalId":"term"})).unwrap_err();
    assert_eq!(error.kind(), io::ErrorKind::TimedOut);
    assert!(started.elapsed() < Duration::from_secs(5));
    let pid: i32 = fs::read_to_string(root.path().join("pid"))
        .unwrap()
        .parse()
        .unwrap();
    assert!(
        rustix::process::test_kill_process(rustix::process::Pid::from_raw(pid).unwrap()).is_err()
    );
    fs::write(root.path().join("mode"), "flood").unwrap();
    assert!(focus(&app, &device, &json!({"terminalId":"term"}))
        .unwrap_err()
        .to_string()
        .contains("too large"));
    fs::write(root.path().join("mode"), "inherited-pipe").unwrap();
    let target = &app.config.terminals[0];
    let error = run(
        &app,
        target,
        &["pane", "get", "w1:p1"],
        Instant::now() + Duration::from_millis(250),
    )
    .unwrap_err();
    assert_eq!(error.kind(), io::ErrorKind::TimedOut);
}
