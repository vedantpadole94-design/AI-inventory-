"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/analytics.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Enterprise Analytics, KPIs, and Risk Matrix API router
WHY: Computes high-level aggregated intelligence, spend breakdowns,
     risk matrices, and quality scorecards with RBAC role filtering.
USED BY: backend/app/main.py, frontend/src/pages/DashboardPage.tsx,
         frontend/src/pages/AnalyticsPage.tsx, frontend/src/pages/RiskPage.tsx
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Imports and Router Setup
# ═══════════════════════════════════════════════════════════════════

from typing import Dict, List, Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.core.database import get_db
from app.core.security import get_current_user, require_roles
from app.models.user import User
from app.models.supplier import Supplier
from app.models.order import PurchaseOrder
from app.models.inventory import Inventory
from app.models.risk import RiskAssessment
from app.models.market import MarketPrice

router = APIRouter(prefix="/analytics", tags=["Analytics & KPIs"])

# Non-worker role check for deep financial analytics
get_analyst_or_above = require_roles(["OWNER", "MANAGER", "DATA_ANALYST"])


# ═══════════════════════════════════════════════════════════════════
# SECTION: KPIs & Summary Metrics
# ═══════════════════════════════════════════════════════════════════

@router.get("/kpis")
def get_dashboard_kpis(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Returns role-aware dashboard KPI cards.
    If current_user is WORKER, returns ONLY warehouse stock KPIs.
    If DATA_ANALYST, MANAGER, or OWNER, returns full financial & vendor metrics.
    """
    total_skus = db.query(Inventory).count()
    low_stock = db.query(Inventory).filter(Inventory.stock_level <= Inventory.reorder_point).count()
    total_stock_units = db.query(func.sum(Inventory.stock_level)).scalar() or 0

    if current_user.role == "WORKER":
        return {
            "role": "WORKER",
            "kpis": [
                {
                    "id": "total_skus",
                    "label": "Total Tracked SKUs",
                    "value": total_skus,
                    "change": "+4 this month",
                    "trend": "up",
                    "category": "inventory"
                },
                {
                    "id": "low_stock_alerts",
                    "label": "Reorder Alerts",
                    "value": low_stock,
                    "change": "-2 since yesterday",
                    "trend": "down",
                    "alert": low_stock > 0,
                    "category": "inventory"
                },
                {
                    "id": "total_units",
                    "label": "Physical Stock Units",
                    "value": total_stock_units,
                    "change": "+8.4% vs last week",
                    "trend": "up",
                    "category": "inventory"
                }
            ]
        }

    # Full enterprise analytics for Analyst, Manager, Owner
    total_suppliers = db.query(Supplier).count()
    total_spend = db.query(func.sum(Supplier.spend_usd)).scalar() or 0.0
    avg_quality = db.query(func.avg(Supplier.quality_score)).scalar() or 0.0
    avg_delivery = db.query(func.avg(Supplier.delivery_score)).scalar() or 0.0
    active_orders = db.query(PurchaseOrder).filter(PurchaseOrder.status.in_(["Pending", "Processing", "Shipped"])).count()

    return {
        "role": current_user.role,
        "kpis": [
            {
                "id": "total_spend",
                "label": "Total Procurement Spend",
                "value": round(total_spend, 2),
                "prefix": "$",
                "suffix": " USD",
                "change": "+12.4% vs last quarter",
                "trend": "up",
                "category": "financial"
            },
            {
                "id": "total_suppliers",
                "label": "Active Tiered Suppliers",
                "value": total_suppliers,
                "change": "+2 onboarded",
                "trend": "up",
                "category": "suppliers"
            },
            {
                "id": "avg_quality",
                "label": "Avg Quality Index",
                "value": round(avg_quality, 1),
                "suffix": "%",
                "change": "+1.2% quality yield",
                "trend": "up",
                "category": "performance"
            },
            {
                "id": "avg_delivery",
                "label": "On-Time Delivery Rate",
                "value": round(avg_delivery, 1),
                "suffix": "%",
                "change": "+0.8% SLA adherence",
                "trend": "up",
                "category": "performance"
            },
            {
                "id": "active_orders",
                "label": "In-Flight Purchase Orders",
                "value": active_orders,
                "change": "5 arriving this week",
                "trend": "up",
                "category": "operations"
            },
            {
                "id": "low_stock_alerts",
                "label": "Critical Inventory Alerts",
                "value": low_stock,
                "change": "Immediate reorder required",
                "trend": "down",
                "alert": low_stock > 0,
                "category": "inventory"
            }
        ]
    }


# ═══════════════════════════════════════════════════════════════════
# SECTION: Chart Datasets (Restricted to Analyst, Manager, Owner)
# ═══════════════════════════════════════════════════════════════════

@router.get("/spend-by-tier")
def get_spend_by_tier(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above)
):
    """Spend aggregated by supplier tier (Tier 1, Tier 2, etc.)."""
    records = db.query(
        Supplier.tier,
        func.sum(Supplier.spend_usd).label("spend")
    ).group_by(Supplier.tier).all()

    return [{"tier": r[0], "spend": round(float(r[1] or 0), 2)} for r in records]


@router.get("/spend-by-industry")
def get_spend_by_industry(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above)
):
    """Spend aggregated by vendor industry classification."""
    records = db.query(
        Supplier.industry,
        func.sum(Supplier.spend_usd).label("spend")
    ).group_by(Supplier.industry).all()

    return [{"industry": r[0], "spend": round(float(r[1] or 0), 2)} for r in records]


@router.get("/supplier-scorecards")
def get_supplier_scorecards(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above)
):
    """Quality vs Delivery metrics for performance scatter/bar charts."""
    suppliers = db.query(Supplier).all()
    return [
        {
            "name": s.name,
            "quality": s.quality_score,
            "delivery": s.delivery_score,
            "tier": s.tier,
            "spend": s.spend_usd,
            "risk": s.risk_level
        }
        for s in suppliers
    ]


@router.get("/risk-matrix")
def get_risk_matrix(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above)
):
    """
    Returns suppliers mapped across Financial, Operational, and Geopolitical risk.
    """
    assessments = db.query(RiskAssessment).all()
    matrix = []
    for a in assessments:
        matrix.append({
            "supplier_id": a.supplier_id,
            "supplier_name": a.supplier.name if a.supplier else "Unknown",
            "industry": a.supplier.industry if a.supplier else "N/A",
            "tier": a.supplier.tier if a.supplier else "N/A",
            "financial_risk": a.financial_risk,
            "operational_risk": a.operational_risk,
            "geopolitical_risk": a.geopolitical_risk,
            "overall_risk_score": a.overall_risk_score,
            "mitigation_plan": a.mitigation_plan
        })
    return matrix


@router.get("/commodity-prices")
def get_commodity_prices(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above)
):
    """Global commodity market spot rates."""
    prices = db.query(MarketPrice).order_by(MarketPrice.date.desc()).all()
    return [p.to_dict() for p in prices]
