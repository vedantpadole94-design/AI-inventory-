"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/inventory.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Warehouse Inventory, Movements & Reorder Recommendations API router
WHY: Manages materials, stock-in/out/adjustment transactions with immutable
     movement ledger, reorder recommendations, and CSV export.
USED BY: backend/app/main.py, frontend/src/pages/InventoryPage.tsx
═══════════════════════════════════════════════════════════════════
"""

import csv
import io
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import (
    get_current_owner,
    get_current_user,
    record_audit_log,
    require_roles,
)
from backend.app.models.inventory import Inventory, compute_inventory_status
from backend.app.models.inventory_movement import InventoryMovement
from backend.app.models.supplier import Supplier
from backend.app.models.user import User
from backend.app.schemas import (
    InventoryAdjustRequest,
    InventoryCreate,
    InventoryMovementResponse,
    InventoryResponse,
    InventoryUpdate,
)

router = APIRouter(prefix="/inventory", tags=["Warehouse Inventory"])

get_manager_or_owner = require_roles(["OWNER", "MANAGER"])
get_stock_operator = require_roles(["OWNER", "MANAGER", "WORKER"])


def _mask_worker_financials(item_dict: dict, role: str) -> dict:
    if role == "WORKER":
        item_dict["unit_price"] = 0.0
    return item_dict


@router.get("", response_model=List[InventoryResponse])
def get_inventory_items(
    category: Optional[str] = None,
    status_filter: Optional[str] = None,
    search: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = db.query(Inventory)
    if category:
        query = query.filter(Inventory.category == category)
    if search:
        like = f"%{search.strip()}%"
        query = query.filter((Inventory.item_name.ilike(like)) | (Inventory.commodity.ilike(like)))

    items = query.order_by(Inventory.item_name.asc()).all()
    serialized = [_mask_worker_financials(i.to_dict(), current_user.role) for i in items]
    if status_filter:
        serialized = [i for i in serialized if i["status"] == status_filter]
    return serialized


@router.get("/movements", response_model=List[InventoryMovementResponse])
def get_inventory_movements(
    inventory_id: Optional[int] = None,
    movement_type: Optional[str] = None,
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Returns transactional stock-in / stock-out / adjustment history."""
    query = db.query(InventoryMovement)
    if inventory_id:
        query = query.filter(InventoryMovement.inventory_id == inventory_id)
    if movement_type:
        query = query.filter(InventoryMovement.movement_type == movement_type.upper())
    moves = query.order_by(InventoryMovement.created_at.desc()).limit(limit).all()
    return [m.to_dict() for m in moves]


@router.get("/recommendations")
def get_reorder_recommendations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Calculates reorder recommendations using daily demand, stock, and supplier lead time."""
    items = db.query(Inventory).all()
    suppliers = {s.id: s for s in db.query(Supplier).all()}
    recs = []
    for item in items:
        supp = suppliers.get(item.supplier_id) if item.supplier_id else None
        lead_time = supp.lead_time_days if supp else 14
        daily_demand = item.avg_daily_demand or 5.0
        days_of_cover = round(item.stock_level / max(0.1, daily_demand), 1)
        st = compute_inventory_status(item.stock_level, item.reorder_point)
        if item.stock_level <= item.reorder_point or days_of_cover <= lead_time + 5:
            suggested_qty = max(
                item.reorder_quantity or 100,
                int(round((lead_time + 21) * daily_demand - item.stock_level)),
            )
            recs.append({
                "inventory_id": item.id,
                "material_code": f"MAT-{item.id:04d}",
                "item_name": item.item_name,
                "commodity": item.commodity or item.category,
                "supplier_name": supp.name if supp else "Unassigned",
                "lead_time_days": lead_time,
                "current_stock": item.stock_level,
                "reorder_point": item.reorder_point,
                "avg_daily_demand": round(daily_demand, 2),
                "days_of_cover": days_of_cover,
                "recommended_order_qty": max(1, suggested_qty),
                "status": st,
                "urgency": "Immediate" if item.stock_level <= max(1, item.reorder_point // 2) else "Soon",
            })
    recs.sort(key=lambda x: x["days_of_cover"])
    return recs


@router.get("/export")
def export_inventory_csv(
    category: Optional[str] = None,
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Exports inventory ledger to CSV."""
    query = db.query(Inventory)
    if category:
        query = query.filter(Inventory.category == category)
    items = [i.to_dict() for i in query.order_by(Inventory.id.asc()).all()]
    if status_filter:
        items = [i for i in items if i["status"] == status_filter]

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([
        "Material ID", "Name", "Commodity", "Category", "Stock Level",
        "Available Stock", "Reserved Qty", "Avg Daily Demand", "Reorder Level",
        "Reorder Qty", "Supplier", "Warehouse Bin", "Status", "Updated At"
    ])
    for i in items:
        writer.writerow([
            i["material_code"], i["item_name"], i["commodity"], i["category"],
            i["stock_level"], i["available_stock"], i["reserved_quantity"],
            i["avg_daily_demand"], i["reorder_point"], i["reorder_quantity"],
            i["supplier_name"] or "", i["warehouse_location"], i["status"], (i["updated_at"] or "")[:19],
        ])
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=smartprocure_inventory.csv"},
    )


