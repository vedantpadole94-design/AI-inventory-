"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/inventory.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Warehouse Inventory & Stock Levels API router
WHY: Manages physical stock levels, reorder thresholds, and bin locations.
     Accessible by ALL authenticated roles, including WORKER.
USED BY: backend/app/main.py, frontend/src/pages/InventoryPage.tsx
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Imports and Router Setup
# ═══════════════════════════════════════════════════════════════════

from typing import List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, get_current_owner
from app.models.user import User
from app.models.inventory import Inventory
from app.schemas import InventoryCreate, InventoryUpdate, InventoryResponse

router = APIRouter(prefix="/inventory", tags=["Warehouse Inventory"])


# ═══════════════════════════════════════════════════════════════════
# SECTION: Endpoints
# ═══════════════════════════════════════════════════════════════════

@router.get("", response_model=List[InventoryResponse])
def get_inventory_items(
    category: Optional[str] = None,
    status_filter: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Returns inventory items with physical stock counts and reorder points.
    Accessible to ALL platform roles including WORKER.
    """
    query = db.query(Inventory)

    if category:
        query = query.filter(Inventory.category == category)
    if status_filter:
        query = query.filter(Inventory.status == status_filter)
    if search:
        query = query.filter(Inventory.item_name.ilike(f"%{search}%"))

    items = query.order_by(Inventory.item_name.asc()).all()
    return [i.to_dict() for i in items]


@router.get("/{item_id}", response_model=InventoryResponse)
def get_inventory_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Returns single inventory item details.
    """
    item = db.query(Inventory).filter(Inventory.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inventory item not found")
    return item.to_dict()


@router.post("", response_model=InventoryResponse)
def create_inventory_item(
    payload: InventoryCreate,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner)
):
    """
    Adds a new inventory item.
    RBAC: Owner only. (Managers submit requests via /api/manager/edit-request)
    """
    existing = db.query(Inventory).filter(Inventory.item_name == payload.item_name).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="An inventory item with this name already exists."
        )

    new_item = Inventory(
        item_name=payload.item_name,
        stock_level=payload.stock_level,
        reorder_point=payload.reorder_point,
        unit_price=payload.unit_price,
        category=payload.category,
        warehouse_location=payload.warehouse_location,
        status=payload.status or "In Stock",
        updated_at=datetime.now(timezone.utc)
    )
    db.add(new_item)
    db.commit()
    db.refresh(new_item)

    return new_item.to_dict()


@router.put("/{item_id}", response_model=InventoryResponse)
def update_inventory_item(
    item_id: int,
    payload: InventoryUpdate,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner)
):
    """
    Updates stock level, reorder point, or category.
    RBAC: Owner only.
    """
    item = db.query(Inventory).filter(Inventory.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inventory item not found")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(item, field, value)

    item.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(item)

    return item.to_dict()


@router.delete("/{item_id}")
def delete_inventory_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner)
):
    """
    Deletes an inventory SKU.
    RBAC: Owner only.
    """
    item = db.query(Inventory).filter(Inventory.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inventory item not found")

    db.delete(item)
    db.commit()

    return {"message": "Inventory item deleted successfully", "id": item_id}
