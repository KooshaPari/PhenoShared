use axum::{
    body::Body,
    extract::State,
    http::{header::HeaderName, Request, StatusCode},
    middleware::Next,
    response::{IntoResponse, Response},
};
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine};
use ring::signature::{self, RsaPublicKeyComponents};
use serde::Deserialize;
use std::{
    sync::Arc,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use tokio::sync::Mutex;

const ACCESS_ASSERTION: HeaderName = HeaderName::from_static("cf-access-jwt-assertion");
const PREVIEW_ORIGIN: &str = "https://preview.harnessdesk.pheno.studio";
const JWKS_TTL: Duration = Duration::from_secs(300);
const MAX_JWKS_BYTES: usize = 64 * 1024;

#[derive(Clone)]
pub struct AccessVerifier {
    issuer: String,
    audience: String,
    certs_url: String,
    client: reqwest::Client,
    keys: Arc<Mutex<Option<CachedKeys>>>,
}

struct CachedKeys {
    expires_at: Instant,
    keys: Vec<Jwk>,
}

#[derive(Clone, Deserialize)]
struct Jwk {
    kid: String,
    kty: String,
    #[serde(default)]
    alg: Option<String>,
    #[serde(default, rename = "use")]
    key_use: Option<String>,
    n: String,
    e: String,
}

#[derive(Deserialize)]
struct JwkSet {
    keys: Vec<Jwk>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct JwtHeader {
    alg: String,
    kid: Option<String>,
    #[serde(default)]
    typ: Option<String>,
}

impl AccessVerifier {
    pub fn new(team_domain: &str, audience: &str) -> Result<Self, &'static str> {
        if !valid_team_domain(team_domain)
            || audience.trim().is_empty()
            || audience.trim() != audience
        {
            return Err("invalid Cloudflare Access team domain or audience");
        }
        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(5))
            .connect_timeout(Duration::from_secs(3))
            .redirect(reqwest::redirect::Policy::none())
            .build()
            .map_err(|_| "could not initialize Cloudflare Access key client")?;
        Ok(Self {
            issuer: format!("https://{team_domain}"),
            audience: audience.to_owned(),
            certs_url: format!("https://{team_domain}/cdn-cgi/access/certs"),
            client,
            keys: Arc::new(Mutex::new(None)),
        })
    }

    async fn verify(&self, token: &str) -> bool {
        let Some((header, signing_input, signature, claims)) = parse_token(token) else {
            return false;
        };
        if header.alg != "RS256" || header.typ.as_deref().is_some_and(|typ| typ != "JWT") {
            return false;
        }
        let Some(kid) = header.kid else {
            return false;
        };
        if !valid_claims(&claims, &self.issuer, &self.audience) {
            return false;
        }
        let Some(jwk) = self.key_for_kid(&kid).await else {
            return false;
        };
        verify_signature(&jwk, signing_input.as_bytes(), &signature)
    }

    async fn key_for_kid(&self, kid: &str) -> Option<Jwk> {
        let mut cached = self.keys.lock().await;
        if cached
            .as_ref()
            .is_none_or(|value| value.expires_at <= Instant::now())
        {
            *cached = self.fetch_keys().await;
        }
        if let Some(key) = cached
            .as_ref()
            .and_then(|value| value.keys.iter().find(|key| key.kid == kid))
        {
            return Some(key.clone());
        }

        // An unknown kid may be a rotated Access signing key. Refresh once before denying it.
        *cached = self.fetch_keys().await;
        cached
            .as_ref()
            .and_then(|value| value.keys.iter().find(|key| key.kid == kid))
            .cloned()
    }

    async fn fetch_keys(&self) -> Option<CachedKeys> {
        let mut response = self.client.get(&self.certs_url).send().await.ok()?;
        if !response.status().is_success() {
            return None;
        }
        if response
            .content_length()
            .is_some_and(|length| length > MAX_JWKS_BYTES as u64)
        {
            return None;
        }
        let mut bytes = Vec::new();
        while let Some(chunk) = response.chunk().await.ok()? {
            if bytes.len() + chunk.len() > MAX_JWKS_BYTES {
                return None;
            }
            bytes.extend_from_slice(&chunk);
        }
        if bytes.is_empty() {
            return None;
        }
        let set: JwkSet = serde_json::from_slice(&bytes).ok()?;
        let keys: Vec<_> = set
            .keys
            .into_iter()
            .filter(|key| {
                !key.kid.is_empty()
                    && key.kty == "RSA"
                    && key.alg.as_deref().is_none_or(|alg| alg == "RS256")
                    && key.key_use.as_deref().is_none_or(|usage| usage == "sig")
                    && decode_component(&key.n).is_some_and(|n| n.len() >= 256)
                    && decode_component(&key.e).is_some_and(|e| !e.is_empty())
            })
            .collect();
        if keys.is_empty() {
            return None;
        }
        Some(CachedKeys {
            expires_at: Instant::now() + JWKS_TTL,
            keys,
        })
    }
}

