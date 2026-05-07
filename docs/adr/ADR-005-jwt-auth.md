# ADR-005: JWT Authentication for API

**Status:** Accepted
**Date:** 2026-02-23
**Updated:** 2026-05-05

## Context

PARPOUR exposes a REST API for workflow management and policy control. This API needs authentication to prevent unauthorized access.

## Decision

Use **JWT authentication (HS256-signed bearer tokens)** as the default API auth mechanism because it is stateless, integrates directly with FastAPI's security dependencies, and matches cross-service patterns expected for future microservice expansion. Session cookies were rejected for non-browser API ergonomics, and API keys were rejected because they do not support expiry/rotation and scoped claims as well as JWTs for service-aware access control.

```python
from fastapi.security import HTTPBearer
import jose.jwt as jwt

SECRET_KEY = os.environ.get("JWT_SECRET_KEY", ...)
ALGORITHM = "HS256"

def verify_token(credentials: HTTPAuthorizationCredentials) -> dict:
    payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
    return payload
```

### Token Refresh Flow (FR-AUTH-003)

**Decision:** Sliding window refresh with short-lived access tokens.

```python
# Token configuration
ACCESS_TOKEN_EXPIRE_MINUTES = 30
REFRESH_TOKEN_EXPIRE_DAYS = 7

# Token payload structure
{
    "sub": "user_id",
    "role": "admin",
    "workspace_id": "ws_xxx",
    "type": "access",  # or "refresh"
    "iat": 1234567890,
    "exp": 1234567890
}
```

**Refresh flow:**
1. Client receives `access_token` (30min TTL) + `refresh_token` (7d TTL)
2. Client uses `access_token` for API requests
3. When `access_token` expires (401 response), client calls `/auth/refresh`
4. Server validates `refresh_token`, issues new `access_token`
5. Refresh tokens are single-use (rotation on each refresh)

**Endpoint:**
```python
@router.post("/auth/refresh")
async def refresh_token(refresh: RefreshTokenRequest):
    payload = jwt.decode(refresh.token, SECRET_KEY, algorithms=[ALGORITHM])
    if payload.get("type") != "refresh":
        raise HTTPException(401, "Invalid token type")

    # Rotate refresh token
    new_access = create_access_token(payload["sub"], payload["role"])
    new_refresh = create_refresh_token(payload["sub"])

    # Invalidate old refresh token (add to deny-list)
    await redis_client.sadd("refresh_deny_list", refresh.token)

    return {"access_token": new_access, "refresh_token": new_refresh}
```

### JWT_SECRET_KEY Rotation Policy

**Decision:** Key versioning with grace period.

```python
# Key configuration
JWT_KEY_VERSION = int(os.environ.get("JWT_KEY_VERSION", "1"))
JWT_KEYS = {
    # version: (key, created_at)
    1: (os.environ["JWT_SECRET_KEY_V1"], "2026-02-23"),
    # 2: (os.environ["JWT_SECRET_KEY_V2"], "2026-05-05"),  # Next rotation
}

def verify_token(credentials: HTTPAuthorizationCredentials) -> dict:
    """Try current key first, then fall back to previous keys during grace period."""
    for version in sorted(JWT_KEYS.keys(), reverse=True):
        try:
            payload = jwt.decode(
                credentials.credentials,
                JWT_KEYS[version][0],
                algorithms=[ALGORITHM]
            )
            # If validated with non-current key, flag for re-issuance
            if version < JWT_KEY_VERSION:
                payload["_reissue"] = True
            return payload
        except jwt.ExpiredSignatureError:
            raise  # Don't retry expired tokens
        except jwt.JWTError:
            continue  # Try next key
    raise HTTPException(401, "Invalid token")
```

**Rotation policy:**
1. Generate new key: `openssl rand -hex 32`
2. Add to `JWT_KEYS` dict with new version number
3. Set grace period (7 days default): old tokens still validate
4. After grace period: remove old key from `JWT_KEYS`
5. Optionally force re-issuance: clients with `_reissue: true` must refresh

