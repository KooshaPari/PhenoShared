"""Venture Platform - RBAC Middleware

Role-Based Access Control middleware for FastAPI.
"""

import os
from enum import Enum
from functools import wraps
from typing import Any, Callable

from fastapi import HTTPException, Request, status
from jose import JWTError, jwt

# JWT secret for role extraction (shared with venture.auth)
_JWT_SECRET = os.environ.get("JWT_SECRET_KEY")
if not _JWT_SECRET:
    raise RuntimeError(
        "JWT_SECRET_KEY environment variable is required. "
        "Generate with: python -c \"import secrets; print(secrets.token_hex(32))\""
    )
_JWT_ALGORITHM = "HS256"


class Role(str, Enum):
    """System roles."""

    ADMIN = "admin"
    FOUNDER = "founder"
    OPERATOR = "operator"  # FR-AUTH-002: role hierarchy: admin > operator > viewer
    AGENT = "agent"
    AUDITOR = "auditor"
    VIEWER = "viewer"  # FR-AUTH-002: role hierarchy: admin > operator > viewer
    READONLY = "readonly"


class Permission(str, Enum):
    """System permissions."""

    # Workflow permissions
    WORKFLOW_CREATE = "workflow:create"
    WORKFLOW_READ = "workflow:read"
    WORKFLOW_UPDATE = "workflow:update"
    WORKFLOW_DELETE = "workflow:delete"
    WORKFLOW_EXECUTE = "workflow:execute"
    WORKFLOW_CANCEL = "workflow:cancel"

    # Policy permissions
    POLICY_CREATE = "policy:create"
    POLICY_READ = "policy:read"
    POLICY_PUBLISH = "policy:publish"
    POLICY_DELETE = "policy:delete"

    # Control permissions
    CONTROL_FREEZE = "control:freeze"
    CONTROL_UNFREEZE = "control:unfreeze"

    # Treasury permissions
    TREASURY_AUTHORIZE = "treasury:authorize"
    TREASURY_VIEW = "treasury:view"

    # Admin permissions
    ADMIN_USERS = "admin:users"
    ADMIN_CONFIG = "admin:config"


# Role to permissions mapping
ROLE_PERMISSIONS: dict[Role, set[Permission]] = {
    Role.ADMIN: {
        # All permissions
        Permission.WORKFLOW_CREATE,
        Permission.WORKFLOW_READ,
        Permission.WORKFLOW_UPDATE,
        Permission.WORKFLOW_DELETE,
        Permission.WORKFLOW_EXECUTE,
        Permission.WORKFLOW_CANCEL,
        Permission.POLICY_CREATE,
        Permission.POLICY_READ,
        Permission.POLICY_PUBLISH,
        Permission.CONTROL_FREEZE,
        Permission.CONTROL_UNFREEZE,
        Permission.TREASURY_AUTHORIZE,
        Permission.TREASURY_VIEW,
        Permission.ADMIN_USERS,
        Permission.ADMIN_CONFIG,
    },
    Role.FOUNDER: {
        # Founder permissions - can manage workflows and policies
        Permission.WORKFLOW_CREATE,
        Permission.WORKFLOW_READ,
        Permission.WORKFLOW_UPDATE,
        Permission.WORKFLOW_DELETE,
        Permission.WORKFLOW_CANCEL,
        Permission.POLICY_CREATE,
        Permission.POLICY_READ,
        Permission.POLICY_PUBLISH,
        Permission.CONTROL_FREEZE,
        Permission.CONTROL_UNFREEZE,
        Permission.TREASURY_VIEW,
    },
    # FR-AUTH-002: OPERATOR - can read/write/execute workflows, cannot admin
    Role.OPERATOR: {
        Permission.WORKFLOW_CREATE,
        Permission.WORKFLOW_READ,
        Permission.WORKFLOW_UPDATE,
        Permission.WORKFLOW_EXECUTE,
        Permission.WORKFLOW_CANCEL,
        Permission.POLICY_READ,
        Permission.TREASURY_VIEW,
    },
    Role.AGENT: {
        # Agent permissions - can execute workflows and read policies
        Permission.WORKFLOW_READ,
        Permission.WORKFLOW_EXECUTE,
        Permission.POLICY_READ,
    },
    Role.AUDITOR: {
        # Auditor permissions - read-only access
        Permission.WORKFLOW_READ,
        Permission.POLICY_READ,
        Permission.TREASURY_VIEW,
    },
    # FR-AUTH-002: VIEWER - read-only access
    Role.VIEWER: {
        Permission.WORKFLOW_READ,
        Permission.POLICY_READ,
        Permission.TREASURY_VIEW,
    },
    Role.READONLY: {
        # Read-only access
        Permission.WORKFLOW_READ,
        Permission.POLICY_READ,
    },
}

