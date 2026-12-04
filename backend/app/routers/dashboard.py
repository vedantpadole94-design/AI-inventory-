"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/dashboard.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Executive Dashboard Aggregation Router (/api/dashboard)
WHY: Delivers all live KPIs, 6 charts, top/high-risk suppliers, recent orders,
     audit activities, critical inventory alerts, and grounded AI insights.
USED BY: backend/app/main.py, frontend/src/pages/DashboardPage.tsx
═══════════════════════════════════════════════════════════════════
"""

from datetime import datetime, timedelta, timezone
from typing import Optional
import pandas as pd
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import get_current_user
from backend.app.models.audit_log import AuditLog
from backend.app.models.inventory import Inventory
from backend.app.models.inventory_movement import InventoryMovement
from backend.app.models.order import PurchaseOrder
from backend.app.models.risk import RiskAssessment
from backend.app.models.supplier import Supplier
from backend.app.models.user import User
from backend.app.services.ml_service import DeliveryDelayPredictor, SupplierPerformanceScorer

router = APIRouter(prefix="/dashboard", tags=["Executive Dashboard"])


def _cutoff_for_range(date_range: str) -> Optional[datetime]:
    now = datetime.now(timezone.utc)
    mapping = {
        "30d": now - timedelta(days=30),
        "90d": now - timedelta(days=90),
        "6m": now - timedelta(days=180),
        "1y": now - timedelta(days=365),
        "ytd": datetime(now.year, 1, 1, tzinfo=timezone.utc),
    }
    return mapping.get(date_range)


@router.get("/summary")
def get_dashboard_summary(
    date_range: str = Query("1y", pattern="^(30d|90d|6m|1y|ytd|all)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Returns comprehensive role-aware dashboard metrics, charts, and alerts.
    """
    inv_items = db.query(Inventory).all()
    critical_alerts = [
        i.to_dict() for i in inv_items if i.stock_level <= i.reorder_point
    ]
    critical_alerts.sort(key=lambda x: x["stock_level"] - x["reorder_point"])

    recent_movements = [
        m.to_dict() for m in db.query(InventoryMovement).order_by(InventoryMovement.created_at.desc()).limit(8).all()
    ]

    if current_user.role == "WORKER":
        active_orders_count = db.query(PurchaseOrder).filter(
            PurchaseOrder.status.in_(["Approved", "In Transit", "Delayed"])
        ).count()
        total_units = sum(i.stock_level for i in inv_items)
        return {
            "role": "WORKER",
            "date_range": date_range,
            "is_synthetic_data": True,
            "kpis": {
                "total_materials": len(inv_items),
                "low_stock_materials": len(critical_alerts),
                "out_of_stock_materials": sum(1 for i in inv_items if i.stock_level <= 0),
                "total_stock_units": total_units,
                "active_inbound_shipments": active_orders_count,
            },
            "critical_inventory_alerts": critical_alerts[:8],
            "recent_movements": recent_movements,
        }

    cutoff = _cutoff_for_range(date_range)
    suppliers = db.query(Supplier).all()
    orders_q = db.query(PurchaseOrder)
    if cutoff:
        orders_q = orders_q.filter(PurchaseOrder.order_date >= cutoff.replace(tzinfo=None))
    orders = orders_q.all()

    total_suppliers = len(suppliers)
    active_suppliers = sum(1 for s in suppliers if s.status == "Active")
    high_risk_suppliers = sum(1 for s in suppliers if s.risk_level in ("High", "Critical"))

    total_orders = len(orders)
    pending_orders = sum(1 for o in orders if o.status in ("Draft", "Pending Approval", "Approved", "In Transit", "Pending", "Processing", "Shipped"))
    completed_orders = sum(1 for o in orders if o.status == "Delivered")

    valid_orders = [o for o in orders if o.status not in ("Cancelled", "Rejected")]
    total_spend = round(sum(o.total_usd for o in valid_orders), 2)

    # YTD spend
    ytd_start = datetime(datetime.now(timezone.utc).year, 1, 1)
    all_orders_ytd = db.query(PurchaseOrder).filter(PurchaseOrder.order_date >= ytd_start).all()
    ytd_spend = round(sum(o.total_usd for o in all_orders_ytd if o.status not in ("Cancelled", "Rejected")), 2)

    # On-time vs delayed over completed/delayed orders in range
    delivered_or_delayed = [o for o in orders if o.status in ("Delivered", "Delayed")]
    delayed_count = sum(
        1 for o in delivered_or_delayed
        if o.status == "Delayed" or (
            o.actual_delivery and o.expected_delivery and o.actual_delivery > o.expected_delivery
        )
    )
    ontime_count = max(0, len(delivered_or_delayed) - delayed_count)
    ontime_rate = round((ontime_count / len(delivered_or_delayed)) * 100.0, 1) if delivered_or_delayed else 90.0

    # ML predicted delayed active orders
    delay_scored = DeliveryDelayPredictor.score_active_orders(db, limit=10)
    predicted_delayed_orders = delay_scored["high_risk_count"]

    # Charts via Pandas
    ord_df = pd.DataFrame([
        {
            "month": o.order_date.strftime("%Y-%m") if o.order_date else "Unknown",
            "commodity": o.commodity or "General",
            "status": o.status,
            "total_usd": o.total_usd,
        }
        for o in orders
    ]) if orders else pd.DataFrame()

    # 1. Monthly spending
    monthly_spend = []
    if not ord_df.empty:
        valid_df = ord_df[~ord_df["status"].isin(["Cancelled", "Rejected"])]
        m_grp = valid_df.groupby("month")["total_usd"].sum().sort_index().tail(12)
        monthly_spend = [{"date": m, "spend": round(float(v), 2)} for m, v in m_grp.items()]

    # 2. Supplier performance comparison (top 8)
    scored_suppliers = SupplierPerformanceScorer.score_suppliers(db)
    supplier_performance_comparison = [
        {
            "name": s["name"][:18],
            "quality": s["components"]["quality_score"],
            "delivery": s["components"]["delivery_score"],
            "composite": s["composite_score"],
        }
        for s in scored_suppliers[:8]
    ]

    # 3. PO status distribution
    po_status_distribution = []
    if not ord_df.empty:
        st_cnt = ord_df["status"].value_counts()
        po_status_distribution = [{"name": str(k), "value": int(v)} for k, v in st_cnt.items()]

    # 4. Procurement spend by commodity (top 8)
    spend_by_commodity = []
    if not ord_df.empty:
        valid_df = ord_df[~ord_df["status"].isin(["Cancelled", "Rejected"])]
        c_grp = valid_df.groupby("commodity")["total_usd"].sum().sort_values(ascending=False).head(8)
        spend_by_commodity = [{"name": str(k), "value": round(float(v), 2)} for k, v in c_grp.items()]

    # 5. Supplier risk distribution
    risk_counts = {"Low": 0, "Medium": 0, "High": 0}
    for s in suppliers:
        lvl = "High" if s.risk_level in ("High", "Critical") else ("Medium" if s.risk_level == "Medium" else "Low")
        risk_counts[lvl] += 1
    supplier_risk_distribution = [{"name": k, "value": v} for k, v in risk_counts.items()]

    # 6. On-time vs Delayed monthly trend
    ontime_vs_delayed = []
    if orders:
        ot_rows = []
        for o in delivered_or_delayed:
            is_del = o.status == "Delayed" or (
                o.actual_delivery and o.expected_delivery and o.actual_delivery > o.expected_delivery
            )
            ot_rows.append({
                "month": o.order_date.strftime("%Y-%m") if o.order_date else "Unknown",
                "ontime": 0 if is_del else 1,
                "delayed": 1 if is_del else 0,
            })
        if ot_rows:
            ot_df = pd.DataFrame(ot_rows).groupby("month")[["ontime", "delayed"]].sum().sort_index().tail(8)
            ontime_vs_delayed = [
                {"month": m, "on_time": int(r["ontime"]), "delayed": int(r["delayed"])}
                for m, r in ot_df.iterrows()
            ]

    # Top performing & highest risk suppliers
    top_performing_suppliers = scored_suppliers[:5]
    latest_risk = {r.supplier_id: r for r in db.query(RiskAssessment).order_by(RiskAssessment.assessment_date.asc()).all()}
    highest_risk_list = []
    for s in suppliers:
        ra = latest_risk.get(s.id)
        if ra:
            highest_risk_list.append({
                "supplier_id": s.id,
                "name": s.name,
                "country_code": s.country_code,
                "industry": s.industry,
                "risk_level": s.risk_level,
                "overall_risk_score": ra.overall_risk_score,
                "delivery_score": s.delivery_score,
            })
    highest_risk_list.sort(key=lambda x: x["overall_risk_score"], reverse=True)

    recent_orders = [
        o.to_dict() for o in db.query(PurchaseOrder).order_by(PurchaseOrder.order_date.desc()).limit(6).all()
    ]
    recent_activities = [
        a.to_dict() for a in db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(8).all()
    ]

    top_comm = spend_by_commodity[0]["name"] if spend_by_commodity else "N/A"
    top_supp_name = top_performing_suppliers[0]["name"] if top_performing_suppliers else "N/A"
    ai_insights = [
        f"{top_comm} accounts for the largest share of procurement spend in the selected window.",
        f"{high_risk_suppliers} suppliers are currently classified High Risk and require dual-sourcing contingency plans.",
        f"ML Delay Predictor flags {predicted_delayed_orders} active orders with >=60% probability of late delivery.",
        f"{len(critical_alerts)} warehouse materials are at or below reorder thresholds ({sum(1 for i in critical_alerts if i['stock_level'] <= 0)} out of stock).",
        f"Top composite vendor is {top_supp_name} with a {top_performing_suppliers[0]['composite_score']}/100 weighted performance score." if top_performing_suppliers else "Supplier scoring ready.",
    ]

    return {
        "role": current_user.role,
        "date_range": date_range,
        "is_synthetic_data": True,
        "kpis": {
            "total_suppliers": total_suppliers,
            "active_suppliers": active_suppliers,
            "total_orders": total_orders,
            "pending_orders": pending_orders,
            "completed_orders": completed_orders,
            "on_time_delivery_rate": ontime_rate,
            "ytd_spend": ytd_spend,
            "period_spend": total_spend,
            "high_risk_suppliers": high_risk_suppliers,
            "low_stock_materials": len(critical_alerts),
            "predicted_delayed_orders": predicted_delayed_orders,
        },
        "charts": {
            "monthly_spend": monthly_spend,
            "supplier_performance_comparison": supplier_performance_comparison,
            "order_status_distribution": po_status_distribution,
            "spend_by_commodity": spend_by_commodity,
            "supplier_risk_distribution": supplier_risk_distribution,
            "ontime_vs_delayed": ontime_vs_delayed,
        },
        "top_performing_suppliers": top_performing_suppliers,
        "highest_risk_suppliers": highest_risk_list[:5],
        "recent_orders": recent_orders,
        "recent_activities": recent_activities,
        "critical_inventory_alerts": critical_alerts[:6],
        "ai_insights": ai_insights,
    }