**Rotation cadence:**
- Minor rotations (key material change): every 90 days
- Emergency rotation (suspected compromise): immediate, grace period = 0
- Key version stored in token payload for debugging

### Revocation Mechanism

**Decision:** Redis deny-list with TTL for short-lived tokens.

```python
# Token deny-list
DENY_LIST_PREFIX = "jwt_deny:"

async def revoke_token(jti: str, exp: int):
    """Add token ID to deny-list until expiry."""
    ttl = exp - int(time.time())
    if ttl > 0:
        await redis_client.setex(f"{DENY_LIST_PREFIX}{jti}", ttl, "1")

async def is_token_revoked(jti: str) -> bool:
    """Check if token ID is in deny-list."""
    return await redis_client.exists(f"{DENY_LIST_PREFIX}{jti}")

async def verify_token(credentials: HTTPAuthorizationCredentials) -> dict:
    payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
    jti = payload.get("jti")
    if jti and await is_token_revoked(jti):
        raise HTTPException(401, "Token revoked")
    return payload
```

**Revocation triggers:**
- User logout (add access_token JTI + all user refresh_tokens to deny-list)
- Password change (deny all user tokens)
- Admin revoke (manual token invalidation)
- Policy violation (deny user + notify)

**Redis key sizing:**
- Access tokens: TTL = remaining lifetime (max 30 min)
- Refresh tokens: TTL = 7 days
- Deny-list memory bounded by token TTLs

## Decisions

The following open questions were resolved during ADR acceptance:

| Open Question | Decision | Rationale |
|---------------|----------|-----------|
| Token refresh flow | Sliding window refresh with single-use refresh token rotation | Short-lived access tokens (30 min) limit exposure window; rotation on each use prevents replay of stolen refresh tokens; `_reissue` flag forces clients to get a fresh access token when rotated from an old key |
| Refresh endpoint strategy | Client calls `/auth/refresh` on 401 response, receives new access + refresh token pair | Standard practice; avoids silent background refresh complexity; server-side deny-list update is atomic with token issuance |
| Token revocation mechanism | Redis deny-list (`jwt_deny:{jti}`) with TTL matching remaining token lifetime | Bounded memory footprint; no separate revocation store needed; `jti` claim provides unique token identity for precise revocation without relying on expiry alone |
| Revocation triggers | Logout (adds JTI + all user refresh tokens), password change (deny all user tokens), admin revoke, policy violation | Covers all realistic logout patterns; password change as revocation trigger prevents session continuation after credential compromise |
| Key rotation strategy | Key versioning dict with graceful overlap period (7 days default) | Operators migrate gradually without forcing all active tokens to re-authenticate simultaneously; `JWT_KEY_VERSION` env var pins current version; `_reissue` payload flag signals clients to refresh proactively |
| Rotation cadence | Minor rotation every 90 days; emergency rotation with 0-day grace period | Balances operational overhead against security hygiene; 90-day window aligns with typical secret rotation policies; zero-day grace allows immediate key invalidation on suspected compromise |

## Consequences

- Requires secure token issuance, validation, and renewal flows in API middleware, including explicit expiration handling (default 30 minutes) and refresh strategy.
- Requires key management and secret rotation policy for `JWT_SECRET_KEY` in all environments, including CI and production.
- Provides stateless horizontal scaling behavior across workers/services, but shifts revocation and immediate logout semantics to auxiliary mechanisms (e.g., deny-lists/rotation).
- Refresh token rotation adds complexity but improves security posture.
- Key versioning increases key management overhead; rotation automation recommended.

## Alternatives Considered

| Alternative | Pros | Cons |
|------------|------|------|
| Session cookies | Simple for browser | Not API-friendly |
| API keys | Simple | No expiration, less flexible |
| OAuth2/OIDC | Industry standard | More complex setup |
| mTLS | Very secure | Infrastructure overhead |
| Passive deny-list | No Redis needed | Tokens valid until natural expiry |
