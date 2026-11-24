//! Client for the loopback console the Go binary already serves.
//!
//! The desktop app is a consumer, never a second authentication surface: it reads the token the
//! console owns and sends it as `Authorization: Bearer`. Nothing here can weaken the server's
//! posture, because the app has no listener and no credential authority of its own.

use std::fmt;
use std::time::Duration;

use serde::Deserialize;

/// A console endpoint that has been proven loopback-only.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Endpoint(String);

impl Endpoint {
    /// Accepts only plain-HTTP loopback URLs. A desktop app that will send a bearer token must
    /// never be pointed at a remote host by a flag, an env var or a config file.
    pub fn parse(base: &str) -> Result<Self, ClientError> {
        let trimmed = base.trim().trim_end_matches('/');
        let rest = match trimmed.strip_prefix("http://") {
            Some(rest) => rest,
            None => {
                return Err(ClientError::Endpoint(
                    "console URL must start with http:// (the console is loopback-only plain HTTP)"
                        .into(),
                ))
            }
        };
        let authority = rest.split('/').next().unwrap_or("");
        if authority.is_empty() {
            return Err(ClientError::Endpoint("console URL has no host".into()));
        }
        let host = if let Some(stripped) = authority.strip_prefix('[') {
            // bracketed IPv6 literal
            stripped
                .split(']')
                .next()
                .ok_or_else(|| ClientError::Endpoint("unterminated IPv6 literal".into()))?
        } else {
            authority.split(':').next().unwrap_or("")
        };
        if !is_loopback(host) {
            return Err(ClientError::Endpoint(format!(
                "{host} is not a loopback host; refusing to send the console token off-machine"
            )));
        }
        Ok(Self(trimmed.to_string()))
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }

    fn url(&self, path: &str) -> String {
        format!("{}{}", self.0, path)
    }
}

fn is_loopback(host: &str) -> bool {
    matches!(
        host.to_ascii_lowercase().as_str(),
        "127.0.0.1" | "localhost" | "::1"
    )
}

#[derive(Debug)]
pub enum ClientError {
    Endpoint(String),
    Token(String),
    Transport(String),
    Status(u16),
    Decode(String),
}

impl fmt::Display for ClientError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            ClientError::Endpoint(m) => write!(f, "endpoint: {m}"),
            ClientError::Token(m) => write!(f, "token: {m}"),
            ClientError::Transport(m) => write!(f, "transport: {m}"),
            ClientError::Status(code) => write!(f, "console answered {code}"),
            ClientError::Decode(m) => write!(f, "decode: {m}"),
        }
    }
}

impl std::error::Error for ClientError {}

/// Reads the console token exactly the way the Go tray does: an explicit env override first, then
/// the 0600 file the console created. The token is never logged or embedded in a URL.
pub fn token_from_env_or_file() -> Result<String, ClientError> {
    if let Ok(token) = std::env::var("OCGO_CONSOLE_TOKEN") {
        let token = token.trim().to_string();
        if !token.is_empty() {
            return Ok(token);
        }
    }
    let path = std::env::var("OCGO_CONSOLE_TOKEN_FILE")
        .unwrap_or_else(|_| default_token_path().to_string_lossy().to_string());
    let token = std::fs::read_to_string(&path)
        .map_err(|e| ClientError::Token(format!("read {path}: {e}")))?
        .trim()
        .to_string();
    if token.is_empty() {
        return Err(ClientError::Token(format!("{path} is empty")));
    }
    Ok(token)
}

fn default_token_path() -> std::path::PathBuf {
    let home = std::env::var("HOME")
        .or_else(|_| std::env::var("USERPROFILE"))
        .unwrap_or_else(|_| ".".to_string());
    std::path::Path::new(&home).join(".ocgo").join("console.token")
}

pub struct Client {
    endpoint: Endpoint,
    token: String,
    timeout: Duration,
}

impl Client {
    pub fn new(endpoint: Endpoint, token: String) -> Self {
        Self {
            endpoint,
            token,
            timeout: Duration::from_secs(30),
        }
    }

    pub fn endpoint(&self) -> &Endpoint {
        &self.endpoint
    }

