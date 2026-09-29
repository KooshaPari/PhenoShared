mod acp;
mod acp_policy;
mod apns;
mod auth;
mod config;
mod connections;
mod files;
mod notifications;
mod pty;
mod rpc;
mod runtime;
mod terminal;
mod transport;

use acp::Open;
use auth::Registry;
use axum::{
    extract::{Path as RoutePath, Query, State, WebSocketUpgrade},
    http::{header::AUTHORIZATION, HeaderMap, StatusCode},
    response::IntoResponse,
    routing::get,
    Router,
};
use config::Config;
use futures_util::StreamExt;
use serde_json::Value;
use std::{
    collections::HashMap,
    env, fs, io,
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
};
use tokio::{
    io::{AsyncBufReadExt, AsyncWriteExt, BufReader},
    net::{TcpListener, UnixListener},
};

pub struct App {
    notifications: Option<Arc<notifications::Notifications>>,
    terminals: Mutex<HashMap<String, terminal::Open>>,
    config: Config,
    registry: Registry,
    opens: Mutex<HashMap<String, Open>>,
    instance_id: String,
}

fn registry_path(config: &Path) -> PathBuf {
    config.with_extension("devices.json")
}

fn app(config_path: &Path) -> io::Result<Arc<App>> {
    let config = Config::load(config_path)?;
    let registry = Registry::open(&registry_path(config_path))?;
    let opens = connections::load(&config)?;
    let notifications = config
        .apns
        .clone()
        .map(|settings| {
            notifications::Notifications::new(
                settings,
                config.socket.with_extension("notifications.json"),
            )
        })
        .transpose()?;
    Ok(Arc::new(App {
        notifications,
        config,
        registry,
        opens: Mutex::new(opens),
        instance_id: uuid::Uuid::new_v4().to_string(),
        terminals: Mutex::new(HashMap::new()),
    }))
}

fn bearer(headers: &HeaderMap, app: &App) -> Option<auth::Device> {
    let value = headers.get(AUTHORIZATION)?.to_str().ok()?;
    app.registry.authenticate(value.strip_prefix("Bearer ")?)
}

async fn rpc_upgrade(
    State(app): State<Arc<App>>,
    headers: HeaderMap,
    ws: WebSocketUpgrade,
) -> impl IntoResponse {
    let Some(device) = bearer(&headers, &app) else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    ws.max_message_size(1024 * 1024)
        .on_upgrade(move |mut socket| async move {
            let mut connection = rpc::Connection::new(Some(device));
            while let Some(Ok(message)) = socket.next().await {
                let raw = match message {
                    axum::extract::ws::Message::Text(raw) => raw,
                    axum::extract::ws::Message::Ping(_) | axum::extract::ws::Message::Pong(_) => {
                        continue
                    }
                    _ => break,
                };
                let req: Value = match serde_json::from_str(&raw) {
                    Ok(value) => value,
                    Err(_) => break,
                };
                let response = rpc::handle(&app, &mut connection, req);
                if socket
                    .send(axum::extract::ws::Message::Text(
                        response.to_string().into(),
                    ))
                    .await
                    .is_err()
                {
                    break;
                }
            }
        })
        .into_response()
}

async fn acp_upgrade(
    State(app): State<Arc<App>>,
    RoutePath(id): RoutePath<String>,
    Query(query): Query<HashMap<String, String>>,
    headers: HeaderMap,
    ws: WebSocketUpgrade,
) -> impl IntoResponse {
    let Some(device) = bearer(&headers, &app) else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    let open = {
        let opens = app.opens.lock().unwrap();
        if opens.get(&id).is_some_and(|o| o.owner == device.device_id) {
            opens.get(&id).cloned()
        } else {
            None
        }
    };
    let Some(open) = open else {
        return StatusCode::NOT_FOUND.into_response();
    };
    ws.max_message_size(1024 * 1024)
        .on_upgrade(move |socket| {
            acp::proxy(
                socket,
                app,
                open,
                device,
                query.get("after").and_then(|s| s.parse().ok()).unwrap_or(0),
            )
        })
        .into_response()
}

async fn terminal_upgrade(
    State(app): State<Arc<App>>,
    RoutePath(id): RoutePath<String>,
    Query(query): Query<HashMap<String, String>>,
    headers: HeaderMap,
    ws: WebSocketUpgrade,
) -> impl IntoResponse {
    let Some(device) = bearer(&headers, &app) else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    let open = app
        .terminals
        .lock()
        .unwrap()
        .get(&id)
        .filter(|o| o.owner == device.device_id)
        .cloned();
    let Some(open) = open else {
        return StatusCode::NOT_FOUND.into_response();
    };
    ws.max_message_size(65536)
        .on_upgrade(move |socket| {
            terminal::stream(
                socket,
                open.pty,
                query.get("after").and_then(|v| v.parse().ok()).unwrap_or(0),
            )
        })
        .into_response()
}

