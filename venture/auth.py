"""Venture Platform - Authentication

JWT-based authentication for the control plane API.
"""

import os
import threading
from datetime import datetime, timedelta, timezone
from typing import Any

from fastapi import HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt

# JWT Configuration
_SECRET_KEY = os.environ.get("JWT_SECRET_KEY")
if not _SECRET_KEY:
    raise RuntimeError(
        "JWT_SECRET_KEY environment variable is required. "
        "Generate with: python -c \"import secrets; print(secrets.token_hex(32))\""
    )
SECRET_KEY = _SECRET_KEY
_REFRESH_SECRET_KEY = os.environ.get("JWT_REFRESH_SECRET_KEY")
REFRESH_SECRET_KEY = _REFRESH_SECRET_KEY if _REFRESH_SECRET_KEY else (SECRET_KEY + "-refresh")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30
REFRESH_TOKEN_EXPIRE_DAYS = 7

# Thread-safe revocation deny-list (in-memory for single-instance; use Redis in production)
_revoked_tokens: set[str] = set()
_revoked_lock = threading.Lock()


def create_access_token(
    data: dict[str, Any], expires_delta: timedelta | None = None
) -> str:
    """Create a JWT access token."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(
            minutes=ACCESS_TOKEN_EXPIRE_MINUTES
        )
    to_encode.update({"exp": expire, "type": "access"})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def create_refresh_token(data: dict[str, Any]) -> str:
    """Create a JWT refresh token with a longer expiry."""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire, "type": "refresh"})
    return jwt.encode(to_encode, REFRESH_SECRET_KEY, algorithm=ALGORITHM)


def verify_token(credentials: HTTPAuthorizationCredentials) -> dict[str, Any]:
    """Verify and decode a JWT token."""
    try:
        payload = jwt.decode(
            credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM]
        )
        # Check revocation deny-list
        with _revoked_lock:
            if credentials.credentials in _revoked_tokens:
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="Token has been revoked",
                    headers={"WWW-Authenticate": "Bearer"},
                )
        return payload
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"},
        )


def verify_refresh_token(token: str) -> dict[str, Any] | None:
    """Verify a refresh token and return its payload, or None if invalid.

    Checks both JWT validity and revocation deny-list per FR-AUTH-003.
    """
    try:
        payload = jwt.decode(token, REFRESH_SECRET_KEY, algorithms=[ALGORITHM])
        if payload.get("type") != "refresh":
            return None
        # Check revocation deny-list (FR-AUTH-003)
        with _revoked_lock:
            if token in _revoked_tokens:
                return None
        return payload
    except JWTError:
        return None


def revoke_token(token: str) -> None:
    """Revoke a token by adding it to the deny-list."""
    with _revoked_lock:
        _revoked_tokens.add(token)


def is_revoked(token: str) -> bool:
    """Check if a token is revoked."""
    with _revoked_lock:
        return token in _revoked_tokens


# Security scheme for FastAPI
security = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = None,
) -> dict[str, Any]:
    """Get the current authenticated user."""
    if credentials is None:
        # For development, allow unauthenticated access
        return {"sub": "dev-user", "role": "admin"}
    return verify_token(credentials)
