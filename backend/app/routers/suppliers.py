"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/suppliers.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Suppliers API router with Pagination, Detail Analytics, Export & RBAC
WHY: Manages vendor directory, performance scoring, risk context, and
     enforces backend RBAC (OWNER/MANAGER manage; DATA_ANALYST read-only;
     WORKER operational info only; DELETE is OWNER only).
USED BY: backend/app/main.py, frontend/src/pages/SuppliersPage.tsx
═══════════════════════════════════════════════════════════════════
"""

import csv
import io
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import StreamingResponse
from sqlalchemy import asc, desc
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import (
    get_current_owner,
    get_current_user,
    record_audit_log,
    require_roles,
)
from backend.app.models.order import PurchaseOrder
from backend.app.models.performance import SupplierPerformance
from backend.app.models.risk import RiskAssessment
from backend.app.models.supplier import Supplier
from backend.app.models.user import User
from backend.app.schemas import SupplierCreate, SupplierResponse, SupplierUpdate
from backend.app.services.ml_service import (
    SupplierPerformanceScorer,
    SupplierRiskPredictor,
    clear_ml_cache,
)

router = APIRouter(prefix="/suppliers", tags=["Suppliers"])

get_viewer_user = require_roles(["OWNER", "MANAGER", "DATA_ANALYST"])
get_manager_or_owner = require_roles(["OWNER", "MANAGER"])


def _apply_supplier_filters(
    query,
    search: Optional[str] = None,
    country_code: Optional[str] = None,
    industry: Optional[str] = None,
    tier: Optional[str] = None,
    risk_level: Optional[str] = None,
    status_filter: Optional[str] = None,
):
    if search:
        like = f"%{search.strip()}%"
        query = query.filter((Supplier.name.ilike(like)) | (Supplier.commodity.ilike(like)))
    if country_code:
        query = query.filter(Supplier.country_code == country_code.upper())
    if industry:
        query = query.filter(Supplier.industry == industry)
    if tier:
        query = query.filter(Supplier.tier == tier)
    if risk_level:
        query = query.filter(Supplier.risk_level == risk_level)
    if status_filter:
        query = query.filter(Supplier.status == status_filter)
    return query


@router.get("", response_model=List[SupplierResponse])
def get_all_suppliers(
    search: Optional[str] = None,
    country_code: Optional[str] = None,
    industry: Optional[str] = None,
    tier: Optional[str] = None,
    risk_level: Optional[str] = None,
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_viewer_user),
):
    """
    Returns filtered supplier directory.
    WORKER receives non-financial operational directory fields (spend_usd masked to 0).
    """
    query = _apply_supplier_filters(
        db.query(Supplier), search, country_code, industry, tier, risk_level, status_filter
    )
    suppliers = query.order_by(Supplier.name.asc()).all()
    rows = []
    for s in suppliers:
        d = s.to_dict()
        if current_user.role == "WORKER":
            d["spend_usd"] = 0.0
        rows.append(d)
    return rows


@router.get("/paginated")
def get_suppliers_paginated(
    search: Optional[str] = None,
    country_code: Optional[str] = None,
    industry: Optional[str] = None,
    tier: Optional[str] = None,
    risk_level: Optional[str] = None,
    status_filter: Optional[str] = None,
    sort_by: str = Query("spend_usd"),
    sort_dir: str = Query("desc", pattern="^(asc|desc)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(15, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_viewer_user),
):
    """Paginated, filterable, sortable supplier directory."""
    query = _apply_supplier_filters(
        db.query(Supplier), search, country_code, industry, tier, risk_level, status_filter
    )
    sort_cols = {
        "name": Supplier.name,
        "country_code": Supplier.country_code,
        "tier": Supplier.tier,
        "quality_score": Supplier.quality_score,
        "delivery_score": Supplier.delivery_score,
        "lead_time_days": Supplier.lead_time_days,
        "spend_usd": Supplier.spend_usd,
        "risk_level": Supplier.risk_level,
        "status": Supplier.status,
    }
    col = sort_cols.get(sort_by, Supplier.spend_usd)
    if current_user.role == "WORKER" and sort_by == "spend_usd":
        col = Supplier.name
    query = query.order_by(desc(col) if sort_dir == "desc" else asc(col))

    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()
    serialized = []
    for s in items:
        d = s.to_dict()
        if current_user.role == "WORKER":
            d["spend_usd"] = 0.0
        serialized.append(d)

    return {
        "items": serialized,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, (total + page_size - 1) // page_size),
    }


@router.get("/export")
def export_suppliers_csv(
    search: Optional[str] = None,
    country_code: Optional[str] = None,
    industry: Optional[str] = None,
    tier: Optional[str] = None,
    risk_level: Optional[str] = None,
    status_filter: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_viewer_user),
):
    """Exports filtered suppliers to CSV."""
    query = _apply_supplier_filters(
        db.query(Supplier), search, country_code, industry, tier, risk_level, status_filter
    )
    suppliers = query.order_by(Supplier.id.asc()).all()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([
        "Supplier ID", "Name", "Country", "Industry", "Commodity", "Tier",
        "Quality Score", "Delivery Score", "Lead Time (Days)", "Spend USD", "Risk Level", "Status", "Email"
    ])
    for s in suppliers:
        writer.writerow([
            f"SUP-{s.id:04d}", s.name, s.country_code, s.industry, s.commodity or s.industry,
            s.tier, round(s.quality_score, 1), round(s.delivery_score, 1),
            s.lead_time_days, round(s.spend_usd, 2), s.risk_level, s.status, s.contact_email or "",
        ])
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=smartprocure_suppliers.csv"},
    )


@router.get("/{supplier_id}", response_model=SupplierResponse)
def get_supplier_by_id(
    supplier_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_viewer_user),
):
    supplier = db.query(Supplier).filter(Supplier.id == supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")
    d = supplier.to_dict()
    if current_user.role == "WORKER":
        d["spend_usd"] = 0.0
    return d


@router.get("/{supplier_id}/details")
def get_supplier_details(
    supplier_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_viewer_user),
):
    """
    Returns rich supplier detail profile: component performance score, historical performance
    series, purchase order history, spending trend, risk assessment & reasons, and AI score.
    """
    supplier = db.query(Supplier).filter(Supplier.id == supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")

    orders = (
        db.query(PurchaseOrder)
        .filter(PurchaseOrder.supplier_id == supplier_id)
        .order_by(PurchaseOrder.order_date.desc())
        .all()
    )
    perfs = (
        db.query(SupplierPerformance)
        .filter(SupplierPerformance.supplier_id == supplier_id)
        .order_by(SupplierPerformance.month.asc())
        .all()
    )
    risks = (
        db.query(RiskAssessment)
        .filter(RiskAssessment.supplier_id == supplier_id)
        .order_by(RiskAssessment.assessment_date.asc())
        .all()
    )

    scores = SupplierPerformanceScorer.score_suppliers(db)
    perf_score = next((x for x in scores if x["supplier_id"] == supplier_id), None)

    ml_risk = SupplierRiskPredictor.evaluate_and_predict_all(db)
    risk_pred = next((x for x in ml_risk.get("predictions", []) if x["supplier_id"] == supplier_id), None)

    # Monthly spend trend from POs
    spend_by_month = {}
    for o in orders:
        if o.order_date and o.status not in ("Cancelled", "Rejected"):
            m = o.order_date.strftime("%Y-%m")
            spend_by_month[m] = spend_by_month.get(m, 0.0) + o.total_usd
    spending_trends = [{"month": m, "spend": round(v, 2)} for m, v in sorted(spend_by_month.items())]

    return {
        "supplier": supplier.to_dict(),
        "performance_scorecard": perf_score,
        "risk_prediction": risk_pred,
        "latest_risk_assessment": risks[-1].to_dict() if risks else None,
        "risk_history": [r.to_dict() for r in risks],
        "performance_history": [p.to_dict() for p in perfs],
        "spending_trends": spending_trends,
        "purchase_orders": [o.to_dict() for o in orders[:30]],
        "total_order_count": len(orders),
    }


@router.post("", response_model=SupplierResponse, status_code=status.HTTP_201_CREATED)
def create_supplier(
    payload: SupplierCreate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_manager_or_owner),
):
    """Creates a new supplier record. RBAC: OWNER or MANAGER."""
    if db.query(Supplier).filter(Supplier.name == payload.name.strip()).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="A supplier with this name already exists.")

    supplier = Supplier(**payload.model_dump())
    db.add(supplier)
    db.flush()
    record_audit_log(
        db,
        action="SUPPLIER_CREATED",
        entity_type="supplier",
        entity_id=str(supplier.id),
        details=f"Created supplier {supplier.name}",
        user=current_user,
        request=request,
    )
    db.commit()
    db.refresh(supplier)
    clear_ml_cache()
    return supplier.to_dict()


@router.put("/{supplier_id}", response_model=SupplierResponse)
def update_supplier(
    supplier_id: int,
    payload: SupplierUpdate,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_manager_or_owner),
):
    """Updates a supplier record. RBAC: OWNER or MANAGER."""
    supplier = db.query(Supplier).filter(Supplier.id == supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(supplier, field, value)

    record_audit_log(
        db,
        action="SUPPLIER_UPDATED",
        entity_type="supplier",
        entity_id=str(supplier.id),
        details=f"Updated supplier {supplier.name}: {list(update_data.keys())}",
        user=current_user,
        request=request,
    )
    db.commit()
    db.refresh(supplier)
    clear_ml_cache()
    return supplier.to_dict()


@router.post("/{supplier_id}/deactivate", response_model=SupplierResponse)
def deactivate_supplier(
    supplier_id: int,
    request: Request,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_manager_or_owner),
):
    """Soft-deactivates a supplier. RBAC: OWNER or MANAGER."""
    supplier = db.query(Supplier).filter(Supplier.id == supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")

    supplier.status = "Inactive"
    record_audit_log(
        db,
        action="SUPPLIER_DEACTIVATED",
        entity_type="supplier",
        entity_id=str(supplier.id),
        details=f"Deactivated supplier {supplier.name}",
        user=current_user,
        request=request,
    )
    db.commit()
    db.refresh(supplier)
    clear_ml_cache()
    return supplier.to_dict()


@router.delete("/{supplier_id}")
def delete_supplier(
    supplier_id: int,
    request: Request,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner),
):
    """Deletes a supplier record permanently. RBAC: OWNER only."""
    supplier = db.query(Supplier).filter(Supplier.id == supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")

    name = supplier.name
    db.delete(supplier)
    record_audit_log(
        db,
        action="SUPPLIER_DELETED",
        entity_type="supplier",
        entity_id=str(supplier_id),
        details=f"Deleted supplier {name}",
        user=current_owner,
        request=request,
    )
    db.commit()
    clear_ml_cache()
    return {"message": "Supplier deleted successfully", "id": supplier_id}
