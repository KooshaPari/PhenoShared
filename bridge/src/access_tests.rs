use super::*;
use axum::http::Request;
use axum::{middleware, routing::get, Json, Router};
use rsa::pkcs1v15::SigningKey;
use rsa::sha2::Sha256;
use rsa::signature::{SignatureEncoding, Signer};
use rsa::traits::PublicKeyParts;
use rsa::RsaPrivateKey;
use serde_json::json;
use std::sync::OnceLock;
use tokio::net::TcpListener;
use tower::ServiceExt;

const TEST_TEAM_DOMAIN: &str = "unit-test.cloudflareaccess.com";
const TEST_ISSUER: &str = "https://unit-test.cloudflareaccess.com";
const TEST_AUDIENCE: &str = "harnessdesk-test-audience";
const TEST_KID: &str = "unit-test-key";
const ROTATED_KID: &str = "unit-test-key-rotated";
const TEST_EXPIRY: u64 = 4_102_444_800;

struct TestSigningKey {
    private_key: RsaPrivateKey,
    modulus: Vec<u8>,
}

fn test_signing_key() -> &'static TestSigningKey {
    static KEY: OnceLock<TestSigningKey> = OnceLock::new();
    KEY.get_or_init(|| {
        let private_key = RsaPrivateKey::new(&mut rand::thread_rng(), 2048)
            .expect("in-process RSA test fixture key generation failed");
        TestSigningKey {
            modulus: private_key.n().to_bytes_be(),
            private_key,
        }
    })
}

fn test_key() -> Jwk {
    Jwk {
        kid: TEST_KID.into(),
        kty: "RSA".into(),
        alg: Some("RS256".into()),
        key_use: Some("sig".into()),
        n: URL_SAFE_NO_PAD.encode(&test_signing_key().modulus),
        e: "AQAB".into(),
    }
}

fn test_token(kid: &str) -> String {
    let header =
        URL_SAFE_NO_PAD.encode(serde_json::to_vec(&json!({"alg": "RS256", "kid": kid})).unwrap());
    let claims = URL_SAFE_NO_PAD.encode(
        serde_json::to_vec(&json!({
            "iss": TEST_ISSUER,
            "aud": TEST_AUDIENCE,
            "exp": TEST_EXPIRY,
        }))
        .unwrap(),
    );
    let signing_input = format!("{}.{}", header, claims);
    let signing_key = SigningKey::<Sha256>::new(test_signing_key().private_key.clone());
    let signature = signing_key.sign(signing_input.as_bytes());
    format!(
        "{}.{}",
        signing_input,
        URL_SAFE_NO_PAD.encode(signature.to_bytes())
    )
}
#[test]
fn validates_rsa_signature_and_rejects_claim_or_signature_changes() {
    let token = test_token(TEST_KID);
    let (header, signing_input, signature, claims) = parse_token(&token).unwrap();
    assert_eq!(header.alg, "RS256");
    assert_eq!(header.kid.as_deref(), Some(TEST_KID));
    assert!(parse_token("invalid").is_none());
    assert!(valid_claims(&claims, TEST_ISSUER, TEST_AUDIENCE));
    assert!(verify_signature(
        &test_key(),
        signing_input.as_bytes(),
        &signature
    ));

    assert!(!valid_claims(
        &claims,
        "https://wrong.cloudflareaccess.com",
        TEST_AUDIENCE
    ));
    assert!(!valid_claims(&claims, TEST_ISSUER, "wrong-aud"));
    let expired = json!({"iss":TEST_ISSUER, "aud":TEST_AUDIENCE, "exp":1});
    let future =
        json!({"iss":TEST_ISSUER, "aud":TEST_AUDIENCE, "exp":4102444800u64, "nbf":4102444800u64});
    assert!(!valid_claims(&expired, TEST_ISSUER, TEST_AUDIENCE));
    assert!(!valid_claims(&future, TEST_ISSUER, TEST_AUDIENCE));

    let mut changed = signature;
    changed[0] ^= 1;
    assert!(!verify_signature(
        &test_key(),
        signing_input.as_bytes(),
        &changed
    ));
}

