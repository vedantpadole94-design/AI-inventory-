"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/analytics.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Enterprise Analytics, KPIs, Comprehensive Breakdown & Risk Matrix Router
WHY: Computes aggregated intelligence, monthly/quarterly comparisons,
     commodity & industry breakdowns, delivery/quality metrics, and inventory summaries.
USED BY: backend/app/main.py, frontend/src/pages/AnalyticsPage.tsx
═══════════════════════════════════════════════════════════════════
"""

from datetime import datetime
from typing import Optional
import pandas as pd
from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import get_current_user, require_roles
from backend.app.models.inventory import Inventory, compute_inventory_status
from backend.app.models.market import MarketPrice
from backend.app.models.order import PurchaseOrder
from backend.app.models.risk import RiskAssessment
from backend.app.models.supplier import Supplier
from backend.app.models.user import User
from backend.app.services.ml_service import SupplierPerformanceScorer

router = APIRouter(prefix="/analytics", tags=["Analytics & KPIs"])
get_analyst_or_above = require_roles(["OWNER", "MANAGER", "DATA_ANALYST"])


@router.get("/kpis")
def get_dashboard_kpis(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Returns role-aware dashboard KPI cards."""
    total_skus = db.query(Inventory).count()
    low_stock = db.query(Inventory).filter(Inventory.stock_level <= Inventory.reorder_point).count()
    total_stock_units = db.query(func.sum(Inventory.stock_level)).scalar() or 0

    if current_user.role == "WORKER":
        return {
            "role": "WORKER",
            "kpis": [
                {"id": "total_skus", "label": "Total Tracked SKUs", "value": total_skus, "change": "Active warehouse catalog", "trend": "up", "category": "inventory"},
                {"id": "low_stock_alerts", "label": "Reorder Alerts", "value": low_stock, "change": "Requires attention", "trend": "down", "alert": low_stock > 0, "category": "inventory"},
                {"id": "total_units", "label": "Physical Stock Units", "value": int(total_stock_units), "change": "Across all bins", "trend": "up", "category": "inventory"},
            ],
        }

    total_suppliers = db.query(Supplier).count()
    total_spend = db.query(func.sum(Supplier.spend_usd)).scalar() or 0.0
    avg_quality = db.query(func.avg(Supplier.quality_score)).scalar() or 0.0
    avg_delivery = db.query(func.avg(Supplier.delivery_score)).scalar() or 0.0
    active_orders = db.query(PurchaseOrder).filter(
        PurchaseOrder.status.in_(["Pending Approval", "Approved", "In Transit", "Pending", "Processing", "Shipped"])
    ).count()

    return {
        "role": current_user.role,
        "kpis": [
            {"id": "total_spend", "label": "Total Procurement Spend", "value": round(total_spend, 2), "prefix": "$", "suffix": " USD", "change": "Active contract volume", "trend": "up", "category": "financial"},
            {"id": "total_suppliers", "label": "Active Tiered Suppliers", "value": total_suppliers, "change": "Global vendor network", "trend": "up", "category": "suppliers"},
            {"id": "avg_quality", "label": "Avg Quality Index", "value": round(avg_quality, 1), "suffix": "%", "change": "Inspection quality yield", "trend": "up", "category": "performance"},
            {"id": "avg_delivery", "label": "On-Time Delivery Rate", "value": round(avg_delivery, 1), "suffix": "%", "change": "SLA adherence", "trend": "up", "category": "performance"},
            {"id": "active_orders", "label": "In-Flight Purchase Orders", "value": active_orders, "change": "Pending or in transit", "trend": "up", "category": "operations"},
            {"id": "low_stock_alerts", "label": "Critical Inventory Alerts", "value": low_stock, "change": "Below reorder threshold", "trend": "down", "alert": low_stock > 0, "category": "inventory"},
        ],
    }


