"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/core/security.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Authentication, JWT handling, password hashing, and RBAC dependencies
WHY: Enforces strict Role-Based Access Control (Owner, Manager, Data Analyst, Worker)
     across all API routes with cryptographically signed tokens.
USED BY: backend/app/routers/*.py, backend/app/main.py
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Imports and Configuration
# ═══════════════════════════════════════════════════════════════════

from datetime import datetime, timedelta, timezone
from typing import Optional, List, Union
from jose import JWTError, jwt
from passlib.context import CryptContext
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db

import bcrypt

# OAuth2 token header bearer
oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.API_V1_STR}/auth/login")


# ═══════════════════════════════════════════════════════════════════
# SECTION: Password Hashing Utilities
# ═══════════════════════════════════════════════════════════════════

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifies a plain text password against a stored bcrypt hash."""
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8")[:72],
            hashed_password.encode("utf-8")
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
    """
    Creates a signed JSON Web Token containing subject identity, role, and expiry.
    """
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt


def decode_token(token: str) -> dict:
    """
    Decodes and cryptographically validates a JWT token.
    Raises HTTPException 401 if invalid or expired.
    """
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        return payload
    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )


# ═══════════════════════════════════════════════════════════════════
# SECTION: User Extraction & RBAC Dependencies
# ═══════════════════════════════════════════════════════════════════

def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
):
    """
    Extracts the authenticated user from the Bearer token.
    Lazy imports User model to prevent circular dependency.
    """
    from app.models.user import User

    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    payload = decode_token(token)
    email: str = payload.get("sub")
    if email is None:
        raise credentials_exception

    user = db.query(User).filter(User.email == email).first()
    if user is None:
        raise credentials_exception
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user account"
        )
    return user


def require_roles(allowed_roles: List[str]):
    """
    Factory dependency for role verification.
    Role names: 'OWNER', 'MANAGER', 'DATA_ANALYST', 'WORKER'
    """
    def role_checker(current_user = Depends(get_current_user)):
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Requires one of roles: {', '.join(allowed_roles)}. Current role: {current_user.role}"
            )
        return current_user
    return role_checker


# Specific Role Convenience Dependencies
get_current_owner = require_roles(["OWNER"])
get_current_manager_or_owner = require_roles(["OWNER", "MANAGER"])
get_current_analyst_or_above = require_roles(["OWNER", "MANAGER", "DATA_ANALYST"])
get_any_authenticated_user = get_current_user
