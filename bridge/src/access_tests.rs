use super::*;
use axum::http::Request;
use axum::{middleware, routing::get, Json, Router};
use serde_json::json;
use tokio::net::TcpListener;
use tower::ServiceExt;

const TOKEN: &str = "eyJhbGciOiJSUzI1NiIsImtpZCI6InRlc3Qta2V5In0.eyJpc3MiOiJodHRwczovL2Zsb3JhbC1tb29uLWM2MDQuY2xvdWRmbGFyZWFjY2Vzcy5jb20iLCJhdWQiOiJ0ZXN0LWF1ZCIsImV4cCI6NDEwMjQ0NDgwMH0.ODTKo5z9yb4YBiZZZ463A2rRA0KuaInpapscWNT98mB0SB_DxEi4Gbb2w9PAEWJDJ9Gj-vVU4QizeApIdGwKAu37EVl_OSxk5g_nd5NwI1HL5_FDRK_eVFEujz1Du3MvE4ikWGQvYj4MvjcT1v4_6kHVnp9vhtC0BBhqOE7z803Up_32_x41vAgoOTW2kR8z8pCcxku6S9S1ou-Tur_wYlhmCrQfiuo1u0wSqWxb8IY_SnsotsR5ib9qwSMIn0zpy5ic9rv42dBDaNLDxRFCz1LvVR-f_7mBstSzzOKjt6YFFtRJKMZUPK4dRVR_UtUclkzYh3cU0dnNywZhik6s_A";
const ROTATED_TOKEN: &str = "eyJhbGciOiJSUzI1NiIsImtpZCI6InJvdGF0ZWQta2V5In0.eyJpc3MiOiJodHRwczovL2Zsb3JhbC1tb29uLWM2MDQuY2xvdWRmbGFyZWFjY2Vzcy5jb20iLCJhdWQiOiJ0ZXN0LWF1ZCIsImV4cCI6NDEwMjQ0NDgwMH0.BYYmqnjlIh_y6KTWtoMvmRraLRBaGe9kPLAWTEpokBtI2NwbiH6rlAYciALW15muRLzRMgnYO9a5EIkGNnFNcx1wrzIsVCwOYcsYgYMygvUIykvjA4zjzLAXU7Tfw6LTf3ZQDb5YTzmf_GgQd6kQwzYQlBMXhLXOKeYbe9a3zZgJfmh4sj7u5jr7gFV9oLPtLrvXqb32OXSyhH825_e1n4X0ltaVtxUw9zlxKNEsx49-auY5gk6VYD3RrEzk5tDIc04znH2L4923fUda-UacKudLf8Wi1C-ZSV3EerEnlkkmvQ021rnVVOsgfG_hLljnMFSzJ9keIT6K-WSLRCcBCA";
const MODULUS: &str = "0voJyHdcpqG3vXd5Nqao-cU0QFuVGcb6KyREgeeyywf77gW3YOsD5zJgmwqGO5Q1laaxVOhmM8P_u5_KCFa2SuDV8xZtSMKO4mNpiLyobvoSzv2heqzSPT4XbSKN1x4c85gFufi7BKP8lmXWOJIjATyt-Yfwg6Is3l2nAM8_a9j5h0IGo0yV_B1xcrTssqxVaFl6lybN0ltHq1O-kK_S12vj5KgWqAZQo0dFiHuAyr43ww2K_Vh1oEGZ1sO32pR1LSHvWzVbBcKcqfxIpQafr25NWQnlGhgkYndNMIIo7yoLbCUIutLDQvEKQVe7kRHxy6MjzMk5AKeHty35fQMGMQ";

fn test_key() -> Jwk {
    Jwk {
        kid: "test-key".into(),
        kty: "RSA".into(),
        alg: Some("RS256".into()),
        key_use: Some("sig".into()),
        n: MODULUS.into(),
        e: "AQAB".into(),
    }
}

#[test]
fn validates_rsa_signature_and_rejects_claim_or_signature_changes() {
    let (header, signing_input, signature, claims) = parse_token(TOKEN).unwrap();
    assert_eq!(header.alg, "RS256");
    assert_eq!(header.kid.as_deref(), Some("test-key"));
    assert!(parse_token("not-a-jwt").is_none());
    assert!(
        parse_token("eyJhbGciOiJSUzI1NiIsImNyaXQiOlsiYiJdLCJiaSI6ZmFsc2V9.e30.signature").is_none()
    );
    assert!(valid_claims(
        &claims,
        "https://floral-moon-c604.cloudflareaccess.com",
        "test-aud"
    ));
    assert!(verify_signature(
        &test_key(),
        signing_input.as_bytes(),
        &signature
    ));

    assert!(!valid_claims(
        &claims,
        "https://wrong.cloudflareaccess.com",
        "test-aud"
    ));
    assert!(!valid_claims(
        &claims,
        "https://floral-moon-c604.cloudflareaccess.com",
        "wrong-aud"
    ));
    let expired =
        json!({"iss":"https://floral-moon-c604.cloudflareaccess.com", "aud":"test-aud", "exp":1});
    let future = json!({"iss":"https://floral-moon-c604.cloudflareaccess.com", "aud":"test-aud", "exp":4102444800u64, "nbf":4102444800u64});
    assert!(!valid_claims(
        &expired,
        "https://floral-moon-c604.cloudflareaccess.com",
        "test-aud"
    ));
    assert!(!valid_claims(
        &future,
        "https://floral-moon-c604.cloudflareaccess.com",
        "test-aud"
    ));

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
                            "test-key"
                        } else {
                            "rotated-key"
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
    let mut verifier =
        AccessVerifier::new("floral-moon-c604.cloudflareaccess.com", "test-aud").unwrap();
    verifier.certs_url = format!("http://{ok_addr}/keys");
    assert!(verifier.verify(TOKEN).await);
    assert!(
        verifier.verify(TOKEN).await,
        "fresh cached keys remain usable"
    );
    assert!(
        verifier.verify(ROTATED_TOKEN).await,
        "unknown kid refreshes JWKS"
    );
    assert_eq!(key_fetches.load(std::sync::atomic::Ordering::SeqCst), 2);
    ok_server.abort();
    assert!(
        verifier.verify(ROTATED_TOKEN).await,
        "rotated key is cached"
    );
    verifier.keys.lock().await.as_mut().unwrap().expires_at =
        Instant::now() - Duration::from_secs(1);
    assert!(
        !verifier.verify(ROTATED_TOKEN).await,
        "expired cache fails closed during outage"
    );

    let mut unavailable =
        AccessVerifier::new("floral-moon-c604.cloudflareaccess.com", "test-aud").unwrap();
    unavailable.certs_url = "http://127.0.0.1:1/keys".into();
    assert!(!unavailable.verify(TOKEN).await);
}

#[tokio::test]
async fn access_middleware_requires_assertion_and_exact_preview_origin() {
    let verifier =
        AccessVerifier::new("floral-moon-c604.cloudflareaccess.com", "test-aud").unwrap();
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
