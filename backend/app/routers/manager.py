"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/manager.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Manager Edit Request Submission and Tracking Router
WHY: Enables Managers (who cannot directly write to database tables)
     to submit proposed changes to Suppliers, Orders, or Inventory
     for formal Owner review and approval.
USED BY: backend/app/main.py, frontend/src/pages/SuppliersPage.tsx,
         frontend/src/pages/OrdersPage.tsx
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Imports and Router Setup
# ═══════════════════════════════════════════════════════════════════

import json
from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import require_roles
from backend.app.models.user import User
from backend.app.models.edit_request import EditRequest
from backend.app.schemas import EditRequestCreate, EditRequestResponse

router = APIRouter(prefix="/manager", tags=["Manager Governance"])

# Strict Manager RBAC: Managers and Owners can submit requests
get_manager_user = require_roles(["MANAGER", "OWNER"])


# ═══════════════════════════════════════════════════════════════════
# SECTION: Endpoints
# ═══════════════════════════════════════════════════════════════════

@router.post("/edit-request", response_model=EditRequestResponse)
def submit_edit_request(
    payload: EditRequestCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_manager_user)
):
    """
    Submits a new Edit Request to the Owner for approval.
    Target entities: 'supplier', 'order', 'inventory', 'settings'.
    RBAC: Manager or Owner.
    """
    valid_entities = ["supplier", "order", "inventory", "settings"]
    if payload.target_entity.lower() not in valid_entities:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Target entity must be one of: {', '.join(valid_entities)}"
        )

    # Serialize requested changes
    serialized_changes = json.dumps(payload.requested_changes)

    new_request = EditRequest(
        manager_id=current_user.id,
        target_entity=payload.target_entity.lower(),
        target_id=payload.target_id,
        action_type=payload.action_type.upper(),
        requested_changes=serialized_changes,
        reason=payload.reason,
        status="PENDING",
        created_at=datetime.now(timezone.utc)
    )

    db.add(new_request)
    db.commit()
    db.refresh(new_request)

    return new_request.to_dict()


@router.get("/edit-requests", response_model=List[EditRequestResponse])
def get_own_edit_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_manager_user)
):
    """
    Retrieves all edit requests submitted by the currently logged-in Manager.
    RBAC: Manager or Owner.
    """
    requests = db.query(EditRequest).filter(
        EditRequest.manager_id == current_user.id
    ).order_by(EditRequest.created_at.desc()).all()

    return [r.to_dict() for r in requests]
