use super::*;
use crate::{auth::Registry, config::Config, runtime::Runtime};
use serde_json::json;
use std::{collections::HashMap, sync::Mutex, time::Duration};

#[test]
fn ids_keep_type() {
    assert_ne!(id(&json!({"id":1})), id(&json!({"id":"1"})));
}

#[tokio::test]
async fn subprocesses_isolate_same_ids_and_survive_detach() {
    let dir = tempfile::tempdir().unwrap();
    let registry = Registry::open(&dir.path().join("devices")).unwrap();
    let token = registry.pair("test", vec![]).unwrap();
    let device = registry.authenticate(&token).unwrap();
    let app = Arc::new(App {
        notifications: None,
        shutdown: tokio::sync::watch::channel(false).0,
        config: Config {
            host_id: "test".into(),
            host_name: "test".into(),
            socket: dir.path().join("socket"),
            listen: "127.0.0.1:0".into(),
            tls: None,
            access: None,
            apns: None,
            herdr: None,
            terminals: vec![],
            adapters: vec![],
            workspaces: HashMap::new(),
        },
        registry,
        opens: Mutex::new(HashMap::new()),
        instance_id: "test".into(),
        terminals: Mutex::new(HashMap::new()),
    });
    let mut runtimes = vec![];
    let mut tasks = vec![];
    for marker in ["first", "second"] {
        let (input, rx) = mpsc::channel(4);
        let runtime = Runtime::new(input);
        let adapter = Adapter { harness_id:marker.into(), display_name:marker.into(),
            executable:"/usr/bin/python3".into(), args:vec!["-u".into(),"-c".into(),
                "import sys,json,time\nfor line in sys.stdin:\n r=json.loads(line); time.sleep(.05); print(json.dumps({'jsonrpc':'2.0','id':r['id'],'result':{'marker':sys.argv[1]}}),flush=True)".into(), marker.into()] };
        let open = Open::new(
            device.device_id.clone(),
            adapter,
            "browse".into(),
            AuthorizationClass::Native,
            None,
            Arc::new(Mutex::new(None)),
        );
        tasks.push(tokio::spawn(supervise(
            app.clone(),
            open,
            device.clone(),
            runtime.clone(),
            rx,
        )));
        let attachment = runtime.attach(0).unwrap();
        runtime
            .input
            .send(json!({"jsonrpc":"2.0","id":1,"method":"initialize"}).to_string())
            .await
            .unwrap();
        drop(attachment);
        runtimes.push(runtime);
    }
    for (runtime, marker) in runtimes.iter().zip(["first", "second"]) {
        tokio::time::timeout(Duration::from_secs(10), async {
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
        let _attachment = runtime.attach(0).unwrap();
        let frames = runtime.after(0).unwrap().0;
        let response: Value = serde_json::from_str(&frames[0].1).unwrap();
        assert_eq!(response["id"], 1);
        assert_eq!(response["result"]["marker"], marker);
        runtime.stop.notify_one();
    }
    for task in tasks {
        task.await.unwrap();
    }
}
