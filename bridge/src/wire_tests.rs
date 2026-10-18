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
    assert!(rpc::handle(&app,&mut control,json!({"jsonrpc":"2.0","id":0,"method":"bridge/initialize","params":{"protocolVersions":["1"],"deviceId":"device"}})).await.get("result").is_some());
    let id = uuid::Uuid::new_v4().to_string();
    let request = json!({"jsonrpc":"2.0","id":1,"method":"acp/open","params":{"harnessId":"synthetic","mode":"browse","connectionId":id}});
    let first = rpc::handle(&app, &mut control, request.clone()).await;
    assert_eq!(first, rpc::handle(&app, &mut control, request).await);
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
    ).await;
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
    )
    .await;
    server.abort();
}

/// Builds an App whose config drives Herdr availability off `herdr`/`terminals`.
fn focus_app(
    temp: &std::path::Path,
    registry: Registry,
    herdr: Option<&std::path::Path>,
) -> (Arc<App>, auth::Device) {
    let token = registry
        .pair("device", vec!["workspace".to_string()])
        .unwrap();
    let device = registry.authenticate(&token).unwrap();
    let workspace = temp.join("workspace");
    std::fs::create_dir_all(&workspace).unwrap();
    let mut workspaces = HashMap::new();
    workspaces.insert("workspace".to_string(), workspace);
    let terminals = match herdr {
        Some(_) => vec![config::TerminalBinding {
            terminal_id: "term".into(),
            harness_id: "synthetic".into(),
            session_id: "session".into(),
            workspace_id: "workspace".into(),
            herdr_session: "default".into(),
            pane_id: "w1:p1".into(),
            agent_name: "synthetic".into(),
        }],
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

async fn initialized(app: &Arc<App>, device: auth::Device) -> rpc::Connection {
    let mut control = rpc::Connection::new(Some(device));
    assert!(rpc::handle(
        app,
        &mut control,
        json!({"jsonrpc":"2.0","id":0,"method":"bridge/initialize","params":{"protocolVersions":["1"],"deviceId":"device"}}),
    ).await
    .get("result")
    .is_some());
    control
}

#[tokio::test]
async fn terminal_focus_is_dispatched_and_rejects_unknown_terminal() {
    let temp = tempfile::tempdir().unwrap();
    let registry = Registry::open(&temp.path().join("devices")).unwrap();
    let (app, device) = focus_app(
        temp.path(),
        registry,
        Some(std::path::Path::new("/usr/bin/true")),
    );
    let mut control = initialized(&app, device).await;

    // Registered: not "method not found" even though the Herdr identity probe fails.
    let missing = rpc::handle(
        &app,
        &mut control,
        json!({"jsonrpc":"2.0","id":1,"method":"terminal/focus","params":{"terminalId":"absent"}}),
    )
    .await;
    assert_eq!(missing["error"]["code"], -32004);
    assert_ne!(missing["error"]["message"], "method not found");

    // A configured terminal is accepted by the dispatcher and reaches Herdr.
    let known = rpc::handle(
        &app,
        &mut control,
        json!({"jsonrpc":"2.0","id":2,"method":"terminal/focus","params":{"terminalId":"term"}}),
    )
    .await;
    assert_ne!(known["error"]["message"], "method not found");
    assert!(known.get("result").is_some() || known["error"]["code"] == -32004);

    // Missing terminalId is rejected cleanly rather than panicking.
    let malformed = rpc::handle(
        &app,
        &mut control,
        json!({"jsonrpc":"2.0","id":3,"method":"terminal/focus","params":{}}),
    )
    .await;
    assert_eq!(malformed["error"]["code"], -32004);
}

#[tokio::test]
async fn capability_advertisement_tracks_real_herdr_availability() {
    let temp = tempfile::tempdir().unwrap();
    let registry = Registry::open(&temp.path().join("devices")).unwrap();
    let (with_herdr, device) = focus_app(
        temp.path(),
        registry,
        Some(std::path::Path::new("/usr/bin/true")),
    );
    let mut control = initialized(&with_herdr, device).await;
    let advertised = rpc::handle(
        &with_herdr,
        &mut control,
        json!({"jsonrpc":"2.0","id":1,"method":"bridge/initialize","params":{"protocolVersions":["1"],"deviceId":"device"}}),
    ).await;
    // A configured executable that cannot prove pane identity is not ready.
    assert!(advertised["result"]["capabilities"]
        .get("terminalFocus")
        .is_none());
    let health = rpc::handle(
        &with_herdr,
        &mut control,
        json!({"jsonrpc":"2.0","id":2,"method":"bridge/health"}),
    )
    .await;
    assert_eq!(health["result"]["herdrTerminal"], false);

    let registry = Registry::open(&temp.path().join("devices2")).unwrap();
    let (without_herdr, device) = focus_app(temp.path(), registry, None);
    let mut control = initialized(&without_herdr, device).await;
    let advertised = rpc::handle(
        &without_herdr,
        &mut control,
        json!({"jsonrpc":"2.0","id":1,"method":"bridge/initialize","params":{"protocolVersions":["1"],"deviceId":"device"}}),
    ).await;
    assert!(advertised["result"]["capabilities"]
        .get("terminalFocus")
        .is_none());
    let health = rpc::handle(
        &without_herdr,
        &mut control,
        json!({"jsonrpc":"2.0","id":2,"method":"bridge/health"}),
    )
    .await;
    assert_eq!(health["result"]["herdrTerminal"], false);
}
