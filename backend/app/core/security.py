"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/core/security.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Authentication, JWT handling, password hashing, RBAC, rate limiting & audit logging
WHY: Enforces strict Role-Based Access Control (OWNER, MANAGER, DATA_ANALYST, WORKER)
     across all API routes with bcrypt passwords, JWT tokens, and throttling.
USED BY: backend/app/routers/*.py, backend/app/main.py
═══════════════════════════════════════════════════════════════════
"""

import threading
import time
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from typing import Optional, List, Set, Dict, Any

import bcrypt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.database import get_db

oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.API_V1_STR}/auth/login")

VALID_ROLES = ("OWNER", "MANAGER", "DATA_ANALYST", "WORKER")

# ═══════════════════════════════════════════════════════════════════
# SECTION: Reusable Role-Permission Matrix
# ═══════════════════════════════════════════════════════════════════

ROLE_PERMISSIONS: Dict[str, Set[str]] = {
    "OWNER": {
        "dashboard:view",
        "suppliers:view",
        "suppliers:manage",
        "suppliers:delete",
        "orders:view",
        "orders:create",
        "orders:manage",
        "orders:approve",
        "orders:update_status",
        "inventory:view",
        "inventory:manage",
        "inventory:adjust",
        "inventory:delete",
        "risk:view",
        "forecasting:view",
        "analytics:view",
        "reports:export",
        "copilot:query",
        "uploads:manage",
        "admin:users",
        "admin:audit",
        "settings:manage",
    },
    "MANAGER": {
        "dashboard:view",
        "suppliers:view",
        "suppliers:manage",
        "orders:view",
        "orders:create",
        "orders:manage",
        "orders:approve",
        "orders:update_status",
        "inventory:view",
        "inventory:manage",
        "inventory:adjust",
        "risk:view",
        "forecasting:view",
        "analytics:view",
        "reports:export",
        "copilot:query",
        "uploads:manage",
    },
    "DATA_ANALYST": {
        "dashboard:view",
        "suppliers:view",
        "orders:view",
        "inventory:view",
        "risk:view",
        "forecasting:view",
        "analytics:view",
        "reports:export",
        "copilot:query",
    },
    "WORKER": {
        "dashboard:view",
        "suppliers:view_operational",
        "orders:view_operational",
        "orders:update_status",
        "inventory:view",
        "inventory:adjust",
        "copilot:query_inventory",
    },
}


def has_permission(role: str, permission: str) -> bool:
    """Checks whether an RBAC role includes a specific permission key."""
    return permission in ROLE_PERMISSIONS.get((role or "").upper(), set())


def get_role_permissions(role: str) -> List[str]:
    """Returns sorted list of permission strings for a role."""
    return sorted(ROLE_PERMISSIONS.get((role or "").upper(), set()))


# ═══════════════════════════════════════════════════════════════════
# SECTION: Login Rate Limiting & Basic Lockout
# ═══════════════════════════════════════════════════════════════════

class LoginRateLimiter:
    """Thread-safe sliding window failure counter with temporary account/IP lockout."""

    def __init__(self):
        self._lock = threading.Lock()
        self._failures: Dict[str, deque] = defaultdict(deque)
        self._locked_until: Dict[str, float] = {}

    def check_allowed(self, key: str) -> None:
        now = time.time()
        with self._lock:
            unlock_at = self._locked_until.get(key)
            if unlock_at:
                if now < unlock_at:
                    remaining = max(1, int(unlock_at - now))
                    raise HTTPException(
                        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                        detail=f"Too many failed login attempts. Try again in {remaining}s.",
                        headers={"Retry-After": str(remaining)},
                    )
                self._locked_until.pop(key, None)
                self._failures.pop(key, None)

    def record_failure(self, key: str) -> None:
        now = time.time()
        with self._lock:
            dq = self._failures[key]
            dq.append(now)
            cutoff = now - settings.LOGIN_WINDOW_SECONDS
            while dq and dq[0] < cutoff:
                dq.popleft()
            if len(dq) >= settings.LOGIN_MAX_ATTEMPTS:
                self._locked_until[key] = now + settings.LOGIN_LOCKOUT_SECONDS

    def record_success(self, key: str) -> None:
        with self._lock:
            self._failures.pop(key, None)
            self._locked_until.pop(key, None)

    def reset(self) -> None:
        with self._lock:
            self._failures.clear()
            self._locked_until.clear()


login_rate_limiter = LoginRateLimiter()


# ═══════════════════════════════════════════════════════════════════
# SECTION: Password Hashing Utilities
# ═══════════════════════════════════════════════════════════════════

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifies a plain text password against a stored bcrypt hash."""
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8")[:72],
            hashed_password.encode("utf-8"),
        )
    except Exception:
        return False


def get_password_hash(password: str) -> str:
    """Generates a secure salted bcrypt hash for a given password."""
    salt = bcrypt.gensalt(rounds=12)
    hashed = bcrypt.hashpw(password.encode("utf-8")[:72], salt)
    return hashed.decode("utf-8")


# ═══════════════════════════════════════════════════════════════════
# SECTION: JWT Token Generation & Verification
# ═══════════════════════════════════════════════════════════════════

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Creates a signed JSON Web Token containing subject identity, role, and expiry."""
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (
        expires_delta if expires_delta else timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    to_encode.update({"exp": expire, "iat": datetime.now(timezone.utc)})
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> dict:
    """Decodes and validates a JWT token. Raises HTTP 401 if invalid or expired."""
    try:
        return jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )


# ═══════════════════════════════════════════════════════════════════
# SECTION: User Extraction & RBAC Dependencies
# ═══════════════════════════════════════════════════════════════════

def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
):
    """Extracts and validates the authenticated active user from Bearer JWT."""
    from backend.app.models.user import User

    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    payload = decode_token(token)
    email: str = payload.get("sub")
    if not email:
        raise credentials_exception

    user = db.query(User).filter(User.email == email).first()
    if user is None:
        raise credentials_exception
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated. Contact platform Owner.",
        )
    return user


def require_roles(allowed_roles: List[str]):
    """Factory dependency verifying the user holds one of the allowed RBAC roles."""
    allowed_upper = {r.upper() for r in allowed_roles}

    def role_checker(current_user=Depends(get_current_user)):
        if current_user.role.upper() not in allowed_upper:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Requires role in [{', '.join(sorted(allowed_upper))}]. Current role: {current_user.role}",
            )
        return current_user

    return role_checker


def require_permission(permission: str):
    """Factory dependency checking granular RBAC permission."""
    def perm_checker(current_user=Depends(get_current_user)):
        if not has_permission(current_user.role, permission):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Missing permission '{permission}' for role {current_user.role}.",
            )
        return current_user

    return perm_checker


def record_audit_log(
    db: Session,
    action: str,
    entity_type: str,
    entity_id: Optional[str] = None,
    details: Optional[str] = None,
    user: Optional[Any] = None,
    user_email: Optional[str] = None,
    user_role: Optional[str] = None,
    request: Optional[Request] = None,
    commit: bool = False,
) -> None:
    """Persists an audit trail entry for security and operational governance."""
    from backend.app.models.audit_log import AuditLog

    ip_addr = None
    if request and request.client:
        ip_addr = request.client.host

    entry = AuditLog(
        user_id=getattr(user, "id", None) if user else None,
        user_email=(getattr(user, "email", None) if user else None) or user_email or "system",
        user_role=(getattr(user, "role", None) if user else None) or user_role or "SYSTEM",
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id is not None else None,
        details=details,
        ip_address=ip_addr,
        created_at=datetime.now(timezone.utc),
    )
    db.add(entry)
    if commit:
        db.commit()


# Specific Role Convenience Dependencies
get_current_owner = require_roles(["OWNER"])
get_current_manager_or_owner = require_roles(["OWNER", "MANAGER"])
get_current_analyst_or_above = require_roles(["OWNER", "MANAGER", "DATA_ANALYST"])
get_any_authenticated_user = get_current_user
