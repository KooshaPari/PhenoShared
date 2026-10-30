use crate::{
    acp::{self, Open},
    acp_policy::Policy,
    auth::{AuthorizationClass, Device, Registry},
    config::{Adapter, Config},
    connections,
    rpc::{self, Connection},
    runtime::Runtime,
    App,
};
use serde_json::{json, Value};
use std::{
    collections::HashMap,
    sync::{Arc, Mutex},
    time::Duration,
};

struct Fixture {
    dir: tempfile::TempDir,
    app: Arc<App>,
    device: Device,
    adapter: Adapter,
}

impl Fixture {
    fn new() -> Self {
        let dir = tempfile::tempdir().unwrap();
        let registry = Registry::open(&dir.path().join("devices")).unwrap();
        let token = registry.pair("device", vec!["root".into()]).unwrap();
        let device = registry.authenticate(&token).unwrap();
        let adapter = Adapter {
            harness_id: "fixture".into(),
            display_name: "Fixture".into(),
            executable: "/usr/bin/python3".into(),
            args: vec![],
        };
        let config = Config {
            host_id: "host".into(),
            host_name: "Host".into(),
            socket: dir.path().join("socket"),
            listen: "127.0.0.1:0".into(),
            tls: None,
            access: None,
            apns: None,
            herdr: None,
            terminals: vec![],
            adapters: vec![adapter.clone()],
            workspaces: HashMap::from([("root".into(), dir.path().into())]),
        };
        let app = Arc::new(App {
            notifications: None,
            terminals: Mutex::new(HashMap::new()),
            shutdown: tokio::sync::watch::channel(false).0,
            config,
            registry,
            opens: Mutex::new(HashMap::new()),
            instance_id: "instance".into(),
        });
        Self {
            dir,
            app,
            device,
            adapter,
        }
    }

    fn open(&self, class: AuthorizationClass) -> Open {
        Open::new(
            self.device.device_id.clone(),
            self.adapter.clone(),
            "browse".into(),
            class,
            None,
            Arc::new(Mutex::new(None)),
        )
    }

    fn connection(&self, class: AuthorizationClass) -> Connection {
        let mut connection = Connection::with_authorization(Some(self.device.clone()), class);
        let response = rpc::handle(
            &self.app,
            &mut connection,
            json!({
                "jsonrpc":"2.0", "id":1, "method":"bridge/initialize",
                "params":{"protocolVersions":["1"], "deviceId":self.device.device_id,
                    "authorization":"native"}
            }),
        );
        assert!(response.get("result").is_some(), "{response}");
        if class == AuthorizationClass::WebReadOnly {
            assert_eq!(response["result"]["capabilities"], json!({}));
            assert_eq!(response["result"]["terminals"], json!([]));
        } else {
            assert_eq!(response["result"]["capabilities"]["filesWrite"], "1");
        }
        connection
    }
}

fn request(method: &str, params: Value) -> Value {
    json!({"jsonrpc":"2.0", "id":2, "method":method, "params":params})
}

#[test]
fn readonly_rpc_blocks_mutations_and_cannot_reuse_or_close_native_open() {
    let f = Fixture::new();
    let mut native = f.connection(AuthorizationClass::Native);
    let mut web = f.connection(AuthorizationClass::WebReadOnly);
    let native_id = uuid::Uuid::new_v4().to_string();
    let web_id = uuid::Uuid::new_v4().to_string();
    let open_params = |id: &str| json!({"harnessId":"fixture", "mode":"browse", "connectionId":id});
    assert!(rpc::handle(
        &f.app,
        &mut native,
        request("acp/open", open_params(&native_id))
    )
    .get("result")
    .is_some());
    assert!(rpc::handle(
        &f.app,
        &mut web,
        request("acp/open", open_params(&native_id))
    )
    .get("error")
    .is_some());
    assert!(rpc::handle(
        &f.app,
        &mut web,
        request("acp/close", json!({"connectionId":native_id}))
    )
    .get("error")
    .is_some());
    assert!(f.app.opens.lock().unwrap().contains_key(&native_id));
    assert!(
        rpc::handle(&f.app, &mut web, request("acp/open", open_params(&web_id)))
            .get("result")
            .is_some()
    );
    for method in [
        "files/write",
        "files/read",
        "terminal/attach",
        "terminal/focus",
        "terminal/input",
        "terminal/resize",
        "terminal/detach",
        "notifications/register",
        "notifications/revoke",
        "session/prompt",
        "session/cancel",
        "session/new",
        "future/mutation",
    ] {
        let result = rpc::handle(
            &f.app,
            &mut web,
            request(method, json!({"authorization":"native"})),
        );
        assert_eq!(
            result["error"]["message"], "read-only connection",
            "{method}"
        );
    }
    assert!(
        rpc::handle(&f.app, &mut web, request("bridge/health", json!({})))
            .get("result")
            .is_some()
    );
    let restored = connections::load(&f.app.config).unwrap();
    assert_eq!(
        restored[&web_id].authorization(),
        AuthorizationClass::WebReadOnly
    );
    assert_eq!(
        restored[&native_id].authorization(),
        AuthorizationClass::Native
    );
    assert!(!restored[&web_id].authorizes(&f.device, AuthorizationClass::Native));
    assert!(rpc::handle(
        &f.app,
        &mut native,
        request("acp/open", open_params(&web_id))
    )
    .get("error")
    .is_some());
    assert!(rpc::handle(
        &f.app,
        &mut web,
        request("acp/close", json!({"connectionId":web_id}))
    )
    .get("result")
    .is_some());
}

