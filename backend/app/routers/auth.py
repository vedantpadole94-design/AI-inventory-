"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/auth.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Authentication endpoints for login, logout, session check, demo helper & registration
WHY: Handles JWT issuance, login rate limiting, last-login tracking,
     audit logging, and Owner-only user registration.
USED BY: backend/app/main.py, frontend/src/services/api.ts
═══════════════════════════════════════════════════════════════════
"""

from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.database import get_db
from backend.app.core.security import (
    create_access_token,
    get_current_owner,
    get_current_user,
    get_password_hash,
    get_role_permissions,
    login_rate_limiter,
    record_audit_log,
    verify_password,
    VALID_ROLES,
)
from backend.app.models.user import User
from backend.app.schemas import (
    DemoLoginRequest,
    Token,
    UserLogin,
    UserRegister,
    UserResponse,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/login", response_model=Token)
def login(credentials: UserLogin, request: Request, db: Session = Depends(get_db)):
    """
    Authenticates user with email and password, enforcing rate limiting and lockout.
    """
    client_ip = request.client.host if request.client else "unknown"
    rate_key = f"{credentials.email.lower()}:{client_ip}"
    login_rate_limiter.check_allowed(rate_key)

    user = db.query(User).filter(User.email == credentials.email.lower()).first()
    if not user or not verify_password(credentials.password, user.password_hash):
        login_rate_limiter.record_failure(rate_key)
        record_audit_log(
            db,
            action="LOGIN_FAILED",
            entity_type="auth",
            details=f"Invalid credentials attempt for {credentials.email}",
            user_email=credentials.email,
            user_role="UNKNOWN",
            request=request,
            commit=True,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated. Contact platform Owner.",
        )

    login_rate_limiter.record_success(rate_key)
    user.last_login = datetime.now(timezone.utc)
    record_audit_log(
        db,
        action="LOGIN_SUCCESS",
        entity_type="auth",
        entity_id=str(user.id),
        details=f"User {user.email} signed in",
        user=user,
        request=request,
    )
    db.commit()
    db.refresh(user)

    access_token = create_access_token(
        data={"sub": user.email, "role": user.role, "id": user.id}
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user.to_dict(),
        "permissions": get_role_permissions(user.role),
    }


@router.post("/logout")
def logout(
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Records logout event in audit trail."""
    record_audit_log(
        db,
        action="LOGOUT",
        entity_type="auth",
        entity_id=str(current_user.id),
        details=f"User {current_user.email} signed out",
        user=current_user,
        request=request,
        commit=True,
    )
    return {"message": "Logged out successfully"}


@router.get("/me", response_model=UserResponse)
def get_current_user_profile(current_user: User = Depends(get_current_user)):
    """Returns current authenticated user profile."""
    return current_user.to_dict()


@router.get("/permissions")
def get_current_user_permissions(current_user: User = Depends(get_current_user)):
    """Returns current authenticated user's RBAC role and permission keys."""
    return {
        "role": current_user.role,
        "permissions": get_role_permissions(current_user.role),
    }


@router.get("/demo-accounts")
def get_demo_accounts():
    """
    Development-only endpoint exposing local demo credentials for UI form population.
    Disabled in production environments.
    """
    if not settings.allow_demo_features:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Demo endpoints are disabled in production.",
        )
    from backend.app.services.seed_service import DEMO_USERS

    return {
        "demo_mode": True,
        "disclaimer": "Local academic demonstration accounts only. Never use in production.",
        "accounts": [
            {
                "role": u["role"],
                "email": u["email"],
                "password": u["password"],
                "full_name": u["full_name"],
            }
            for u in DEMO_USERS
        ],
    }


@router.post("/demo-login", response_model=Token)
def demo_role_switch(
    payload: DemoLoginRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    """
    Development-only quick role switcher so frontend does not store any passwords.
    Disabled in production environments.
    """
    if not settings.allow_demo_features:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Demo login is disabled in production.",
        )
    role = payload.role.upper()
    if role not in VALID_ROLES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid role")

    user = db.query(User).filter(User.role == role, User.is_active == True).first()  # noqa: E712
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"No active demo user for role {role}")

    user.last_login = datetime.now(timezone.utc)
    record_audit_log(
        db,
        action="DEMO_ROLE_SWITCH",
        entity_type="auth",
        entity_id=str(user.id),
        details=f"Switched demo session to {user.email} ({role})",
        user=user,
        request=request,
    )
    db.commit()
    db.refresh(user)

    access_token = create_access_token(data={"sub": user.email, "role": user.role, "id": user.id})
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user.to_dict(),
        "permissions": get_role_permissions(user.role),
    }


@router.post("/register", response_model=UserResponse)
def register_user(
    user_in: UserRegister,
    request: Request,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner),
):
    """Registers a new platform user. RBAC: OWNER only."""
    email_norm = user_in.email.lower()
    if db.query(User).filter(User.email == email_norm).first():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email address already exists.",
        )

    role = user_in.role.upper()
    if role not in VALID_ROLES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid role. Must be one of: {', '.join(VALID_ROLES)}",
        )

    new_user = User(
        email=email_norm,
        password_hash=get_password_hash(user_in.password),
        full_name=user_in.full_name.strip(),
        role=role,
        is_active=True,
    )
    db.add(new_user)
    db.flush()
    record_audit_log(
        db,
        action="USER_CREATED",
        entity_type="user",
        entity_id=str(new_user.id),
        details=f"Created user {new_user.email} with role {role}",
        user=current_owner,
        request=request,
    )
    db.commit()
    db.refresh(new_user)
    return new_user.to_dict()
