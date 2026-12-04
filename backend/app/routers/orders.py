"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/orders.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Purchase Orders API router with Workflow, ML Delay Prediction & RBAC
WHY: Manages full purchase order lifecycle:
     Draft -> Pending Approval -> Approved -> In Transit -> Delivered
     plus Rejected, Cancelled, Delayed.
     Enforces backend RBAC on creation, approvals, cancellations, and status updates.
USED BY: backend/app/main.py, frontend/src/pages/OrdersPage.tsx
═══════════════════════════════════════════════════════════════════
"""

import csv
import io
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy import asc, desc
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import (
    get_current_user,
    record_audit_log,
    require_roles,
)
from backend.app.models.order import PurchaseOrder
from backend.app.models.risk import RiskAssessment
from backend.app.models.supplier import Supplier
from backend.app.models.user import User
from backend.app.schemas import OrderCreate, OrderResponse, OrderStatusTransition, OrderUpdate
from backend.app.services.ml_service import DeliveryDelayPredictor, clear_ml_cache

router = APIRouter(prefix="/orders", tags=["Purchase Orders"])

get_viewer_user = require_roles(["OWNER", "MANAGER", "DATA_ANALYST"])
get_manager_or_owner = require_roles(["OWNER", "MANAGER"])

WORKER_ALLOWED_TARGET_STATUSES = {"In Transit", "Delivered", "Delayed"}
ORDER_STATUS_TRANSITIONS = {
    "Draft": {"Pending Approval", "Cancelled"},
    "Pending Approval": {"Cancelled"},  # Approval and rejection use dedicated audited actions.
    "Approved": {"In Transit", "Delayed", "Cancelled"},
    "In Transit": {"Delivered", "Delayed", "Cancelled"},
    "Delayed": {"In Transit", "Delivered", "Cancelled"},
    "Delivered": set(),
    "Rejected": set(),
    "Cancelled": set(),
}
VALID_ORDER_STATUSES = {
    "Draft", "Pending Approval", "Approved", "In Transit",
    "Delivered", "Delayed", "Rejected", "Cancelled",
}


def _sync_supplier_spend(order: PurchaseOrder, previous_status: str, previous_total: float) -> None:
    """Keep the supplier aggregate aligned with non-draft, non-terminal PO spend."""
    if not order.supplier:
        return
    counted_before = previous_status not in ("Draft", "Cancelled", "Rejected")
    counted_after = order.status not in ("Draft", "Cancelled", "Rejected")
    delta = (order.total_usd if counted_after else 0.0) - (previous_total if counted_before else 0.0)
    order.supplier.spend_usd = max(0.0, (order.supplier.spend_usd or 0.0) + delta)


def _apply_order_filters(
    query,
    status_filter: Optional[str] = None,
    supplier_id: Optional[int] = None,
    commodity: Optional[str] = None,
    search: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
):
    if status_filter:
        query = query.filter(PurchaseOrder.status == status_filter)
    if supplier_id:
        query = query.filter(PurchaseOrder.supplier_id == supplier_id)
    if commodity:
        query = query.filter(PurchaseOrder.commodity == commodity)
    if search:
        like = f"%{search.strip()}%"
        query = query.filter((PurchaseOrder.item_name.ilike(like)) | (PurchaseOrder.commodity.ilike(like)))
    if date_from:
        try:
            dt_from = datetime.fromisoformat(date_from)
            query = query.filter(PurchaseOrder.order_date >= dt_from)
        except ValueError:
            pass
    if date_to:
        try:
            dt_to = datetime.fromisoformat(date_to)
            query = query.filter(PurchaseOrder.order_date <= dt_to)
        except ValueError:
            pass
    return query


def _serialize_order(
    o: PurchaseOrder,
    user_role: str,
    risk_map: dict,
    db: Session,
    include_ml: bool = True,
    model_bundle: Optional[dict] = None,
) -> dict:
    d = o.to_dict()
    if include_ml and o.supplier and o.status in ("Draft", "Pending Approval", "Approved", "In Transit", "Delayed"):
        tier_num = 1 if "1" in o.supplier.tier else (2 if "2" in o.supplier.tier else 3)
        pred = DeliveryDelayPredictor.predict_delay(
            lead_time_days=o.supplier.lead_time_days,
            delivery_score=o.supplier.delivery_score,
            quality_score=o.supplier.quality_score,
            order_quantity=o.quantity,
            overall_risk=risk_map.get(o.supplier_id, 25.0),
            total_usd=o.total_usd,
            tier_num=tier_num,
            order_month=o.order_date.month if o.order_date else 6,
            model_bundle=model_bundle,
            db=db if model_bundle is None else None,
        )
        d["delay_probability"] = pred["delay_probability"]
        d["delivery_prediction"] = pred["risk_status"]
    elif o.status == "Delivered":
        d["delay_probability"] = 0.0
        d["delivery_prediction"] = "Delivered"
    elif o.status == "Delayed":
        d["delay_probability"] = 1.0
        d["delivery_prediction"] = "Delayed"

    if user_role == "WORKER":
        d["unit_price"] = 0.0
        d["total_usd"] = 0.0
        d["payment_status"] = "Restricted"
    return d


@router.get("", response_model=List[OrderResponse])
def get_purchase_orders(
    status_filter: Optional[str] = Query(None, alias="status"),
    supplier_id: Optional[int] = None,
    commodity: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Returns filtered purchase orders (most recent first, capped by limit)."""
    query = _apply_order_filters(db.query(PurchaseOrder), status_filter, supplier_id, commodity, search)
    orders = query.order_by(PurchaseOrder.order_date.desc()).limit(limit).all()
    risk_map = {r.supplier_id: r.overall_risk_score for r in db.query(RiskAssessment).all()}
    return [_serialize_order(o, current_user.role, risk_map, db, include_ml=False) for o in orders]


