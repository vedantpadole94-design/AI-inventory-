"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/admin.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Owner-Only Administration, User Lifecycle, Audit Logs & Approval Router
WHY: Enables the platform Owner to create/edit/activate/deactivate users,
     reset passwords, inspect security audit logs, and approve Manager requests.
USED BY: backend/app/main.py, frontend/src/pages/AdminPage.tsx
═══════════════════════════════════════════════════════════════════
"""

import json
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import (
    VALID_ROLES,
    get_current_owner,
    get_password_hash,
    record_audit_log,
)
from backend.app.models.audit_log import AuditLog
from backend.app.models.edit_request import EditRequest
from backend.app.models.inventory import Inventory
from backend.app.models.order import PurchaseOrder
from backend.app.models.supplier import Supplier
from backend.app.models.user import User
from backend.app.schemas import (
    AuditLogResponse,
    EditRequestResponse,
    EditRequestReview,
    PasswordResetPayload,
    RoleUpdate,
    UserRegister,
    UserResponse,
    UserUpdate,
)

router = APIRouter(prefix="/admin", tags=["Administration & Owner Governance"])


def _ensure_not_last_active_owner(db: Session, target_user: User, next_role: str, next_active: bool) -> None:
    if target_user.role == "OWNER" and target_user.is_active and (next_role != "OWNER" or not next_active):
        active_owners = db.query(User).filter(User.role == "OWNER", User.is_active == True).count()  # noqa: E712
        if active_owners <= 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot demote or deactivate the last active Owner account.",
            )


@router.get("/users", response_model=List[UserResponse])
def list_users(
    search: Optional[str] = None,
    role: Optional[str] = None,
    is_active: Optional[bool] = None,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner),
):
    """Lists registered users with optional search, role, and active filters. RBAC: Owner only."""
    query = db.query(User)
    if search:
        like = f"%{search.strip()}%"
        query = query.filter((User.email.ilike(like)) | (User.full_name.ilike(like)))
    if role:
        query = query.filter(User.role == role.upper())
    if is_active is not None:
        query = query.filter(User.is_active == is_active)

    users = query.order_by(User.id.asc()).all()
    return [u.to_dict() for u in users]


@router.post("/users", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserRegister,
    request: Request,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner),
):
    """Creates a new user account. RBAC: Owner only."""
    email_norm = payload.email.lower()
    if db.query(User).filter(User.email == email_norm).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Email already registered.")

    role = payload.role.upper()
    if role not in VALID_ROLES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid role: {role}")

    user = User(
        email=email_norm,
        password_hash=get_password_hash(payload.password),
        full_name=payload.full_name.strip(),
        role=role,
        is_active=True,
    )
    db.add(user)
    db.flush()
    record_audit_log(
        db,
        action="USER_CREATED",
        entity_type="user",
        entity_id=str(user.id),
        details=f"Owner created {user.email} ({role})",
        user=current_owner,
        request=request,
    )
    db.commit()
    db.refresh(user)
    return user.to_dict()


@router.put("/users/{user_id}", response_model=UserResponse)
def update_user(
    user_id: int,
    payload: UserUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner),
):
    """Updates user full_name, role, or active status. Protects last active Owner."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    next_role = payload.role.upper() if payload.role is not None else user.role
    if next_role not in VALID_ROLES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid role: {next_role}")

    next_active = payload.is_active if payload.is_active is not None else user.is_active
    _ensure_not_last_active_owner(db, user, next_role, next_active)

    if payload.full_name is not None:
        user.full_name = payload.full_name.strip()
    user.role = next_role
    user.is_active = next_active

    record_audit_log(
        db,
        action="USER_UPDATED",
        entity_type="user",
        entity_id=str(user.id),
        details=f"Updated {user.email}: role={user.role}, active={user.is_active}",
        user=current_owner,
        request=request,
    )
    db.commit()
    db.refresh(user)
    return user.to_dict()


