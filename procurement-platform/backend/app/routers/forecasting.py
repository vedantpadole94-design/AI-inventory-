"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/forecasting.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Machine Learning Predictions & Forecasting API router
WHY: Exposes interactive predictive endpoints for delivery delay forecasts,
     Monte Carlo commodity price trends, K-Means supplier clustering,
     Isolation Forest anomaly detection, and EOQ safety stock optimization.
USED BY: backend/app/main.py, frontend/src/pages/ForecastingPage.tsx
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Imports and Router Setup
# ═══════════════════════════════════════════════════════════════════

from typing import List, Optional
from fastapi import APIRouter, Depends, Query, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import require_roles
from app.models.user import User
from app.models.supplier import Supplier
from app.models.order import PurchaseOrder
from app.models.inventory import Inventory
from app.models.market import MarketPrice
from app.services.ml_service import (
    DeliveryDelayPredictor,
    CommodityPriceForecaster,
    ComprehensiveRiskScorer,
    ProcurementAnomalyDetector,
    SupplierClusteringModel,
    InventoryOptimizationEngine,
    CostOptimizationEngine
)

router = APIRouter(prefix="/forecasting", tags=["ML Forecasting & Optimization"])

# Restricted to DATA_ANALYST, MANAGER, OWNER (WORKER excluded)
get_analyst_or_above = require_roles(["OWNER", "MANAGER", "DATA_ANALYST"])


# ═══════════════════════════════════════════════════════════════════
# SECTION: Request Schemas
# ═══════════════════════════════════════════════════════════════════

class DelayPredictionRequest(BaseModel):
    lead_time_days: int = 14
    delivery_score: float = 90.0
    quality_score: float = 90.0
    order_quantity: int = 250
    overall_risk: float = 25.0


# ═══════════════════════════════════════════════════════════════════
# SECTION: Endpoints
# ═══════════════════════════════════════════════════════════════════

@router.post("/delivery-delay")
def predict_delivery_delay(
    payload: DelayPredictionRequest,
    current_user: User = Depends(get_analyst_or_above)
):
    """
    ML Model 1: Predicts expected shipment delay and probability.
    """
    return DeliveryDelayPredictor.predict_delay(
        lead_time_days=payload.lead_time_days,
        delivery_score=payload.delivery_score,
        quality_score=payload.quality_score,
        order_quantity=payload.order_quantity,
        overall_risk=payload.overall_risk
    )


@router.get("/commodity-trend")
def forecast_commodity_trend(
    commodity: str = Query("Lithium Carbonate", description="Target commodity"),
    horizon: int = Query(30, description="Forecast horizon in days (14 to 90)"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above)
):
    """
    ML Model 2: Generates 30-90 day price trajectory with 95% confidence bands.
    """
    latest_record = db.query(MarketPrice).filter(
        MarketPrice.commodity.ilike(f"%{commodity[:6]}%")
    ).first()

    base_price = latest_record.price_usd if latest_record else 18500.0
    trend_pct = latest_record.change_pct if latest_record else 2.5

    forecast_points = CommodityPriceForecaster.forecast_prices(
        commodity=commodity,
        current_price=base_price,
        historical_trend_pct=trend_pct,
        horizon_days=min(90, max(7, horizon))
    )

    return {
        "commodity": commodity,
        "current_price": base_price,
        "unit": latest_record.unit if latest_record else "USD/MT",
        "forecast": forecast_points
    }


@router.get("/order-anomalies")
def detect_order_anomalies(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above)
):
    """
    ML Model 4: Isolation Forest unsupervised detection of irregular orders.
    """
    orders = db.query(PurchaseOrder).all()
    order_dicts = [o.to_dict() for o in orders]
    analyzed = ProcurementAnomalyDetector.detect_order_anomalies(order_dicts)
    return analyzed


@router.get("/supplier-clusters")
def get_supplier_clusters(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above)
):
    """
    ML Model 5: K-Means clustering of suppliers into strategic tiers.
    """
    suppliers = db.query(Supplier).all()
    supplier_dicts = [s.to_dict() for s in suppliers]
    clustered = SupplierClusteringModel.cluster_suppliers(supplier_dicts)
    return clustered


@router.get("/inventory-rop")
def calculate_inventory_rop(
    item_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above)
):
    """
    ML Model 6: EOQ Safety stock & dynamic Reorder Point (ROP) calculation.
    """
    if item_id:
        item = db.query(Inventory).filter(Inventory.id == item_id).first()
        if not item:
            raise HTTPException(status_code=404, detail="Item not found")
        avg_demand = max(2.0, item.stock_level / 45.0)
        lead_time = 14
        result = InventoryOptimizationEngine.calculate_rop(avg_demand, lead_time)
        return {**result, "item_name": item.item_name, "current_stock": item.stock_level}

    # Aggregate ROP overview
    items = db.query(Inventory).all()
    summaries = []
    for itm in items:
        avg_demand = max(1.5, itm.stock_level / 40.0)
        rop_calc = InventoryOptimizationEngine.calculate_rop(avg_demand, lead_time_days=14)
        summaries.append({
            "id": itm.id,
            "item_name": itm.item_name,
            "current_stock": itm.stock_level,
            "reorder_point": rop_calc["reorder_point"],
            "safety_stock": rop_calc["safety_stock"],
            "status": "Adequate" if itm.stock_level > rop_calc["reorder_point"] else "Reorder Alert"
        })

    return summaries


@router.get("/bundle-savings")
def get_bundle_savings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above)
):
    """
    ML Model 7: Multi-vendor consolidation & volume rebate optimization.
    """
    orders = db.query(PurchaseOrder).all()
    order_dicts = [o.to_dict() for o in orders]
    savings = CostOptimizationEngine.identify_bundle_savings(order_dicts)
    return savings