@router.get("/paginated")
def get_orders_paginated(
    status_filter: Optional[str] = Query(None, alias="status"),
    supplier_id: Optional[int] = None,
    commodity: Optional[str] = None,
    search: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    sort_by: str = Query("order_date"),
    sort_dir: str = Query("desc", pattern="^(asc|desc)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(15, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Paginated, filterable, sortable purchase orders with ML delay predictions."""
    query = _apply_order_filters(
        db.query(PurchaseOrder), status_filter, supplier_id, commodity, search, date_from, date_to
    )
    sort_cols = {
        "id": PurchaseOrder.id,
        "order_date": PurchaseOrder.order_date,
        "expected_delivery": PurchaseOrder.expected_delivery,
        "quantity": PurchaseOrder.quantity,
        "total_usd": PurchaseOrder.total_usd,
        "status": PurchaseOrder.status,
        "commodity": PurchaseOrder.commodity,
    }
    col = sort_cols.get(sort_by, PurchaseOrder.order_date)
    if current_user.role == "WORKER" and sort_by == "total_usd":
        col = PurchaseOrder.order_date
    query = query.order_by(desc(col) if sort_dir == "desc" else asc(col))

    total = query.count()
    orders = query.offset((page - 1) * page_size).limit(page_size).all()
    risk_map = {r.supplier_id: r.overall_risk_score for r in db.query(RiskAssessment).all()}
    model_bundle = None
    if any(o.supplier and o.status in ("Draft", "Pending Approval", "Approved", "In Transit", "Delayed") for o in orders):
        model_bundle = DeliveryDelayPredictor._fit_or_get_model(db)

    return {
        "items": [
            _serialize_order(o, current_user.role, risk_map, db, include_ml=True, model_bundle=model_bundle)
            for o in orders
        ],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, (total + page_size - 1) // page_size),
    }


@router.get("/export")
def export_orders_csv(
    status_filter: Optional[str] = Query(None, alias="status"),
    supplier_id: Optional[int] = None,
    commodity: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_viewer_user),
):
    """Exports filtered purchase orders to CSV."""
    query = _apply_order_filters(
        db.query(PurchaseOrder), status_filter, supplier_id, commodity, None, date_from, date_to
    )
    orders = query.order_by(PurchaseOrder.order_date.desc()).all()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([
        "PO Number", "Supplier", "Commodity", "Item", "Quantity", "Unit Price USD",
        "Total USD", "Status", "Payment Status", "Order Date", "Expected Delivery", "Actual Delivery"
    ])
    for o in orders:
        d = o.to_dict()
        writer.writerow([
            d["po_number"], d["supplier_name"] or o.supplier_id, d["commodity"],
            o.item_name, o.quantity, d["unit_price"], d["total_usd"], o.status,
            d["payment_status"], (d["order_date"] or "")[:10],
            (d["expected_delivery"] or "")[:10], (d["actual_delivery"] or "")[:10],
        ])
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=smartprocure_purchase_orders.csv"},
    )


