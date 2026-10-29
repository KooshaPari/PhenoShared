use super::*;
use crate::{
    acp::{self, Open},
    auth::Registry,
    config::{Adapter, Config},
    pty::Pty,
    runtime::Runtime,
    terminal,
};
use std::{
    collections::HashMap,
    fs,
    path::Path,
    sync::{atomic::Ordering, Mutex},
};
use tokio::{
    io::AsyncReadExt,
    net::{TcpStream, UnixStream},
    sync::{mpsc, Mutex as AsyncMutex},
};

fn app_for(dir: &Path, adapter: Adapter) -> (Arc<App>, crate::auth::Device) {
    let registry = Registry::open(&dir.join("devices.json")).unwrap();
    let token = registry.pair("test-device", vec![]).unwrap();
    let device = registry.authenticate(&token).unwrap();
    let (shutdown, _) = tokio::sync::watch::channel(false);
    let app = Arc::new(App {
        notifications: None,
        terminals: Mutex::new(HashMap::new()),
        shutdown,
        config: Config {
            host_id: "test-host".into(),
            host_name: "Test host".into(),
            socket: dir.join("bridge.sock"),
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
        instance_id: "test-instance".into(),
    });
    (app, device)
}

#[tokio::test]
async fn shutdown_stops_adapter_and_pty_and_removes_owned_socket() {
    use std::os::unix::fs::PermissionsExt;

    let temp = tempfile::tempdir().unwrap();
    let adapter = Adapter {
        harness_id: "synthetic".into(),
        display_name: "Synthetic test".into(),
        executable: Path::new("/usr/bin/python3").to_owned(),
        args: vec!["-c".into(), "import time; time.sleep(60)".into()],
    };
    let (app, device) = app_for(temp.path(), adapter.clone());
    let (input, receiver) = mpsc::channel(4);
    let runtime = Runtime::new(input);
    let open = Open::new(
        device.device_id.clone(),
        adapter,
        "browse".into(),
        crate::auth::AuthorizationClass::Native,
        None,
        Arc::new(Mutex::new(Some(runtime.clone()))),
    );
    let supervisor = tokio::spawn(acp::supervise(
        app.clone(),
        open.clone(),
        device.clone(),
        runtime.clone(),
        receiver,
    ));
    runtime.set_supervisor(supervisor);
    app.opens.lock().unwrap().insert("connection".into(), open);

    let pty = Pty::start(Path::new("/bin/sleep"), &["60".into()], temp.path(), 80, 24).unwrap();
    app.terminals.lock().unwrap().insert(
        "terminal".into(),
        terminal::Open {
            owner: device.device_id,
            token_hash: String::new(),
            binding: String::new(),
            input: false,
            pty: pty.clone(),
        },
    );

    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let address = listener.local_addr().unwrap();
    // Qualify the release probe: it must reject a listener that still owns the port.
    assert_eq!(
        TcpListener::bind(address).await.unwrap_err().kind(),
        std::io::ErrorKind::AddrInUse
    );
    let app_for_signal = app.clone();
    let socket_path = app.config.socket.clone();
    let connected_client = Arc::new(AsyncMutex::new(None));
    let client_for_signal = connected_client.clone();
    let signal = async move {
        tokio::time::timeout(Duration::from_secs(3), async {
            loop {
                if socket_path.exists() {
                    break;
                }
                tokio::time::sleep(Duration::from_millis(10)).await;
            }
        })
        .await
        .unwrap();
        let mode = fs::metadata(&app_for_signal.config.socket)
            .unwrap()
            .permissions()
            .mode()
            & 0o777;
        assert_eq!(mode, 0o600);
        *client_for_signal.lock().await = Some(UnixStream::connect(&socket_path).await.unwrap());
        tokio::time::sleep(Duration::from_millis(50)).await;
    };
    serve_until_with_access(app.clone(), listener, Router::new(), None, None, signal)
        .await
        .unwrap();

    assert!(runtime.ended());
    assert!(pty.ended.load(Ordering::Acquire));
    assert!(app.terminals.lock().unwrap().is_empty());
    assert!(!app.config.socket.exists());
    // Rebinding verifies that this service released its listener. A connection
    // refusal cannot prove that: concurrent tests may acquire this ephemeral port
    // after it is released, making a successful connection belong to a new owner.
    let released_port = TcpListener::bind(address)
        .await
        .expect("shutdown must release the owned TCP listener");
    // Independent negative control for the old connectivity assertion: this
    // different listener can accept connections although the bridge has closed.
    assert!(TcpStream::connect(address).await.is_ok());
    drop(released_port);
    let mut client = connected_client.lock().await.take().unwrap();
    let mut byte = [0];
    let result = tokio::time::timeout(Duration::from_secs(1), client.read(&mut byte))
        .await
        .unwrap();
    assert!(matches!(result, Ok(0) | Err(_)));
}

#[cfg(unix)]
#[tokio::test]
async fn registered_sigterm_interrupts_the_service_signal_wait() {
    const CHILD: &str = "HARNESSDESK_SIGTERM_TEST_CHILD";
    const READY: &str = "HARNESSDESK_SIGTERM_TEST_READY";
    if let (Ok(_), Ok(ready)) = (std::env::var(CHILD), std::env::var(READY)) {
        let mut terminate =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()).unwrap();
        fs::write(ready, b"ready").unwrap();
        wait_for_terminate(&mut terminate).await;
        return;
    }

    let temp = tempfile::tempdir().unwrap();
    let ready = temp.path().join("ready");
    let mut child = std::process::Command::new(std::env::current_exe().unwrap())
        .args([
            "--exact",
            "lifecycle::tests::registered_sigterm_interrupts_the_service_signal_wait",
        ])
        .env(CHILD, "1")
        .env(READY, &ready)
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .spawn()
        .unwrap();
    tokio::time::timeout(Duration::from_secs(5), async {
        while !ready.exists() {
            tokio::time::sleep(Duration::from_millis(10)).await;
        }
    })
    .await
    .unwrap();
    let status = std::process::Command::new("/bin/kill")
        .args(["-TERM", &child.id().to_string()])
        .status()
        .unwrap();
    assert!(status.success());
    tokio::time::timeout(Duration::from_secs(5), async {
        loop {
            if let Some(status) = child.try_wait().unwrap() {
                assert!(status.success());
                break;
            }
            tokio::time::sleep(Duration::from_millis(10)).await;
        }
    })
    .await
    .unwrap();
}
