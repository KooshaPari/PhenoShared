use super::*;
use axum::routing::get;
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::TcpStream,
};
use tokio_rustls::{
    rustls::{pki_types::ServerName, ClientConfig, RootCertStore},
    TlsConnector,
};

#[tokio::test]
async fn trusted_tls_connects_and_untrusted_certificate_fails() {
    let dir = tempfile::tempdir().unwrap();
    let cert = dir.path().join("cert.pem");
    let key = dir.path().join("key.pem");
    let config = dir.path().join("openssl.cnf");
    fs::write(&config,"[req]\ndistinguished_name=dn\nx509_extensions=ext\nprompt=no\n[dn]\nCN=localhost\n[ext]\nsubjectAltName=DNS:localhost\nbasicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n").unwrap();
    let status = std::process::Command::new("/usr/bin/openssl")
        .args([
            "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-keyout",
        ])
        .arg(&key)
        .arg("-out")
        .arg(&cert)
        .arg("-config")
        .arg(config)
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .status()
        .unwrap();
    assert!(status.success());
    use std::os::unix::fs::PermissionsExt;
    fs::set_permissions(&key, fs::Permissions::from_mode(0o600)).unwrap();
    let acceptor = tls_acceptor(&Tls {
        certificate: cert.clone(),
        private_key: key,
    })
    .unwrap();
    let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let address = listener.local_addr().unwrap();
    let (shutdown, receiver) = tokio::sync::watch::channel(false);
    let server = tokio::spawn(serve(
        listener,
        Router::new().route("/health", get(|| async { "healthy" })),
        Some(acceptor),
        receiver,
    ));
    let provider = Arc::new(tokio_rustls::rustls::crypto::ring::default_provider());
    let untrusted = ClientConfig::builder_with_provider(provider.clone())
        .with_safe_default_protocol_versions()
        .unwrap()
        .with_root_certificates(RootCertStore::empty())
        .with_no_client_auth();
    let connection = TlsConnector::from(Arc::new(untrusted))
        .connect(
            ServerName::try_from("localhost").unwrap(),
            TcpStream::connect(address).await.unwrap(),
        )
        .await;
    assert!(connection.is_err());
    let mut roots = RootCertStore::empty();
    for certificate in rustls_pemfile::certs(&mut &fs::read(cert).unwrap()[..]) {
        roots.add(certificate.unwrap()).unwrap();
    }
    let trusted = ClientConfig::builder_with_provider(provider)
        .with_safe_default_protocol_versions()
        .unwrap()
        .with_root_certificates(roots)
        .with_no_client_auth();
    let mut connection = TlsConnector::from(Arc::new(trusted))
        .connect(
            ServerName::try_from("localhost").unwrap(),
            TcpStream::connect(address).await.unwrap(),
        )
        .await
        .unwrap();
    connection
        .write_all(b"GET /health HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n")
        .await
        .unwrap();
    let mut output = vec![0; 4096];
    let count = tokio::time::timeout(Duration::from_secs(10), connection.read(&mut output))
        .await
        .unwrap()
        .unwrap();
    assert!(String::from_utf8_lossy(&output[..count]).starts_with("HTTP/1.1 200"));
    drop(connection);
    shutdown.send_replace(true);
    tokio::time::timeout(Duration::from_secs(5), server)
        .await
        .unwrap()
        .unwrap()
        .unwrap();
}
