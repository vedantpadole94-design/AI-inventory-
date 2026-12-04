"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/admin.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Owner-Only Administration and Approval Governance Router
WHY: Allows the platform Owner to view/manage all user accounts, assign
     roles, review pending Edit Requests from Managers, and approve/reject
     them with automated database execution.
USED BY: backend/app/main.py, frontend/src/pages/AdminPage.tsx
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Imports and Router Setup
# ═══════════════════════════════════════════════════════════════════

import json
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_owner
from app.models.user import User
from app.models.edit_request import EditRequest
from app.models.supplier import Supplier
from app.models.order import PurchaseOrder
from app.models.inventory import Inventory
from app.schemas import UserResponse, RoleUpdate, EditRequestResponse, EditRequestReview

router = APIRouter(prefix="/admin", tags=["Administration & Owner Approval"])


# ═══════════════════════════════════════════════════════════════════
# SECTION: User Governance Endpoints
# ═══════════════════════════════════════════════════════════════════

@router.get("/users", response_model=List[UserResponse])
def list_users(
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner)
):
    """
    Returns all registered users on the platform.
    RBAC: Owner only.
    """
    users = db.query(User).order_by(User.id.asc()).all()
    return [u.to_dict() for u in users]


@router.put("/users/{user_id}/role", response_model=UserResponse)
def update_user_role(
    user_id: int,
    payload: RoleUpdate,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner)
):
    """
    Changes a user's RBAC role.
    Allowed roles: OWNER, MANAGER, DATA_ANALYST, WORKER.
    RBAC: Owner only.
    """
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    valid_roles = ["OWNER", "MANAGER", "DATA_ANALYST", "WORKER"]
    new_role = payload.role.upper()
    if new_role not in valid_roles:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid role. Must be one of: {', '.join(valid_roles)}"
        )

    # Prevent owner from demoting themselves if they are the only owner
    if user.id == current_owner.id and new_role != "OWNER":
        owner_count = db.query(User).filter(User.role == "OWNER").count()
        if owner_count <= 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot demote the only platform Owner."
            )

    user.role = new_role
    db.commit()
    db.refresh(user)

    return user.to_dict()


# ═══════════════════════════════════════════════════════════════════
# SECTION: Manager Edit Request Approval Workflow
# ═══════════════════════════════════════════════════════════════════

@router.get("/edit-requests", response_model=List[EditRequestResponse])
def list_edit_requests(
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner)
):
    """
    Lists all manager edit requests. Can filter by status (PENDING, APPROVED, REJECTED).
    RBAC: Owner only.
    """
    query = db.query(EditRequest)
    if status_filter:
        query = query.filter(EditRequest.status == status_filter.upper())
    requests = query.order_by(EditRequest.created_at.desc()).all()
    return [r.to_dict() for r in requests]


@router.post("/edit-requests/{request_id}/approve", response_model=EditRequestResponse)
def approve_edit_request(
    request_id: int,
    review: Optional[EditRequestReview] = None,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner)
):
    """
    Approves a Manager's edit request and executes the requested changes directly
    into the database table (Supplier, PurchaseOrder, Inventory).
    RBAC: Owner only.
    """
    req = db.query(EditRequest).filter(EditRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Edit request not found")

    if req.status != "PENDING":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot approve request with current status: {req.status}"
        )

    # Parse proposed changes
    try:
        changes = json.loads(req.requested_changes) if isinstance(req.requested_changes, str) else req.requested_changes
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Malformed change payload: {str(e)}"
        )

    # Execute changes against target entity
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

    # Mark as approved
    req.status = "APPROVED"
    req.owner_id = current_owner.id
    req.reviewed_at = datetime.now(timezone.utc)
    if review and review.review_comment:
        req.review_comment = review.review_comment

    db.commit()
    db.refresh(req)

    return req.to_dict()


@router.post("/edit-requests/{request_id}/reject", response_model=EditRequestResponse)
def reject_edit_request(
    request_id: int,
    review: Optional[EditRequestReview] = None,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner)
):
    """
    Rejects a Manager's edit request without modifying underlying entities.
    RBAC: Owner only.
    """
    req = db.query(EditRequest).filter(EditRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Edit request not found")

    if req.status != "PENDING":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot reject request with status: {req.status}"
        )

    req.status = "REJECTED"
    req.owner_id = current_owner.id
    req.reviewed_at = datetime.now(timezone.utc)
    if review and review.review_comment:
        req.review_comment = review.review_comment

    db.commit()
    db.refresh(req)

    return req.to_dict()