@router.get("/comprehensive")
def get_comprehensive_analytics(
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    commodity: Optional[str] = None,
    industry: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above),
):
    """
    Filtered analytics covering spend, monthly/quarterly comparisons, supplier performance,
    commodity breakdown, delivery/quality metrics, inventory status, and risk summary.
    """
    sup_q = db.query(Supplier)
    if industry:
        sup_q = sup_q.filter(Supplier.industry == industry)
    if commodity:
        sup_q = sup_q.filter(Supplier.commodity == commodity)
    suppliers = sup_q.all()
    supp_ids = {s.id for s in suppliers}

    ord_q = db.query(PurchaseOrder)
    if commodity:
        ord_q = ord_q.filter(PurchaseOrder.commodity == commodity)
    if industry and supp_ids:
        ord_q = ord_q.filter(PurchaseOrder.supplier_id.in_(supp_ids))
    if date_from:
        try:
            ord_q = ord_q.filter(PurchaseOrder.order_date >= datetime.fromisoformat(date_from))
        except ValueError:
            pass
    if date_to:
        try:
            ord_q = ord_q.filter(PurchaseOrder.order_date <= datetime.fromisoformat(date_to))
        except ValueError:
            pass
    orders = ord_q.all()

    valid_orders = [o for o in orders if o.status not in ("Cancelled", "Rejected")]
    total_spend = round(sum(o.total_usd for o in valid_orders), 2)
    avg_order_value = round(total_spend / max(1, len(valid_orders)), 2)

    completed = [o for o in orders if o.status in ("Delivered", "Delayed")]
    delayed_cnt = sum(
        1 for o in completed
        if o.status == "Delayed" or (o.actual_delivery and o.expected_delivery and o.actual_delivery > o.expected_delivery)
    )
    ontime_pct = round(((len(completed) - delayed_cnt) / max(1, len(completed))) * 100.0, 1) if completed else 0.0

    # Monthly & Quarterly comparisons
    monthly_comparison = []
    quarterly_comparison = []
    spend_by_commodity = []
    if valid_orders:
        odf = pd.DataFrame([
            {
                "order_date": o.order_date,
                "commodity": o.commodity or "General",
                "total_usd": o.total_usd,
                "quantity": o.quantity,
            }
            for o in valid_orders if o.order_date
        ])
        if not odf.empty:
            odf["dt"] = pd.to_datetime(odf["order_date"])
            odf["month"] = odf["dt"].dt.strftime("%Y-%m")
            odf["quarter"] = odf["dt"].dt.to_period("Q").astype(str)

            m_grp = odf.groupby("month").agg(spend=("total_usd", "sum"), orders=("total_usd", "count")).sort_index().tail(12)
            monthly_comparison = [
                {"period": m, "spend": round(float(r["spend"]), 2), "orders": int(r["orders"])}
                for m, r in m_grp.iterrows()
            ]
            q_grp = odf.groupby("quarter").agg(spend=("total_usd", "sum"), orders=("total_usd", "count")).sort_index().tail(6)
            quarterly_comparison = [
                {"period": q, "spend": round(float(r["spend"]), 2), "orders": int(r["orders"])}
                for q, r in q_grp.iterrows()
            ]
            c_grp = odf.groupby("commodity").agg(spend=("total_usd", "sum"), orders=("total_usd", "count"), units=("quantity", "sum")).sort_values("spend", ascending=False)
            spend_by_commodity = [
                {"name": c, "spend": round(float(r["spend"]), 2), "orders": int(r["orders"]), "units": int(r["units"])}
                for c, r in c_grp.iterrows()
            ]

    # Inventory breakdown
    inv_items = db.query(Inventory).all()
    if commodity:
        inv_items = [i for i in inv_items if (i.commodity or "") == commodity]
    inv_status_counts = {"Healthy": 0, "Low Stock": 0, "Critical": 0, "Out of Stock": 0}
    inv_value = 0.0
    for i in inv_items:
        st = compute_inventory_status(i.stock_level, i.reorder_point)
        inv_status_counts[st] = inv_status_counts.get(st, 0) + 1
        inv_value += i.stock_level * i.unit_price

    # Quality & Performance leaders
    scored = SupplierPerformanceScorer.score_suppliers(db)
    if industry:
        scored = [s for s in scored if s["industry"] == industry]
    if commodity:
        scored = [s for s in scored if s["commodity"] == commodity]

    risk_breakdown = {"Low": 0, "Medium": 0, "High": 0}
    for s in suppliers:
        lvl = "High" if s.risk_level in ("High", "Critical") else ("Medium" if s.risk_level == "Medium" else "Low")
        risk_breakdown[lvl] += 1

    return {
        "is_synthetic_data": True,
        "filters": {"date_from": date_from, "date_to": date_to, "commodity": commodity, "industry": industry},
        "summary": {
            "total_spend": total_spend,
            "total_orders": len(orders),
            "valid_orders": len(valid_orders),
            "avg_order_value": avg_order_value,
            "active_suppliers": len(suppliers),
            "avg_quality_score": round(sum(s.quality_score for s in suppliers) / max(1, len(suppliers)), 1),
            "avg_delivery_score": round(sum(s.delivery_score for s in suppliers) / max(1, len(suppliers)), 1),
            "ontime_delivery_pct": ontime_pct,
            "delayed_orders_count": delayed_cnt,
            "inventory_valuation_usd": round(inv_value, 2),
        },
        "monthly_comparison": monthly_comparison,
        "quarterly_comparison": quarterly_comparison,
        "commodity_analysis": spend_by_commodity,
        "supplier_performance": scored[:15],
        "inventory_analysis": [{"name": k, "value": v} for k, v in inv_status_counts.items()],
        "risk_analysis": [{"name": k, "value": v} for k, v in risk_breakdown.items()],
    }


