"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/suppliers.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Suppliers API router with strict Role-Based Access Control
WHY: Manages vendor directory, quality scores, risk classifications,
     and restricts mutation permissions strictly to OWNER (direct edit)
     while DATA_ANALYST is read-only and WORKER is blocked.
USED BY: backend/app/main.py, frontend/src/pages/SuppliersPage.tsx
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Imports and Router Setup
# ═══════════════════════════════════════════════════════════════════

from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import (
    require_roles,
    get_current_owner
)
from app.models.user import User
from app.models.supplier import Supplier
from app.schemas import SupplierCreate, SupplierUpdate, SupplierResponse

router = APIRouter(prefix="/suppliers", tags=["Suppliers"])

# Allowed to view suppliers: OWNER, MANAGER, DATA_ANALYST (WORKER forbidden)
get_viewer_user = require_roles(["OWNER", "MANAGER", "DATA_ANALYST"])


# ═══════════════════════════════════════════════════════════════════
# SECTION: Endpoints
# ═══════════════════════════════════════════════════════════════════

@router.get("", response_model=List[SupplierResponse])
def get_all_suppliers(
    search: Optional[str] = None,
    industry: Optional[str] = None,
    tier: Optional[str] = None,
    risk_level: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_viewer_user)
):
    """
    Returns filtered supplier directory.
    RBAC: Owner, Manager, or Data Analyst (Worker is denied with 403).
    """
    query = db.query(Supplier)

    if search:
        query = query.filter(Supplier.name.ilike(f"%{search}%"))
    if industry:
        query = query.filter(Supplier.industry == industry)
    if tier:
        query = query.filter(Supplier.tier == tier)
    if risk_level:
        query = query.filter(Supplier.risk_level == risk_level)

    suppliers = query.order_by(Supplier.name.asc()).all()
    return [s.to_dict() for s in suppliers]


@router.get("/{supplier_id}", response_model=SupplierResponse)
def get_supplier_by_id(
    supplier_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_viewer_user)
):
    """
    Retrieves full details for a single supplier.
    """
    supplier = db.query(Supplier).filter(Supplier.id == supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")
    return supplier.to_dict()


@router.post("", response_model=SupplierResponse)
def create_supplier(
    payload: SupplierCreate,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner)
):
    """
    Creates a new supplier record directly.
    RBAC: Owner only. (Managers must propose additions via /api/manager/edit-request)
    """
    existing = db.query(Supplier).filter(Supplier.name == payload.name).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A supplier with this name already exists."
        )

    supplier = Supplier(**payload.model_dump())
    db.add(supplier)
    db.commit()
    db.refresh(supplier)

    return supplier.to_dict()


@router.put("/{supplier_id}", response_model=SupplierResponse)
def update_supplier(
    supplier_id: int,
    payload: SupplierUpdate,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner)
):
    """
    Directly updates a supplier's record.
    RBAC: Owner only. (Managers must propose changes via /api/manager/edit-request)
    """
    supplier = db.query(Supplier).filter(Supplier.id == supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(supplier, field, value)

    db.commit()
    db.refresh(supplier)

    return supplier.to_dict()


@router.delete("/{supplier_id}")
def delete_supplier(
    supplier_id: int,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner)
):
    """
    Deletes a supplier record.
    RBAC: Owner only.
    """
    supplier = db.query(Supplier).filter(Supplier.id == supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")

    db.delete(supplier)
    db.commit()

    return {"message": "Supplier deleted successfully", "id": supplier_id}