# FR-AUTH-002: Role hierarchy - higher index = more privileged
ROLE_HIERARCHY: list[Role] = [
    Role.READONLY,
    Role.VIEWER,
    Role.AGENT,
    Role.AUDITOR,
    Role.OPERATOR,
    Role.FOUNDER,
    Role.ADMIN,
]


def has_role_privilege(user_role: Role, required_role: Role) -> bool:
    """Check if user_role has at least the privilege of required_role.

    Uses the role hierarchy where admin > operator > viewer.
    A role can perform any action permitted for roles below it.
    """
    try:
        user_level = ROLE_HIERARCHY.index(user_role)
        required_level = ROLE_HIERARCHY.index(required_role)
        return user_level >= required_level
    except ValueError:
        return False


class RBACMiddleware:
    """RBAC middleware for FastAPI.

    Usage:
        app.add_middleware(RBACMiddleware)

        # In routes:
        @app.get("/workflows", requires=[Permission.WORKFLOW_READ])
        async def list_workflows(request: Request):
            ...
    """

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        """ASGI middleware call."""
        await self.app(scope, receive, send)


def get_user_role(request: Request) -> Role:
    """Extract user role from request.

    Checks in order:
    1. JWT Bearer token in Authorization header (primary - extracted from token payload)
    2. request.state.role (set by auth middleware)
    3. X-User-Role header (dev/test mode)
    4. Defaults to READONLY for unauthenticated requests
    """
    # 1. Try to extract role from JWT Bearer token
    auth_header = request.headers.get("Authorization", "")
    if auth_header.startswith("Bearer "):
        token = auth_header[7:]
        try:
            payload = jwt.decode(token, _JWT_SECRET, algorithms=[_JWT_ALGORITHM])
            role_str = payload.get("role")
            if role_str:
                try:
                    return Role(role_str)
                except ValueError:
                    pass
        except JWTError:
            pass  # Fall through to other checks

    # 2. Check for role in request state (set by auth middleware)
    if hasattr(request.state, "role"):
        try:
            return Role(request.state.role)
        except ValueError:
            return Role.READONLY

    # 3. Check for role in headers (dev/test mode)
    role_header = request.headers.get("X-User-Role")
    if role_header:
        try:
            return Role(role_header)
        except ValueError:
            return Role.READONLY

    # 4. Default to readonly for unauthenticated requests
    return Role.READONLY


def get_user_permissions(request: Request) -> set[Permission]:
    """Get permissions for the current user."""
    role = get_user_role(request)
    return ROLE_PERMISSIONS.get(role, set())


def require_role(*roles: Role) -> Callable:
    """Decorator to require specific roles.

    Usage:
        @app.get("/admin")
        @require_role(Role.ADMIN)
        async def admin_endpoint(request: Request):
            ...
    """

    def decorator(func: Callable) -> Callable:
        @wraps(func)
        async def wrapper(request: Request, *args, **kwargs) -> Any:
            user_role = get_user_role(request)
            if user_role not in roles:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Required role: {[r.value for r in roles]}. User role: {user_role.value}",
                )
            return await func(request, *args, **kwargs)

        return wrapper

    return decorator


def require_permission(*permissions: Permission) -> Callable:
    """Decorator to require specific permissions.

    Usage:
        @app.get("/workflows")
        @require_permission(Permission.WORKFLOW_READ)
        async def list_workflows(request: Request):
            ...
    """

    def decorator(func: Callable) -> Callable:
        @wraps(func)
        async def wrapper(request: Request, *args, **kwargs) -> Any:
            user_permissions = get_user_permissions(request)
            missing = [p for p in permissions if p not in user_permissions]
            if missing:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Missing permissions: {[p.value for p in missing]}",
                )
            return await func(request, *args, **kwargs)

        return wrapper

    return decorator


def check_permission(request: Request, permission: Permission) -> bool:
    """Check if current user has a specific permission.

    Usage:
        if not check_permission(request, Permission.WORKFLOW_DELETE):
            raise HTTPException(status_code=403)
    """
    return permission in get_user_permissions(request)