@router.get("/spend-by-tier")
def get_spend_by_tier(db: Session = Depends(get_db), current_user: User = Depends(get_analyst_or_above)):
    records = db.query(Supplier.tier, func.sum(Supplier.spend_usd).label("spend")).group_by(Supplier.tier).all()
    return [{"tier": r[0], "spend": round(float(r[1] or 0), 2)} for r in records]


@router.get("/spend-by-industry")
def get_spend_by_industry(db: Session = Depends(get_db), current_user: User = Depends(get_analyst_or_above)):
    records = db.query(Supplier.industry, func.sum(Supplier.spend_usd).label("spend")).group_by(Supplier.industry).all()
    return [{"industry": r[0], "spend": round(float(r[1] or 0), 2)} for r in records]


@router.get("/supplier-scorecards")
def get_supplier_scorecards(db: Session = Depends(get_db), current_user: User = Depends(get_analyst_or_above)):
    suppliers = db.query(Supplier).order_by(Supplier.spend_usd.desc()).limit(25).all()
    return [
        {
            "name": s.name,
            "quality": s.quality_score,
            "delivery": s.delivery_score,
            "tier": s.tier,
            "spend": s.spend_usd,
            "risk": s.risk_level,
        }
        for s in suppliers
    ]


@router.get("/risk-matrix")
def get_risk_matrix(db: Session = Depends(get_db), current_user: User = Depends(get_analyst_or_above)):
    assessments = db.query(RiskAssessment).order_by(RiskAssessment.assessment_date.desc()).limit(220).all()
    seen = set()
    matrix = []
    for a in assessments:
        if a.supplier_id in seen:
            continue
        seen.add(a.supplier_id)
        matrix.append({
            "id": a.id,
            "supplier_id": a.supplier_id,
            "supplier_name": a.supplier.name if a.supplier else "Unknown",
            "industry": a.supplier.industry if a.supplier else "N/A",
            "tier": a.supplier.tier if a.supplier else "N/A",
            "financial_risk": a.financial_risk,
            "operational_risk": a.operational_risk,
            "geopolitical_risk": a.geopolitical_risk,
            "overall_risk_score": a.overall_risk_score,
            "mitigation_plan": a.mitigation_plan,
        })
    return matrix


@router.get("/commodity-prices")
def get_commodity_prices(db: Session = Depends(get_db), current_user: User = Depends(get_analyst_or_above)):
    prices = db.query(MarketPrice).order_by(MarketPrice.date.desc()).limit(15).all()
    return [p.to_dict() for p in prices]
