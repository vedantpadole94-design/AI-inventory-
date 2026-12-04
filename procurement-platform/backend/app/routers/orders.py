"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/orders.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Purchase Orders API router with RBAC enforcement
WHY: Tracks and manages corporate procurement purchase orders,
     expenditures, shipment statuses, and delivery schedules.
USED BY: backend/app/main.py, frontend/src/pages/OrdersPage.tsx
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
from app.core.security import require_roles, get_current_owner
from app.models.user import User
from app.models.order import PurchaseOrder
from app.models.supplier import Supplier
from app.schemas import OrderCreate, OrderUpdate, OrderResponse

router = APIRouter(prefix="/orders", tags=["Purchase Orders"])

# Allowed to view orders: OWNER, MANAGER, DATA_ANALYST (WORKER forbidden)
get_viewer_user = require_roles(["OWNER", "MANAGER", "DATA_ANALYST"])


# ═══════════════════════════════════════════════════════════════════
# SECTION: Endpoints
# ═══════════════════════════════════════════════════════════════════

@router.get("", response_model=List[OrderResponse])
def get_purchase_orders(
    status: Optional[str] = None,
    supplier_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_viewer_user)
):
    """
    Returns list of purchase orders.
    RBAC: Owner, Manager, Data Analyst (Worker is blocked).
    """
    query = db.query(PurchaseOrder)
    if status:
        query = query.filter(PurchaseOrder.status == status)
    if supplier_id:
        query = query.filter(PurchaseOrder.supplier_id == supplier_id)

    orders = query.order_by(PurchaseOrder.order_date.desc()).all()
    return [o.to_dict() for o in orders]


@router.get("/{order_id}", response_model=OrderResponse)
def get_order_by_id(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_viewer_user)
):
    """
    Returns single purchase order details.
    """
    order = db.query(PurchaseOrder).filter(PurchaseOrder.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    return order.to_dict()


@router.post("", response_model=OrderResponse)
def create_purchase_order(
    payload: OrderCreate,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner)
):
    """
    Directly creates a new purchase order.
    RBAC: Owner only. (Managers submit requests via /api/manager/edit-request)
    """
    supplier = db.query(Supplier).filter(Supplier.id == payload.supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid supplier ID")

    new_order = PurchaseOrder(
        supplier_id=payload.supplier_id,
        item_name=payload.item_name,
        quantity=payload.quantity,
        total_usd=payload.total_usd,
        status=payload.status,
        order_date=datetime.now(timezone.utc),
        expected_delivery=datetime.fromisoformat(payload.expected_delivery) if payload.expected_delivery else None
    )
    db.add(new_order)

    # Automatically increment supplier spend
    supplier.spend_usd += payload.total_usd

    db.commit()
    db.refresh(new_order)

    return new_order.to_dict()


@router.put("/{order_id}", response_model=OrderResponse)
def update_purchase_order(
    order_id: int,
    payload: OrderUpdate,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner)
):
    """
    Updates purchase order status or quantity.
    RBAC: Owner only.
    """
    order = db.query(PurchaseOrder).filter(PurchaseOrder.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        if field == "expected_delivery" and value:
            setattr(order, field, datetime.fromisoformat(value))
        else:
            setattr(order, field, value)

    db.commit()
    db.refresh(order)

    return order.to_dict()