@router.get("/{item_id}", response_model=InventoryResponse)
def get_inventory_item(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    item = db.query(Inventory).filter(Inventory.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inventory item not found")
    return _mask_worker_financials(item.to_dict(), current_user.role)


@router.post("", response_model=InventoryResponse, status_code=status.HTTP_201_CREATED)
def create_inventory_item(
    payload: InventoryCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_manager_or_owner),
):
    """Adds a new inventory material. RBAC: OWNER or MANAGER."""
    if db.query(Inventory).filter(Inventory.item_name == payload.item_name.strip()).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="An inventory item with this name already exists.")

    reserved = payload.reserved_quantity or 0
    available = payload.available_stock if payload.available_stock is not None else max(0, payload.stock_level - reserved)
    computed_status = compute_inventory_status(payload.stock_level, payload.reorder_point)

    new_item = Inventory(
        item_name=payload.item_name.strip(),
        supplier_id=payload.supplier_id,
        commodity=payload.commodity or payload.category,
        stock_level=payload.stock_level,
        available_stock=available,
        reserved_quantity=reserved,
        avg_daily_demand=payload.avg_daily_demand or 5.0,
        reorder_point=payload.reorder_point,
        reorder_quantity=payload.reorder_quantity or max(50, payload.reorder_point * 2),
        unit_price=payload.unit_price,
        category=payload.category,
        warehouse_location=payload.warehouse_location,
        status=computed_status,
        updated_at=datetime.now(timezone.utc),
    )
    db.add(new_item)
    db.flush()
    db.add(InventoryMovement(
        inventory_id=new_item.id,
        movement_type="IN",
        quantity_change=payload.stock_level,
        previous_stock=0,
        new_stock=payload.stock_level,
        reference="INITIAL-SEED",
        reason="Initial material registration",
        performed_by=current_user.id,
    ))
    record_audit_log(
        db,
        action="INVENTORY_CREATED",
        entity_type="inventory",
        entity_id=str(new_item.id),
        details=f"Registered material {new_item.item_name} (stock={new_item.stock_level})",
        user=current_user,
        request=request,
    )
    db.commit()
    db.refresh(new_item)
    return new_item.to_dict()


@router.put("/{item_id}", response_model=InventoryResponse)
def update_inventory_item(
    item_id: int,
    payload: InventoryUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_manager_or_owner),
):
    """Updates material metadata or stock thresholds. RBAC: OWNER or MANAGER."""
    item = db.query(Inventory).filter(Inventory.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inventory item not found")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(item, field, value)

    item.status = compute_inventory_status(item.stock_level, item.reorder_point)
    item.available_stock = max(0, item.stock_level - (item.reserved_quantity or 0))
    item.updated_at = datetime.now(timezone.utc)

    record_audit_log(
        db,
        action="INVENTORY_UPDATED",
        entity_type="inventory",
        entity_id=str(item.id),
        details=f"Updated {item.item_name}: {list(update_data.keys())}",
        user=current_user,
        request=request,
    )
    db.commit()
    db.refresh(item)
    return item.to_dict()


@router.post("/{item_id}/adjust")
def adjust_inventory_stock(
    item_id: int,
    payload: InventoryAdjustRequest,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_stock_operator),
):
    """
    Transactional stock-in, stock-out, or cycle-count adjustment.
    RBAC: OWNER, MANAGER, WORKER (DATA_ANALYST forbidden with 403).
    """
    item = db.query(Inventory).filter(Inventory.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inventory item not found")

    prev_stock = item.stock_level
    m_type = payload.movement_type.upper()

    if m_type == "IN":
        if payload.quantity <= 0:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Stock-in quantity must be positive.")
        new_stock = prev_stock + payload.quantity
        qty_change = payload.quantity
    elif m_type == "OUT":
        if payload.quantity <= 0:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Stock-out quantity must be positive.")
        if payload.quantity > prev_stock:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient stock: requested {payload.quantity}, available {prev_stock}.",
            )
        new_stock = prev_stock - payload.quantity
        qty_change = -payload.quantity
    else:  # ADJUST sets absolute count
        if current_user.role == "WORKER" and payload.quantity == 0 and prev_stock > 50:
            pass
        new_stock = payload.quantity
        qty_change = new_stock - prev_stock

    item.stock_level = new_stock
    item.reserved_quantity = min(new_stock, item.reserved_quantity or 0)
    item.available_stock = max(0, new_stock - item.reserved_quantity)
    item.status = compute_inventory_status(new_stock, item.reorder_point)
    item.updated_at = datetime.now(timezone.utc)

    movement = InventoryMovement(
        inventory_id=item.id,
        movement_type=m_type,
        quantity_change=qty_change,
        previous_stock=prev_stock,
        new_stock=new_stock,
        reference=payload.reference or f"{m_type}-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M')}",
        reason=payload.reason or f"Operational {m_type} transaction",
        performed_by=current_user.id,
        created_at=datetime.now(timezone.utc),
    )
    db.add(movement)
    record_audit_log(
        db,
        action=f"INVENTORY_{m_type}",
        entity_type="inventory",
        entity_id=str(item.id),
        details=f"{item.item_name}: {prev_stock} -> {new_stock} ({qty_change:+d})",
        user=current_user,
        request=request,
    )
    db.commit()
    db.refresh(item)
    db.refresh(movement)
    return {
        "item": _mask_worker_financials(item.to_dict(), current_user.role),
        "movement": movement.to_dict(),
    }


@router.delete("/{item_id}")
def delete_inventory_item(
    item_id: int,
    request: Request,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner),
):
    """Deletes an inventory SKU. RBAC: OWNER only."""
    item = db.query(Inventory).filter(Inventory.id == item_id).first()
    if not item:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Inventory item not found")

    name = item.item_name
    db.delete(item)
    record_audit_log(
        db,
        action="INVENTORY_DELETED",
        entity_type="inventory",
        entity_id=str(item_id),
        details=f"Deleted inventory SKU {name}",
        user=current_owner,
        request=request,
    )
    db.commit()
    return {"message": "Inventory item deleted successfully", "id": item_id}