    fn get<T: for<'de> Deserialize<'de>>(&self, path: &str) -> Result<T, ClientError> {
        let agent = ureq::AgentBuilder::new().timeout(self.timeout).build();
        let response = agent
            .get(&self.endpoint.url(path))
            .set("Authorization", &format!("Bearer {}", self.token))
            .set("Accept", "application/json")
            .call()
            .map_err(|err| match err {
                ureq::Error::Status(code, _) => ClientError::Status(code),
                ureq::Error::Transport(t) => ClientError::Transport(t.to_string()),
            })?;
        response
            .into_json::<T>()
            .map_err(|e| ClientError::Decode(e.to_string()))
    }

    pub fn status(&self) -> Result<Status, ClientError> {
        self.get("/api/status")
    }

    pub fn keys(&self) -> Result<Keys, ClientError> {
        self.get("/api/keys")
    }
}

#[derive(Debug, Clone, Deserialize, Default)]
pub struct Status {
    #[serde(default)]
    pub ok: bool,
    #[serde(default)]
    pub version: String,
    #[serde(default, rename = "generatedAt")]
    pub generated_at: String,
    #[serde(default, rename = "envFile")]
    pub env_file: String,
    #[serde(default)]
    pub keys: Counts,
    #[serde(default)]
    pub families: std::collections::BTreeMap<String, Counts>,
    #[serde(default, rename = "familiesWithoutReadyKey")]
    pub families_without_ready_key: Vec<String>,
    #[serde(default)]
    pub pool: Pool,
}

#[derive(Debug, Clone, Copy, Deserialize, Default)]
pub struct Counts {
    #[serde(default)]
    pub ready: i32,
    #[serde(default)]
    pub cooling: i32,
    #[serde(default)]
    pub total: i32,
}

#[derive(Debug, Clone, Copy, Deserialize, Default)]
pub struct Pool {
    #[serde(default)]
    pub hosted: bool,
}

#[derive(Debug, Clone, Deserialize, Default)]
pub struct Keys {
    #[serde(default)]
    pub keys: Vec<Key>,
}

#[derive(Debug, Clone, Deserialize, Default)]
pub struct Key {
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub provider: String,
    #[serde(default)]
    pub status: String,
    #[serde(default)]
    pub models: Vec<String>,
    #[serde(default)]
    pub error: String,
    #[serde(default)]
    pub windows: Vec<Window>,
}

#[derive(Debug, Clone, Deserialize, Default)]
pub struct Window {
    #[serde(default)]
    pub kind: String,
    #[serde(default, rename = "usedPercent")]
    pub used_percent: f32,
    #[serde(default, rename = "resetsAt")]
    pub resets_at: Option<String>,
    #[serde(default, rename = "remainingSeconds")]
    pub remaining_seconds: f32,
    #[serde(default, rename = "projectedPercent")]
    pub projected_percent: f32,
    #[serde(default, rename = "hoursToZero")]
    pub hours_to_zero: Option<f32>,
}

impl Keys {
    /// Flattens the three windows into the row shape the UI binds to. Missing windows read 0,
    /// which is honest: the console simply did not report that window for this key.
    pub fn rows(&self) -> Vec<KeyRowData> {
        self.keys
            .iter()
            .map(|key| {
                let window = |kind: &str| key.windows.iter().find(|w| w.kind == kind);
                KeyRowData {
                    name: key.name.clone(),
                    provider: key.provider.clone(),
                    status: if key.status.is_empty() {
                        if key.error.is_empty() { "unknown".into() } else { "error".into() }
                    } else {
                        key.status.clone()
                    },
                    five_hour: window("5h").map(|w| w.used_percent).unwrap_or(0.0),
                    weekly: window("Weekly").map(|w| w.used_percent).unwrap_or(0.0),
                    monthly: window("Monthly").map(|w| w.used_percent).unwrap_or(0.0),
                    error: key.error.clone(),
                    detail: detail_line(window("5h"), key.models.first().map(String::as_str)),
                }
            })
            .collect()
    }
}

/// The plain-data row the Slint component consumes. Keeping it a plain struct means the binding
/// code is testable without a window server.
#[derive(Debug, Clone, PartialEq)]
pub struct KeyRowData {
    pub name: String,
    pub provider: String,
    pub status: String,
    pub five_hour: f32,
    pub weekly: f32,
    pub monthly: f32,
    pub error: String,
    pub detail: String,
}