#[test]
fn readonly_acp_preserves_scoped_passive_load_and_denies_control_even_with_owned_state() {
    let f = Fixture::new();
    let web = f.open(AuthorizationClass::WebReadOnly);
    let mut policy = Policy::new(AuthorizationClass::WebReadOnly);
    policy
        .pending
        .insert("init".into(), request("initialize", json!({})));
    let mut hello =
        json!({"result":{"agentCapabilities":{"_meta":{"jcode.interactionController":true}}}});
    assert!(policy.response("init", &mut hello, &f.device, &f.app));
    assert!(hello
        .pointer("/result/agentCapabilities/_meta/jcode.interactionController")
        .is_none());
    policy
        .pending
        .insert("list".into(), request("session/list", json!({})));
    let cwd = f.dir.path().to_str().unwrap();
    let mut response = json!({"result":{"sessions":[
        {"sessionId":"allowed","cwd":cwd}, {"sessionId":"outside","cwd":"/"}
    ]}});
    assert!(policy.response("list", &mut response, &f.device, &f.app));
    assert_eq!(response["result"]["sessions"].as_array().unwrap().len(), 1);
    let passive = request(
        "session/load",
        json!({"sessionId":"allowed", "cwd":cwd, "mcpServers":[]}),
    );
    assert!(policy.permits(&passive, &web, &f.device, &f.app));
    let mut control = passive.clone();
    control["params"]["_meta"] = json!({"jcode.interactionController":true});
    assert!(!policy.permits(&control, &web, &f.device, &f.app));
    for key in ["sessionId", "cwd"] {
        let mut wrong = passive.clone();
        wrong["params"][key] = json!("unlisted");
        assert!(!policy.permits(&wrong, &web, &f.device, &f.app));
    }
    policy.owned.insert("allowed".into());
    for method in [
        "session/prompt",
        "session/cancel",
        "session/new",
        "session/request_permission",
        "unknown",
    ] {
        assert!(!policy.permits(
            &request(method, json!({"sessionId":"allowed"})),
            &web,
            &f.device,
            &f.app
        ));
    }
    assert!(!policy.permits(
        &json!({"jsonrpc":"2.0","id":1,"result":{"action":"accept"}}),
        &web,
        &f.device,
        &f.app
    ));
}

#[tokio::test]
async fn readonly_supervisor_never_forwards_mutating_frames_or_callback_responses() {
    let f = Fixture::new();
    let attacks = [
        request(
            "initialize",
            json!({"_meta":{"jcode.interactionController":true}}),
        ),
        request(
            "session/load",
            json!({"sessionId":"x", "cwd":f.dir.path(), "mcpServers":[], "_meta":{"jcode.interactionController":true}}),
        ),
        request("session/prompt", json!({"sessionId":"x", "prompt":[]})),
        request("session/cancel", json!({"sessionId":"x"})),
        json!({"jsonrpc":"2.0", "id":"callback", "result":{"outcome":{"outcome":"selected", "optionId":"allow"}}}),
    ];
    for (index, attack) in attacks.into_iter().enumerate() {
        let log = f.dir.path().join(format!("received-{index}"));
        let mut open = f.open(AuthorizationClass::WebReadOnly);
        open.adapter.args = vec![
            "-u".into(),
            "-c".into(),
            "import sys,json
for line in sys.stdin:
 with open(sys.argv[1], 'a') as f: f.write(line)
 r=json.loads(line)
 print(json.dumps({'jsonrpc':'2.0','id':r['id'],'result':{}}),flush=True)"
                .into(),
            log.to_str().unwrap().into(),
        ];
        let (input, receiver) = tokio::sync::mpsc::channel(4);
        let runtime = Runtime::new(input);
        let task = tokio::spawn(acp::supervise(
            f.app.clone(),
            open,
            f.device.clone(),
            runtime.clone(),
            receiver,
        ));
        runtime
            .input
            .send(request("initialize", json!({})).to_string())
            .await
            .unwrap();
        tokio::time::timeout(Duration::from_secs(5), async {
            loop {
                let notified = runtime.changed.notified();
                if !runtime.after(0).unwrap().0.is_empty() {
                    break;
                }
                notified.await;
            }
        })
        .await
        .unwrap();
        runtime.input.send(attack.to_string()).await.unwrap();
        tokio::time::timeout(Duration::from_secs(5), task)
            .await
            .unwrap()
            .unwrap();
        let received = std::fs::read_to_string(log).unwrap();
        assert_eq!(
            received.lines().count(),
            1,
            "attack reached adapter: {attack}"
        );
        assert_eq!(
            serde_json::from_str::<Value>(received.trim()).unwrap()["method"],
            "initialize"
        );
    }
}