async fn unix_connection(stream: tokio::net::UnixStream, app: Arc<App>) -> io::Result<()> {
    let (reader, mut writer) = stream.into_split();
    let mut lines = BufReader::new(reader).lines();
    let mut connection = rpc::Connection::new(None);
    while let Some(line) = lines.next_line().await? {
        if line.len() > 1024 * 1024 {
            break;
        }
        let Ok(value) = serde_json::from_str(&line) else {
            break;
        };
        let response = rpc::handle(&app, &mut connection, value);
        writer.write_all(response.to_string().as_bytes()).await?;
        writer.write_all(b"\n").await?;
    }
    Ok(())
}

async fn serve(app: Arc<App>) -> io::Result<()> {
    if app.config.socket.exists() {
        return Err(io::Error::new(
            io::ErrorKind::AlreadyExists,
            "socket exists; remove stale socket manually",
        ));
    }
    let tcp = TcpListener::bind(&app.config.listen).await?;
    let unix = UnixListener::bind(&app.config.socket)?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(&app.config.socket, fs::Permissions::from_mode(0o600))?;
    }
    let cleanup = app.clone();
    tokio::spawn(async move {
        let mut timer = tokio::time::interval(std::time::Duration::from_secs(1));
        loop {
            timer.tick().await;
            cleanup.terminals.lock().unwrap().retain(|_, open| {
                if open.pty.expired()
                    || cleanup
                        .registry
                        .authenticate_token_hash(&open.token_hash)
                        .is_none()
                {
                    open.pty.stop();
                    false
                } else {
                    true
                }
            });
        }
    });
    let router = Router::new()
        .route("/control/v1", get(rpc_upgrade))
        .route("/acp/{id}", get(acp_upgrade))
        .route("/terminal/{id}", get(terminal_upgrade))
        .with_state(app.clone());
    let tls = app
        .config
        .tls
        .as_ref()
        .map(transport::tls_acceptor)
        .transpose()?;
    let http = transport::serve(tcp, router, tls);
    tokio::select! {
        result = http => result?,
        result = async {
            loop {
                let (stream, _) = unix.accept().await?;
                let app = app.clone();
                tokio::spawn(async move { let _ = unix_connection(stream, app).await; });
            }
            #[allow(unreachable_code)] Ok::<(), io::Error>(())
        } => result?,
    }
    Ok(())
}

fn usage() -> ! {
    eprintln!("usage: harnessdesk-bridge <check|serve|pair|revoke> CONFIG [device-id [token-output-file [workspace-id...]]]");
    std::process::exit(2)
}

#[tokio::main]
async fn main() -> io::Result<()> {
    let args: Vec<String> = env::args().collect();
    if args.len() < 3 {
        usage();
    }
    let config_path = Path::new(&args[2]);
    let app = app(config_path)?;
    match args[1].as_str() {
        "check" => {
            println!(
                "host {}: config valid; {} configured adapter(s); configuration accepted",
                app.config.host_id,
                app.config.adapters.len()
            );
        }
        "serve" => serve(app).await?,
        "pair" => {
            if args.len() < 5 {
                usage();
            }
            let workspaces: Vec<String> = args[5..].to_vec();
            if workspaces
                .iter()
                .any(|w| !app.config.workspaces.contains_key(w))
            {
                return Err(io::Error::new(
                    io::ErrorKind::InvalidInput,
                    "unknown workspace",
                ));
            }

            let path = Path::new(&args[4]);
            if path.exists() {
                return Err(io::Error::new(
                    io::ErrorKind::AlreadyExists,
                    "token output exists",
                ));
            }
            use std::io::Write;
            let mut file = auth::private_file(path)?;
            let token = app.registry.pair(&args[3], workspaces)?;
            file.write_all(token.as_bytes())?;
            file.sync_all()?;
            println!("paired {}; token written to private file", args[3]);
        }
        "revoke" => {
            if args.len() != 4 {
                usage();
            }
            if !app.registry.revoke(&args[3])? {
                return Err(io::Error::new(io::ErrorKind::NotFound, "device not found"));
            }
            println!("revoked {}", args[3]);
        }
        _ => usage(),
    }
    Ok(())
}

#[cfg(test)]
mod wire_tests;
