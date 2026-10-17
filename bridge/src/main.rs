mod access;
mod acp;
mod acp_policy;
mod apns;
mod auth;
mod config;
mod connections;
mod files;
mod lifecycle;
mod notifications;
mod pty;
mod rpc;
mod runtime;
mod socket;
mod terminal;
mod transport;

use acp::Open;
use auth::Registry;
use axum::{
    extract::{Path as RoutePath, Query, State, WebSocketUpgrade},
    http::{header::AUTHORIZATION, HeaderMap, StatusCode},
    middleware,
    response::IntoResponse,
    routing::get,
    Router,
};
use config::Config;
use futures_util::StreamExt;
use serde_json::Value;
use std::{
    collections::HashMap,
    env, io,
    path::{Path, PathBuf},
    sync::{Arc, Mutex},
};
use tokio::net::TcpListener;
use tokio::sync::watch;

pub struct App {
    notifications: Option<Arc<notifications::Notifications>>,
    terminals: Mutex<HashMap<String, terminal::Open>>,
    shutdown: watch::Sender<bool>,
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
    let (shutdown, _) = watch::channel(false);
    Ok(Arc::new(App {
        notifications,
        config,
        registry,
        opens: Mutex::new(opens),
        instance_id: uuid::Uuid::new_v4().to_string(),
        terminals: Mutex::new(HashMap::new()),
        shutdown,
    }))
}

impl App {
    async fn stop_active(&self) {
        self.shutdown.send_replace(true);
        let runtimes: Vec<_> = self
            .opens
            .lock()
            .unwrap()
            .values()
            .filter_map(|open| open.runtime.lock().unwrap().clone())
            .collect();
        for runtime in &runtimes {
            runtime.stop.notify_one();
            runtime.end();
        }
        let supervisors: Vec<_> = runtimes
            .iter()
            .filter_map(|runtime| runtime.take_supervisor())
            .collect();
        let ptys: Vec<_> = {
            let mut terminals = self.terminals.lock().unwrap();
            let ptys = terminals.values().map(|open| open.pty.clone()).collect();
            for open in terminals.values() {
                open.pty.stop();
            }
            terminals.clear();
            ptys
        };

        let join_supervisors = async {
            for supervisor in supervisors {
                let _ = supervisor.await;
            }
        };
        let wait_ptys = async {
            while ptys
                .iter()
                .any(|pty| !pty.ended.load(std::sync::atomic::Ordering::Acquire))
            {
                tokio::time::sleep(std::time::Duration::from_millis(10)).await;
            }
        };
        let _ = tokio::time::timeout(std::time::Duration::from_secs(5), async {
            tokio::join!(join_supervisors, wait_ptys)
        })
        .await;
    }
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
            let mut shutdown = app.shutdown.subscribe();
            loop {
                let message = tokio::select! {
                    changed = shutdown.changed() => {
                        if changed.is_err() || *shutdown.borrow() { break; }
                        continue;
                    }
                    message = socket.next() => message,
                };
                let Some(Ok(message)) = message else {
                    break;
                };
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
        if opens.get(&id).is_some_and(|o| o.authorizes(&device, auth::AuthorizationClass::Native)) {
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
    let shutdown = app.shutdown.subscribe();
    ws.max_message_size(65536)
        .on_upgrade(move |socket| {
            terminal::stream(
                socket,
                open.pty,
                query.get("after").and_then(|v| v.parse().ok()).unwrap_or(0),
                shutdown,
            )
        })
        .into_response()
}

async fn serve(app: Arc<App>) -> io::Result<()> {
    let tcp = TcpListener::bind(&app.config.listen).await?;
    let router = bridge_router(app.clone());
    let tls = app
        .config
        .tls
        .as_ref()
        .map(transport::tls_acceptor)
        .transpose()?;
    let access = if let Some(config) = &app.config.access {
        let listener = TcpListener::bind(&config.listen).await?;
        let verifier = access::AccessVerifier::new(&config.team_domain, &config.audience)
            .map_err(|error| io::Error::new(io::ErrorKind::InvalidInput, error))?;
        let router = bridge_router(app.clone()).layer(middleware::from_fn_with_state(
            verifier,
            access::require_access,
        ));
        Some((listener, router))
    } else {
        None
    };
    lifecycle::serve_with_access(app, tcp, router, tls, access).await
}

fn bridge_router(app: Arc<App>) -> Router {
    Router::new()
        .route("/control/v1", get(rpc_upgrade))
        .route("/acp/{id}", get(acp_upgrade))
        .route("/terminal/{id}", get(terminal_upgrade))
        .with_state(app)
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

#[cfg(test)]
mod readonly_tests;
