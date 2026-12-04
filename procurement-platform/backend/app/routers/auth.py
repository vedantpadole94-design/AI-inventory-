"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/auth.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Authentication endpoints for login, session check, and user registration
WHY: Handles JWT issuance, password verification, and RBAC-controlled
     new user onboarding (restricted to OWNER).
USED BY: backend/app/main.py, frontend/src/services/api.ts
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Imports and Router Setup
# ═══════════════════════════════════════════════════════════════════

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import (
    verify_password,
    get_password_hash,
    create_access_token,
    get_current_user,
    get_current_owner
)
from app.models.user import User
from app.schemas import UserLogin, UserRegister, UserResponse, Token

router = APIRouter(prefix="/auth", tags=["Authentication"])


# ═══════════════════════════════════════════════════════════════════
# SECTION: Endpoints
# ═══════════════════════════════════════════════════════════════════

@router.post("/login", response_model=Token)
def login(credentials: UserLogin, db: Session = Depends(get_db)):
    """
    Authenticates user with email and password.
    Returns access JWT token containing subject and RBAC role.
    """
    user = db.query(User).filter(User.email == credentials.email).first()
    if not user or not verify_password(credentials.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is inactive. Contact platform Owner."
        )

    # Issue JWT token
    access_token = create_access_token(
        data={"sub": user.email, "role": user.role, "id": user.id}
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user.to_dict()
    }


@router.get("/me", response_model=UserResponse)
def get_current_user_profile(current_user: User = Depends(get_current_user)):
    """
    Returns current authenticated user profile and RBAC role.
    """
    return current_user.to_dict()


@router.post("/register", response_model=UserResponse)
def register_user(
    user_in: UserRegister,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner)
):
    """
    Registers a new platform user.
    RBAC Restriction: Only OWNER is authorized to provision accounts.
    """
    existing = db.query(User).filter(User.email == user_in.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email address already exists."
        )

    valid_roles = ["OWNER", "MANAGER", "DATA_ANALYST", "WORKER"]
    role = user_in.role.upper()
    if role not in valid_roles:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid role. Must be one of: {', '.join(valid_roles)}"
        )

    new_user = User(
        email=user_in.email,
        password_hash=get_password_hash(user_in.password),
        full_name=user_in.full_name,
        role=role,
        is_active=True
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    return new_user.to_dict()
