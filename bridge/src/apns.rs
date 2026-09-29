use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use ring::{
    rand::SystemRandom,
    signature::{EcdsaKeyPair, ECDSA_P256_SHA256_FIXED_SIGNING},
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    fs, io,
    path::PathBuf,
    sync::Mutex,
    time::{SystemTime, UNIX_EPOCH},
};
use tokio::io::AsyncWriteExt;

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Config {
    pub team_id: String,
    pub key_id: String,
    pub private_key: PathBuf,
    pub topics: Vec<String>,
}

pub struct Provider {
    config: Config,
    key: EcdsaKeyPair,
    cached: Mutex<Option<(u64, String)>>,
}

impl Provider {
    pub fn new(config: Config) -> io::Result<Self> {
        if [config.team_id.as_str(), config.key_id.as_str()]
            .iter()
            .any(|s| s.len() != 10 || !s.bytes().all(|b| b.is_ascii_alphanumeric()))
            || config.topics.is_empty()
        {
            return Err(io::Error::other("invalid APNs identity/topics"));
        }
        use std::os::unix::fs::PermissionsExt;
        if fs::metadata(&config.private_key)?.permissions().mode() & 0o077 != 0 {
            return Err(io::Error::other("APNs key must be private"));
        }
        let pem = fs::read(&config.private_key)?;
        let der = rustls_pemfile::private_key(&mut &pem[..])?
            .ok_or_else(|| io::Error::other("missing APNs key"))?;
        let key = EcdsaKeyPair::from_pkcs8(
            &ECDSA_P256_SHA256_FIXED_SIGNING,
            der.secret_der(),
            &SystemRandom::new(),
        )
        .map_err(|_| io::Error::other("invalid APNs signing key"))?;
        let curl = std::process::Command::new("/usr/bin/curl")
            .arg("--version")
            .output()?;
        if !String::from_utf8_lossy(&curl.stdout).contains("HTTP2") {
            return Err(io::Error::other("curl lacks HTTP2"));
        }
        Ok(Self {
            config,
            key,
            cached: Mutex::new(None),
        })
    }

    pub fn permits_topic(&self, topic: &str) -> bool {
        self.config.topics.iter().any(|t| t == topic)
    }

    fn token(&self) -> io::Result<String> {
        let now = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_err(io::Error::other)?
            .as_secs();
        let mut cached = self.cached.lock().unwrap();
        if let Some((issued, token)) = cached.as_ref() {
            if now >= *issued && now - *issued < 3000 {
                return Ok(token.clone());
            }
        }
        let header =
            URL_SAFE_NO_PAD.encode(json!({"alg":"ES256","kid":self.config.key_id}).to_string());
        let claims =
            URL_SAFE_NO_PAD.encode(json!({"iss":self.config.team_id,"iat":now}).to_string());
        let signing = format!("{header}.{claims}");
        let signature = self
            .key
            .sign(&SystemRandom::new(), signing.as_bytes())
            .map_err(|_| io::Error::other("APNs signing failed"))?;
        let token = format!("{signing}.{}", URL_SAFE_NO_PAD.encode(signature.as_ref()));
        *cached = Some((now, token.clone()));
        Ok(token)
    }

    pub async fn send(
        &self,
        token: &str,
        topic: &str,
        sandbox: bool,
        payload: Value,
    ) -> io::Result<u16> {
        if !self.permits_topic(topic)
            || token.is_empty()
            || token.len() > 1024
            || !token.len().is_multiple_of(2)
            || !token.bytes().all(|b| b.is_ascii_hexdigit())
        {
            return Err(io::Error::other("invalid push destination"));
        }
        let host = if sandbox {
            "api.sandbox.push.apple.com"
        } else {
            "api.push.apple.com"
        };
        let body = payload.to_string();
        if body.len() > 4096 {
            return Err(io::Error::other("push payload too large"));
        }
        let quote = |s: &str| {
            format!(
                "\"{}\"",
                s.replace('\\', "\\\\")
                    .replace('"', "\\\"")
                    .replace('\n', "\\n")
                    .replace('\r', "\\r")
            )
        };
        let config=format!("url = {}\nheader = {}\nheader = {}\nheader = \"apns-push-type: alert\"\nheader = \"apns-priority: 10\"\nheader = \"apns-expiration: 0\"\ndata-binary = {}\n",
            quote(&format!("https://{host}/3/device/{token}")),quote(&format!("authorization: bearer {}",self.token()?)),quote(&format!("apns-topic: {topic}")),quote(&body));
        let mut child = tokio::process::Command::new("/usr/bin/curl")
            .args([
                "--config",
                "-",
                "--http2",
                "--silent",
                "--show-error",
                "--max-time",
                "10",
                "--write-out",
                "\n%{http_code}",
            ])
            .stdin(std::process::Stdio::piped())
            .stdout(std::process::Stdio::piped())
            .stderr(std::process::Stdio::piped())
            .kill_on_drop(true)
            .spawn()?;
        child
            .stdin
            .take()
            .unwrap()
            .write_all(config.as_bytes())
            .await?;
        let output = child.wait_with_output().await?;
        if !output.status.success() {
            return Err(io::Error::other("APNs transport failed"));
        }
        String::from_utf8_lossy(&output.stdout)
            .lines()
            .last()
            .and_then(|s| s.parse().ok())
            .ok_or_else(|| io::Error::other("invalid APNs response"))
    }
}

pub fn payload(host: &str, harness: &str, session: &str, kind: &str) -> Value {
    let summary = if kind == "decision_required" {
        "An agent needs your decision."
    } else {
        "An agent turn finished."
    };
    json!({"aps":{"alert":{"title":"HarnessDesk","body":summary},"sound":"default"},"hostId":host,"harnessId":harness,"sessionId":session,"kind":kind})
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn payload_contains_routing_and_static_summary_only() {
        let value = payload("host", "agent", "session", "decision_required");
        assert_eq!(value.as_object().unwrap().len(), 5);
        assert_eq!(value["sessionId"], "session");
        assert!(value.get("transcript").is_none());
        assert!(value.get("toolCall").is_none());
        assert!(value.get("path").is_none());
    }
}