@router.get("/{order_id}", response_model=OrderResponse)
def get_order_by_id(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = db.query(PurchaseOrder).filter(PurchaseOrder.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    risk_map = {r.supplier_id: r.overall_risk_score for r in db.query(RiskAssessment).all()}
    return _serialize_order(order, current_user.role, risk_map, db, include_ml=True)


@router.post("", response_model=OrderResponse, status_code=status.HTTP_201_CREATED)
def create_purchase_order(
    payload: OrderCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_manager_or_owner),
):
    """Creates a purchase order. RBAC: OWNER or MANAGER."""
    supplier = db.query(Supplier).filter(Supplier.id == payload.supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid supplier ID")

    if payload.status not in ("Draft", "Pending Approval"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid order status: {payload.status}")

    unit_price = payload.unit_price if (payload.unit_price and payload.unit_price > 0) else round(payload.total_usd / max(1, payload.quantity), 2)
    total_usd = payload.total_usd if payload.total_usd > 0 else round(unit_price * payload.quantity, 2)

    expected_dt = None
    if payload.expected_delivery:
        try:
            expected_dt = datetime.fromisoformat(payload.expected_delivery)
        except ValueError:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid expected_delivery date format")

    new_order = PurchaseOrder(
        supplier_id=payload.supplier_id,
        item_name=payload.item_name.strip(),
        commodity=payload.commodity or supplier.commodity or "General",
        quantity=payload.quantity,
        unit_price=unit_price,
        total_usd=total_usd,
        status=payload.status,
        payment_status=payload.payment_status or "Pending",
        order_date=datetime.now(timezone.utc),
        expected_delivery=expected_dt,
        notes=payload.notes,
    )
    db.add(new_order)
    if payload.status not in ("Draft", "Cancelled", "Rejected"):
        supplier.spend_usd += total_usd

    db.flush()
    record_audit_log(
        db,
        action="ORDER_CREATED",
        entity_type="order",
        entity_id=str(new_order.id),
        details=f"Created PO-{new_order.id:05d} (${total_usd:,.2f}) for {supplier.name}",
        user=current_user,
        request=request,
    )
    db.commit()
    db.refresh(new_order)
    clear_ml_cache()
    risk_map = {r.supplier_id: r.overall_risk_score for r in db.query(RiskAssessment).all()}
    return _serialize_order(new_order, current_user.role, risk_map, db, include_ml=True)


@router.put("/{order_id}", response_model=OrderResponse)
def update_purchase_order(
    order_id: int,
    payload: OrderUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_manager_or_owner),
):
    """Updates permitted purchase order fields. RBAC: OWNER or MANAGER."""
    order = db.query(PurchaseOrder).filter(PurchaseOrder.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    update_data = payload.model_dump(exclude_unset=True)
    if update_data.get("status", order.status) != order.status:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Change purchase-order status through the approval or status-transition actions.",
        )
    previous_status = order.status
    previous_total = order.total_usd
    for field, value in update_data.items():
        if field == "status":
            continue
        if field in ("expected_delivery", "actual_delivery") and value:
            setattr(order, field, datetime.fromisoformat(value))
        else:
            setattr(order, field, value)

    if "total_usd" in update_data and "unit_price" not in update_data:
        order.unit_price = round(order.total_usd / max(1, order.quantity), 2)
    elif "quantity" in update_data or "unit_price" in update_data:
        order.total_usd = round(order.quantity * order.unit_price, 2)
    _sync_supplier_spend(order, previous_status, previous_total)

    record_audit_log(
        db,
        action="ORDER_UPDATED",
        entity_type="order",
        entity_id=str(order.id),
        details=f"Updated PO-{order.id:05d}: {list(update_data.keys())}",
        user=current_user,
        request=request,
    )
    db.commit()
    db.refresh(order)
    clear_ml_cache()
    risk_map = {r.supplier_id: r.overall_risk_score for r in db.query(RiskAssessment).all()}
    return _serialize_order(order, current_user.role, risk_map, db, include_ml=True)


@router.post("/{order_id}/approve", response_model=OrderResponse)
def approve_purchase_order(
    order_id: int,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_manager_or_owner),
):
    """Approves a Pending Approval or Draft purchase order. RBAC: OWNER or MANAGER."""
    order = db.query(PurchaseOrder).filter(PurchaseOrder.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    if order.status != "Pending Approval":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Order in status '{order.status}' cannot be approved.")

    order.status = "Approved"
    order.approved_by = current_user.id
    order.approved_at = datetime.now(timezone.utc)
    record_audit_log(
        db,
        action="ORDER_APPROVED",
        entity_type="order",
        entity_id=str(order.id),
        details=f"Approved PO-{order.id:05d}",
        user=current_user,
        request=request,
    )
    db.commit()
    db.refresh(order)
    clear_ml_cache()
    return order.to_dict()


@router.post("/{order_id}/reject", response_model=OrderResponse)
def reject_purchase_order(
    order_id: int,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_manager_or_owner),
):
    """Rejects a Pending Approval purchase order. RBAC: OWNER or MANAGER."""
    order = db.query(PurchaseOrder).filter(PurchaseOrder.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    if order.status != "Pending Approval":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Order in status '{order.status}' cannot be rejected.")

    order.status = "Rejected"
    order.approved_by = current_user.id
    order.approved_at = datetime.now(timezone.utc)
    _sync_supplier_spend(order, "Pending Approval", order.total_usd)
    record_audit_log(
        db,
        action="ORDER_REJECTED",
        entity_type="order",
        entity_id=str(order.id),
        details=f"Rejected PO-{order.id:05d}",
        user=current_user,
        request=request,
    )
    db.commit()
    db.refresh(order)
    clear_ml_cache()
    return order.to_dict()


@router.post("/{order_id}/cancel", response_model=OrderResponse)
def cancel_purchase_order(
    order_id: int,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_manager_or_owner),
):
    """Cancels an unshipped purchase order. RBAC: OWNER or MANAGER."""
    order = db.query(PurchaseOrder).filter(PurchaseOrder.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")
    if order.status in ("Delivered", "Cancelled", "Rejected"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Cannot cancel order in status '{order.status}'.")

    previous_status = order.status
    order.status = "Cancelled"
    order.payment_status = "Refunded"
    _sync_supplier_spend(order, previous_status, order.total_usd)
    record_audit_log(
        db,
        action="ORDER_CANCELLED",
        entity_type="order",
        entity_id=str(order.id),
        details=f"Cancelled PO-{order.id:05d}",
        user=current_user,
        request=request,
    )
    db.commit()
    db.refresh(order)
    clear_ml_cache()
    return order.to_dict()


@router.patch("/{order_id}/status", response_model=OrderResponse)
def transition_order_status(
    order_id: int,
    payload: OrderStatusTransition,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Transitions purchase order status while enforcing backend RBAC:
    - DATA_ANALYST: Forbidden (403)
    - WORKER: May update operational logistics statuses (In Transit, Delivered, Delayed) on Approved/In Transit orders ONLY.
    - MANAGER / OWNER: May transition workflow statuses across full lifecycle.
    """
    if current_user.role == "DATA_ANALYST":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Data Analysts have read-only access to orders.")

    if payload.status not in VALID_ORDER_STATUSES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid status: {payload.status}")

    order = db.query(PurchaseOrder).filter(PurchaseOrder.id == order_id).first()
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Order not found")

    if payload.status not in ORDER_STATUS_TRANSITIONS.get(order.status, set()):
        allowed = ", ".join(sorted(ORDER_STATUS_TRANSITIONS.get(order.status, set()))) or "none (terminal status)"
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot transition order from '{order.status}' to '{payload.status}'. Allowed next statuses: {allowed}.",
        )

    if current_user.role == "WORKER":
        if payload.status not in WORKER_ALLOWED_TARGET_STATUSES:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Workers may only update operational transit/delivery statuses ({', '.join(sorted(WORKER_ALLOWED_TARGET_STATUSES))}).",
            )
        if order.status not in ("Approved", "In Transit", "Delayed"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Workers can only update orders that are Approved or In Transit (current: {order.status}).",
            )

    previous_status = order.status
    order.status = payload.status
    _sync_supplier_spend(order, previous_status, order.total_usd)
    if payload.status == "Delivered":
        order.actual_delivery = (
            datetime.fromisoformat(payload.actual_delivery) if payload.actual_delivery else datetime.now(timezone.utc)
        )
        order.payment_status = "Paid"
    if payload.notes:
        order.notes = payload.notes

    record_audit_log(
        db,
        action="ORDER_STATUS_UPDATED",
        entity_type="order",
        entity_id=str(order.id),
        details=f"PO-{order.id:05d} transitioned to {payload.status}",
        user=current_user,
        request=request,
    )
    db.commit()
    db.refresh(order)
    clear_ml_cache()
    risk_map = {r.supplier_id: r.overall_risk_score for r in db.query(RiskAssessment).all()}
    return _serialize_order(order, current_user.role, risk_map, db, include_ml=False)