/// detail_line summarises the liveliest window: projection, and when it resets.
pub fn detail_line(five_hour: Option<&Window>, model: Option<&str>) -> String {
    let mut parts = Vec::new();
    if let Some(model) = model {
        parts.push(model.to_string());
    }
    if let Some(window) = five_hour {
        parts.push(format!("proj {:.0}%", window.projected_percent));
        if let Some(hours) = window.hours_to_zero {
            parts.push(format!("zero in {hours:.1}h"));
        } else if window.remaining_seconds > 0.0 {
            parts.push(format!("resets in {}", humanise_seconds(window.remaining_seconds)));
        } else if let Some(resets_at) = window.resets_at.as_deref() {
            parts.push(format!("resets at {resets_at}"));
        }
    }
    parts.join(" · ")
}

pub fn humanise_seconds(seconds: f32) -> String {
    let total = seconds.max(0.0) as i64;
    let hours = total / 3600;
    let minutes = (total % 3600) / 60;
    if hours > 0 {
        format!("{hours}h{minutes:02}m")
    } else {
        format!("{minutes}m")
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};
    use std::net::TcpListener;

    /// A one-shot stub that answers whatever body the test hands it, so the client is exercised
    /// over real HTTP rather than a mocked transport.
    fn stub(body: &'static str, status_line: &'static str) -> (Endpoint, std::thread::JoinHandle<String>) {
        let listener = TcpListener::bind("127.0.0.1:0").expect("bind stub");
        let port = listener.local_addr().expect("addr").port();
        let handle = std::thread::spawn(move || {
            let (mut stream, _) = listener.accept().expect("accept");
            let mut buffer = [0u8; 2048];
            let read = stream.read(&mut buffer).unwrap_or(0);
            let request = String::from_utf8_lossy(&buffer[..read]).to_string();
            let response = format!(
                "HTTP/1.1 {status_line}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                body.len()
            );
            let _ = stream.write_all(response.as_bytes());
            let _ = stream.flush();
            request
        });
        (
            Endpoint::parse(&format!("http://127.0.0.1:{port}")).expect("loopback endpoint"),
            handle,
        )
    }

    #[test]
    fn endpoint_refuses_non_loopback() {
        for bad in [
            "https://127.0.0.1:8792",
            "http://example.com:8792",
            "http://10.0.0.5:8792",
            "http://192.168.1.20:8792",
            "http://0.0.0.0:8792",
            "",
        ] {
            assert!(
                Endpoint::parse(bad).is_err(),
                "{bad} should have been refused"
            );
        }
        for good in [
            "http://127.0.0.1:8792",
            "http://localhost:8792/",
            "http://[::1]:8792",
        ] {
            assert!(Endpoint::parse(good).is_ok(), "{good} should have been accepted");
        }
    }

    #[test]
    fn status_is_fetched_with_the_bearer_token() {
        let body = r#"{
            "ok": true, "version": "0.1.0", "generatedAt": "2026-11-24T00:00:00Z",
            "envFile": "/home/x/Ocgo.env",
            "keys": {"total": 3, "ready": 2, "cooling": 1},
            "families": {"ocgo": {"ready": 2, "cooling": 1}},
            "familiesWithoutReadyKey": [],
            "pool": {"hosted": false}
        }"#;
        let (endpoint, handle) = stub(body, "200 OK");
        let client = Client::new(endpoint, "0123456789abcdef".into());
        let status = client.status().expect("status");
        assert!(status.ok);
        assert_eq!(status.keys.total, 3);
        assert_eq!(status.families["ocgo"].ready, 2);
        assert!(!status.pool.hosted);
        let request = handle.join().expect("stub thread");
        assert!(request.contains("GET /api/status"), "request line: {request}");
        assert!(
            request.to_ascii_lowercase()
                .contains("authorization: bearer 0123456789abcdef"),
            "request headers: {request}"
        );
    }

    #[test]
    fn unauthorised_is_reported_as_a_status_not_a_panic() {
        let (endpoint, handle) = stub("{}", "401 Unauthorized");
        let client = Client::new(endpoint, "short".into());
        match client.keys() {
            Err(ClientError::Status(code)) => assert_eq!(code, 401),
            other => panic!("expected a 401 status, got {other:?}"),
        }
        handle.join().expect("stub thread");
    }

    #[test]
    fn rows_flatten_the_three_windows_and_tolerate_gaps() {
        let json = r#"{"keys":[
            {"name":"OC_1_API_KEY","provider":"ocgo","status":"ready","models":["deepseek-v4.1-flash"],
             "windows":[
                {"kind":"5h","usedPercent":42.5,"remainingSeconds":7200,"projectedPercent":91.0},
                {"kind":"Weekly","usedPercent":88.0,"remainingSeconds":144000,"projectedPercent":150.0}
             ]},
            {"name":"MINIMAX_1_API_KEY","provider":"minimax","error":"unauthorised"}
        ]}"#;
        let keys: Keys = serde_json::from_str(json).expect("parse keys");
        let rows = keys.rows();
        assert_eq!(rows.len(), 2);
        assert_eq!(rows[0].five_hour, 42.5);
        assert_eq!(rows[0].weekly, 88.0);
        assert_eq!(rows[0].monthly, 0.0, "an absent window reads 0");
        assert!(rows[0].detail.contains("deepseek-v4.1-flash"));
        assert!(rows[0].detail.contains("proj 91%"));
        assert_eq!(rows[1].status, "error");
        assert_eq!(rows[1].error, "unauthorised");
    }

    /// The fixtures below are real `/api/status` and `/api/keys` bodies captured from a running
    /// console, with key names replaced. They pin the wire contract the POC depends on, so a
    /// change to the Go side breaks a test here rather than blanking the window at runtime.
    const STATUS_FIXTURE: &str = include_str!("../testdata/status.json");
    const KEYS_FIXTURE: &str = include_str!("../testdata/keys.json");

    #[test]
    fn parses_a_captured_status_body() {
        let status: Status = serde_json::from_str(STATUS_FIXTURE).expect("decode status");
        assert!(status.ok);
        assert_eq!(status.version, "0.1.0");
        assert_eq!(status.keys.total, 7);
        assert_eq!(status.keys.ready, 7);
        assert_eq!(status.families.get("ocgo").map(|c| c.ready), Some(6));
        assert!(!status.pool.hosted);
    }

    #[test]
    fn parses_a_captured_keys_body_into_rows() {
        let keys: Keys = serde_json::from_str(KEYS_FIXTURE).expect("decode keys");
        let rows = keys.rows();
        assert_eq!(rows.len(), 4);

        assert_eq!(rows[0].name, "PROVIDER_ONE_API_KEY");
        assert_eq!(rows[0].five_hour, 0.0);
        assert_eq!(rows[0].weekly, 100.0);
        assert_eq!(rows[0].monthly, 0.0, "a window the console never sent reads 0");

        assert_eq!(rows[1].five_hour, 46.0);
        assert_eq!(rows[1].weekly, 35.0);
        assert_eq!(rows[1].monthly, 67.0);
        assert_eq!(rows[1].detail, "proj 68% · zero in 4.0h");

        assert_eq!(rows[2].monthly, 100.0);
        assert_eq!(rows[2].five_hour, 0.0);

        assert_eq!(rows[3].status, "cooling");
        assert!(rows[3].error.contains("429"));
        assert!(rows[3].detail.is_empty(), "no windows means no detail line");
    }

    #[test]
    fn detail_falls_back_to_the_reported_reset_time() {
        let window = Window {
            kind: "5h".into(),
            used_percent: 10.0,
            resets_at: Some("2026-11-24T05:00:00Z".into()),
            remaining_seconds: 0.0,
            projected_percent: 20.0,
            hours_to_zero: None,
        };
        assert_eq!(
            detail_line(Some(&window), None),
            "proj 20% · resets at 2026-11-24T05:00:00Z"
        );
    }

    #[test]
    fn humanise_seconds_reads_naturally() {
        assert_eq!(humanise_seconds(0.0), "0m");
        assert_eq!(humanise_seconds(59.0), "0m");
        assert_eq!(humanise_seconds(600.0), "10m");
        assert_eq!(humanise_seconds(7200.0), "2h00m");
        assert_eq!(humanise_seconds(93_600.0), "26h00m");
    }

    #[test]
    fn token_file_is_read_and_trimmed() {
        let dir = std::env::temp_dir().join(format!("ocgo-poc-{}", std::process::id()));
        std::fs::create_dir_all(&dir).expect("temp dir");
        let path = dir.join("console.token");
        std::fs::write(&path, "  abcdef0123456789\n").expect("write token");
        std::env::remove_var("OCGO_CONSOLE_TOKEN");
        std::env::set_var("OCGO_CONSOLE_TOKEN_FILE", path.to_string_lossy().to_string());
        assert_eq!(token_from_env_or_file().expect("token"), "abcdef0123456789");
        std::env::remove_var("OCGO_CONSOLE_TOKEN_FILE");
        std::fs::remove_dir_all(&dir).ok();
    }
}