pub async fn require_access(
    State(verifier): State<AccessVerifier>,
    request: Request<Body>,
    next: Next,
) -> Response {
    let headers = request.headers();
    let assertions = headers.get_all(&ACCESS_ASSERTION);
    if assertions.iter().count() != 1
        || !headers
            .get("origin")
            .and_then(|value| value.to_str().ok())
            .is_some_and(|origin| origin == PREVIEW_ORIGIN)
    {
        return StatusCode::FORBIDDEN.into_response();
    }
    let Some(token) = assertions
        .iter()
        .next()
        .and_then(|value| value.to_str().ok())
    else {
        return StatusCode::FORBIDDEN.into_response();
    };
    if !verifier.verify(token).await {
        return StatusCode::FORBIDDEN.into_response();
    }
    next.run(request).await
}

fn parse_token(token: &str) -> Option<(JwtHeader, String, Vec<u8>, serde_json::Value)> {
    if token.len() > 16 * 1024 {
        return None;
    }
    let mut parts = token.split('.');
    let encoded_header = parts.next()?;
    let encoded_claims = parts.next()?;
    let encoded_signature = parts.next()?;
    if parts.next().is_some() || encoded_header.is_empty() || encoded_claims.is_empty() {
        return None;
    }
    let header: JwtHeader =
        serde_json::from_slice(&URL_SAFE_NO_PAD.decode(encoded_header).ok()?).ok()?;
    let claims = serde_json::from_slice(&URL_SAFE_NO_PAD.decode(encoded_claims).ok()?).ok()?;
    let signature = URL_SAFE_NO_PAD.decode(encoded_signature).ok()?;
    Some((
        header,
        format!("{encoded_header}.{encoded_claims}"),
        signature,
        claims,
    ))
}

fn valid_claims(claims: &serde_json::Value, issuer: &str, audience: &str) -> bool {
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or(u64::MAX);
    let Some(object) = claims.as_object() else {
        return false;
    };
    if object.get("iss").and_then(|value| value.as_str()) != Some(issuer) {
        return false;
    }
    let aud_matches = match object.get("aud") {
        Some(serde_json::Value::String(value)) => value == audience,
        Some(serde_json::Value::Array(values)) => {
            values.iter().any(|value| value.as_str() == Some(audience))
        }
        _ => false,
    };
    let Some(exp) = object.get("exp").and_then(|value| value.as_u64()) else {
        return false;
    };
    let nbf_valid = match object.get("nbf") {
        Some(value) => value.as_u64().is_some_and(|nbf| nbf <= now),
        None => true,
    };
    aud_matches && exp > now && nbf_valid
}

fn verify_signature(jwk: &Jwk, message: &[u8], signature_bytes: &[u8]) -> bool {
    let Some(n) = decode_component(&jwk.n) else {
        return false;
    };
    let Some(e) = decode_component(&jwk.e) else {
        return false;
    };
    RsaPublicKeyComponents { n: &n, e: &e }
        .verify(
            &signature::RSA_PKCS1_2048_8192_SHA256,
            message,
            signature_bytes,
        )
        .is_ok()
}

fn decode_component(value: &str) -> Option<Vec<u8>> {
    URL_SAFE_NO_PAD.decode(value).ok()
}

fn valid_team_domain(domain: &str) -> bool {
    !domain.is_empty()
        && domain.len() <= 253
        && domain.split('.').all(|label| {
            !label.is_empty()
                && label.len() <= 63
                && label
                    .bytes()
                    .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-')
                && label.as_bytes()[0].is_ascii_alphanumeric()
                && label.as_bytes()[label.len() - 1].is_ascii_alphanumeric()
        })
}

#[cfg(test)]
#[path = "access_tests.rs"]
mod tests;
