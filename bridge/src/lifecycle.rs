use crate::{socket, transport, App};
use axum::Router;
use std::{future::Future, io, sync::Arc, time::Duration};
use tokio::{
    io::{AsyncBufReadExt, AsyncWriteExt, BufReader},
    net::{TcpListener, UnixListener},
    task::JoinSet,
};
use tokio_rustls::TlsAcceptor;

const SHUTDOWN_GRACE: Duration = Duration::from_secs(5);

pub async fn serve_with_access(
    app: Arc<App>,
    tcp: TcpListener,
    router: Router,
    tls: Option<TlsAcceptor>,
    access: Option<(TcpListener, Router)>,
) -> io::Result<()> {
    serve_until_with_access(app, tcp, router, tls, access, shutdown_signal()).await
}

async fn serve_until_with_access(
    app: Arc<App>,
    tcp: TcpListener,
    router: Router,
    tls: Option<TlsAcceptor>,
    access: Option<(TcpListener, Router)>,
    shutdown_signal: impl Future<Output = ()> + Send,
) -> io::Result<()> {
    socket::recover_stale(&app.config.socket).await?;
    let unix = UnixListener::bind(&app.config.socket)?;
    let owned_socket = socket::BoundSocketPath::capture(&app.config.socket)?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        if let Err(error) =
            std::fs::set_permissions(&app.config.socket, std::fs::Permissions::from_mode(0o600))
        {
            drop(owned_socket);
            return Err(error);
        }
    }

    let cleanup_app = app.clone();
    let mut cleanup_shutdown = app.shutdown.subscribe();
    let cleanup = tokio::spawn(async move {
        let mut timer = tokio::time::interval(Duration::from_secs(1));
        loop {
            tokio::select! {
                changed = cleanup_shutdown.changed() => {
                    if changed.is_err() || *cleanup_shutdown.borrow() { break; }
                }
                _ = timer.tick() => {
                    cleanup_app.terminals.lock().unwrap().retain(|_, open| {
                        if open.pty.expired()
                            || cleanup_app.registry.authenticate_token_hash(&open.token_hash).is_none()
                        {
                            open.pty.stop();
                            false
                        } else {
                            true
                        }
                    });
                }
            }
        }
    });

    let native_shutdown = app.shutdown.subscribe();
    let access_shutdown = native_shutdown.clone();
    let mut http = Box::pin(async move {
        if let Some((listener, access_router)) = access {
            let native = transport::serve(tcp, router, tls, native_shutdown);
            let external = transport::serve(listener, access_router, None, access_shutdown);
            tokio::try_join!(native, external).map(|_| ())
        } else {
            transport::serve(tcp, router, tls, access_shutdown).await
        }
    });
    let mut ipc = Box::pin(serve_unix(unix, app.clone()));
    enum First {
        Signal,
        Http(io::Result<()>),
        Ipc(io::Result<()>),
    }
    let first = tokio::select! {
        _ = shutdown_signal => First::Signal,
        result = &mut http => First::Http(result),
        result = &mut ipc => First::Ipc(result),
    };

    app.stop_active().await;
    let result = match first {
        First::Signal => {
            let (http, ipc) =
                tokio::time::timeout(SHUTDOWN_GRACE, async { tokio::join!(&mut http, &mut ipc) })
                    .await
                    .map_err(|_| {
                        io::Error::new(io::ErrorKind::TimedOut, "bridge shutdown timed out")
                    })?;
            http?;
            ipc
        }
        First::Http(result) => {
            let ipc = tokio::time::timeout(SHUTDOWN_GRACE, &mut ipc)
                .await
                .map_err(|_| {
                    io::Error::new(io::ErrorKind::TimedOut, "bridge shutdown timed out")
                })?;
            result?;
            ipc
        }
        First::Ipc(result) => {
            let http = tokio::time::timeout(SHUTDOWN_GRACE, &mut http)
                .await
                .map_err(|_| {
                    io::Error::new(io::ErrorKind::TimedOut, "bridge shutdown timed out")
                })?;
            result?;
            http
        }
    };
    cleanup.abort();
    let _ = cleanup.await;
    drop(owned_socket);
    result
}

async fn serve_unix(listener: UnixListener, app: Arc<App>) -> io::Result<()> {
    let mut connections = JoinSet::new();
    let mut shutdown = app.shutdown.subscribe();
    loop {
        tokio::select! {
            changed = shutdown.changed() => {
                if changed.is_err() || *shutdown.borrow() { break; }
            }
            accepted = listener.accept() => {
                let (stream, _) = accepted?;
                connections.spawn(unix_connection(stream, app.clone()));
            }
            _ = connections.join_next(), if !connections.is_empty() => {}
        }
    }
    if tokio::time::timeout(SHUTDOWN_GRACE, async {
        while connections.join_next().await.is_some() {}
    })
    .await
    .is_err()
    {
        connections.abort_all();
        while connections.join_next().await.is_some() {}
    }
    Ok(())
}

async fn unix_connection(stream: tokio::net::UnixStream, app: Arc<App>) -> io::Result<()> {
    let (reader, mut writer) = stream.into_split();
    let mut lines = BufReader::new(reader).lines();
    let mut connection = crate::rpc::Connection::new(None);
    let mut shutdown = app.shutdown.subscribe();
    loop {
        let line = tokio::select! {
            changed = shutdown.changed() => {
                if changed.is_err() || *shutdown.borrow() { break; }
                continue;
            }
            line = lines.next_line() => line?,
        };
        let Some(line) = line else {
            break;
        };
        if line.len() > 1024 * 1024 {
            break;
        }
        let Ok(value) = serde_json::from_str(&line) else {
            break;
        };
        let response = crate::rpc::handle(&app, &mut connection, value).await;
        writer.write_all(response.to_string().as_bytes()).await?;
        writer.write_all(b"\n").await?;
    }
    Ok(())
}

#[cfg(unix)]
async fn shutdown_signal() {
    use tokio::signal::unix::{signal, SignalKind};
    let mut terminate = signal(SignalKind::terminate()).expect("install SIGTERM handler");
    tokio::select! {
        _ = tokio::signal::ctrl_c() => {},
        _ = wait_for_terminate(&mut terminate) => {},
    }
}

#[cfg(unix)]
async fn wait_for_terminate(terminate: &mut tokio::signal::unix::Signal) {
    let _ = terminate.recv().await;
}

#[cfg(not(unix))]
async fn shutdown_signal() {
    let _ = tokio::signal::ctrl_c().await;
}

#[cfg(test)]
#[path = "lifecycle_tests.rs"]
mod tests;