@router.put("/users/{user_id}/role", response_model=UserResponse)
def update_user_role(
    user_id: int,
    payload: RoleUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner),
):
    """Changes a user's RBAC role. RBAC: Owner only."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    new_role = payload.role.upper()
    if new_role not in VALID_ROLES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid role. Must be one of: {', '.join(VALID_ROLES)}",
        )

    _ensure_not_last_active_owner(db, user, new_role, user.is_active)
    user.role = new_role

    record_audit_log(
        db,
        action="USER_ROLE_CHANGED",
        entity_type="user",
        entity_id=str(user.id),
        details=f"Changed {user.email} role to {new_role}",
        user=current_owner,
        request=request,
    )
    db.commit()
    db.refresh(user)
    return user.to_dict()


@router.post("/users/{user_id}/reset-password")
def reset_user_password(
    user_id: int,
    payload: PasswordResetPayload,
    request: Request,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner),
):
    """Resets a user's password securely using bcrypt. RBAC: Owner only."""
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    user.password_hash = get_password_hash(payload.new_password)
    record_audit_log(
        db,
        action="USER_PASSWORD_RESET",
        entity_type="user",
        entity_id=str(user.id),
        details=f"Owner reset password for {user.email}",
        user=current_owner,
        request=request,
    )
    db.commit()
    return {"message": f"Password updated for {user.email}"}


@router.get("/audit-logs", response_model=List[AuditLogResponse])
def get_audit_logs(
    action: Optional[str] = None,
    entity_type: Optional[str] = None,
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner),
):
    """Returns recent security and operational audit events. RBAC: Owner only."""
    query = db.query(AuditLog)
    if action:
        query = query.filter(AuditLog.action.ilike(f"%{action}%"))
    if entity_type:
        query = query.filter(AuditLog.entity_type == entity_type.lower())
    logs = query.order_by(AuditLog.created_at.desc()).limit(limit).all()
    return [log.to_dict() for log in logs]


# ─── Manager Edit Request Approval Workflow ────────────────────────────────────

@router.get("/edit-requests", response_model=List[EditRequestResponse])
def list_edit_requests(
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner),
):
    query = db.query(EditRequest)
    if status_filter:
        query = query.filter(EditRequest.status == status_filter.upper())
    requests = query.order_by(EditRequest.created_at.desc()).all()
    return [r.to_dict() for r in requests]


@router.post("/edit-requests/{request_id}/approve", response_model=EditRequestResponse)
def approve_edit_request(
    request_id: int,
    request: Request,
    review: Optional[EditRequestReview] = None,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner),
):
    req = db.query(EditRequest).filter(EditRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Edit request not found")
    if req.status != "PENDING":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Cannot approve request with status: {req.status}")

    try:
        changes = json.loads(req.requested_changes) if isinstance(req.requested_changes, str) else req.requested_changes
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Malformed change payload: {e}")

    entity = req.target_entity.lower()
    target_id = req.target_id
    if entity == "supplier" and target_id:
        supplier = db.query(Supplier).filter(Supplier.id == target_id).first()
        if supplier:
            for k, v in changes.items():
                if hasattr(supplier, k):
                    setattr(supplier, k, v)
    elif entity == "order" and target_id:
        order = db.query(PurchaseOrder).filter(PurchaseOrder.id == target_id).first()
        if order:
            for k, v in changes.items():
                if hasattr(order, k):
                    setattr(order, k, v)
    elif entity == "inventory" and target_id:
        item = db.query(Inventory).filter(Inventory.id == target_id).first()
        if item:
            for k, v in changes.items():
                if hasattr(item, k):
                    setattr(item, k, v)

    req.status = "APPROVED"
    req.owner_id = current_owner.id
    req.reviewed_at = datetime.now(timezone.utc)
    if review and review.review_comment:
        req.review_comment = review.review_comment

    record_audit_log(
        db,
        action="EDIT_REQUEST_APPROVED",
        entity_type=entity,
        entity_id=str(target_id),
        details=f"Approved edit request #{req.id}",
        user=current_owner,
        request=request,
    )
    db.commit()
    db.refresh(req)
    return req.to_dict()


@router.post("/edit-requests/{request_id}/reject", response_model=EditRequestResponse)
def reject_edit_request(
    request_id: int,
    request: Request,
    review: Optional[EditRequestReview] = None,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner),
):
    req = db.query(EditRequest).filter(EditRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Edit request not found")
    if req.status != "PENDING":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Cannot reject request with status: {req.status}")

    req.status = "REJECTED"
    req.owner_id = current_owner.id
    req.reviewed_at = datetime.now(timezone.utc)
    if review and review.review_comment:
        req.review_comment = review.review_comment

    record_audit_log(
        db,
        action="EDIT_REQUEST_REJECTED",
        entity_type=req.target_entity,
        entity_id=str(req.target_id),
        details=f"Rejected edit request #{req.id}",
        user=current_owner,
        request=request,
    )
    db.commit()
    db.refresh(req)
    return req.to_dict()