#[tokio::test]
async fn access_verifier_fetches_jwks_and_denies_jwks_outage() {
    let token = test_token(TEST_KID);
    let rotated_token = test_token(ROTATED_KID);
    let ok_listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
    let ok_addr = ok_listener.local_addr().unwrap();
    let key_fetches = Arc::new(std::sync::atomic::AtomicUsize::new(0));
    let fetches = key_fetches.clone();
    let ok_server = tokio::spawn(async move {
        axum::serve(
            ok_listener,
            Router::new().route(
                "/keys",
                get(move || {
                    let fetches = fetches.clone();
                    async move {
                        let key = test_key();
                        let kid = if fetches.fetch_add(1, std::sync::atomic::Ordering::SeqCst) == 0
                        {
                            TEST_KID
                        } else {
                            ROTATED_KID
                        };
                        Json(json!({"keys":[{
                            "kid":kid, "kty":key.kty, "alg":key.alg, "use":key.key_use,
                            "n":key.n, "e":key.e
                        }]}))
                    }
                }),
            ),
        )
        .await
        .unwrap();
    });
    let mut verifier = AccessVerifier::new(TEST_TEAM_DOMAIN, TEST_AUDIENCE).unwrap();
    verifier.certs_url = format!("http://{ok_addr}/keys");
    assert!(verifier.verify(&token).await);
    assert!(
        verifier.verify(&token).await,
        "fresh cached keys remain usable"
    );
    assert!(
        verifier.verify(&rotated_token).await,
        "unknown kid refreshes JWKS"
    );
    assert_eq!(key_fetches.load(std::sync::atomic::Ordering::SeqCst), 2);
    ok_server.abort();
    assert!(
        verifier.verify(&rotated_token).await,
        "rotated key is cached"
    );
    verifier.keys.lock().await.as_mut().unwrap().expires_at =
        Instant::now() - Duration::from_secs(1);
    assert!(
        !verifier.verify(&rotated_token).await,
        "expired cache fails closed during outage"
    );

    let mut unavailable = AccessVerifier::new(TEST_TEAM_DOMAIN, TEST_AUDIENCE).unwrap();
    unavailable.certs_url = "http://127.0.0.1:1/keys".into();
    assert!(!unavailable.verify(&token).await);
}

#[tokio::test]
async fn access_middleware_requires_assertion_and_exact_preview_origin() {
    let verifier = AccessVerifier::new(TEST_TEAM_DOMAIN, TEST_AUDIENCE).unwrap();
    let app = Router::new()
        .route("/", get(|| async { StatusCode::OK }))
        .layer(middleware::from_fn_with_state(verifier, require_access));

    for request in [
        Request::builder()
            .uri("/")
            .header("origin", PREVIEW_ORIGIN)
            .body(Body::empty())
            .unwrap(),
        Request::builder()
            .uri("/")
            .header("origin", "https://attacker.example")
            .header(ACCESS_ASSERTION, "not-a-jwt")
            .body(Body::empty())
            .unwrap(),
        Request::builder()
            .uri("/")
            .header(ACCESS_ASSERTION, "not-a-jwt")
            .body(Body::empty())
            .unwrap(),
    ] {
        assert_eq!(
            app.clone().oneshot(request).await.unwrap().status(),
            StatusCode::FORBIDDEN
        );
    }
}

#[test]
fn rejects_noncanonical_team_domains_and_empty_audiences() {
    assert!(valid_team_domain("floral-moon-c604.cloudflareaccess.com"));
    assert!(!valid_team_domain(
        "https://floral-moon-c604.cloudflareaccess.com/path"
    ));
    assert!(!valid_team_domain(
        "floral-moon-c604.cloudflareaccess.com:443"
    ));
    assert!(AccessVerifier::new("floral-moon-c604.cloudflareaccess.com", " ").is_err());
}
