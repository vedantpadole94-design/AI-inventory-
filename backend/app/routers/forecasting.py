"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/forecasting.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Genuine Machine Learning Forecasting, Scoring & Recommendation Router
WHY: Exposes trained Scikit-Learn delivery delay prediction, chronological
     time-series commodity price forecasting, configurable supplier scoring
     & recommendation engine, Isolation Forest anomalies, K-Means clustering,
     and EOQ safety stock optimization.
USED BY: backend/app/main.py, frontend/src/pages/ForecastingPage.tsx
═══════════════════════════════════════════════════════════════════
"""

from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import require_roles
from backend.app.models.inventory import Inventory
from backend.app.models.market import MarketPrice
from backend.app.models.order import PurchaseOrder
from backend.app.models.supplier import Supplier
from backend.app.models.user import User
from backend.app.schemas import SupplierRecommendationRequest
from backend.app.services.ml_service import (
    CommodityPriceForecaster,
    CostOptimizationEngine,
    DeliveryDelayPredictor,
    InventoryOptimizationEngine,
    ProcurementAnomalyDetector,
    SupplierClusteringModel,
    SupplierPerformanceScorer,
    SupplierRecommendationEngine,
)

router = APIRouter(prefix="/forecasting", tags=["ML Forecasting & Optimization"])
get_analyst_or_above = require_roles(["OWNER", "MANAGER", "DATA_ANALYST"])


class DelayPredictionRequest(BaseModel):
    lead_time_days: int = Field(default=14, ge=1, le=365)
    delivery_score: float = Field(default=90.0, ge=0.0, le=100.0)
    quality_score: float = Field(default=90.0, ge=0.0, le=100.0)
    order_quantity: int = Field(default=250, ge=1)
    overall_risk: float = Field(default=25.0, ge=0.0, le=100.0)
    total_usd: float = Field(default=50000.0, ge=0.0)
    tier_num: int = Field(default=1, ge=1, le=3)


@router.post("/delivery-delay")
def predict_delivery_delay(
    payload: DelayPredictionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above),
):
    """ML Delivery Delay Predictor trained with chronological split on order-time features."""
    return DeliveryDelayPredictor.predict_delay(
        lead_time_days=payload.lead_time_days,
        delivery_score=payload.delivery_score,
        quality_score=payload.quality_score,
        order_quantity=payload.order_quantity,
        overall_risk=payload.overall_risk,
        total_usd=payload.total_usd,
        tier_num=payload.tier_num,
        db=db,
    )


@router.get("/orders-at-risk")
def get_orders_at_risk(
    limit: int = Query(25, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above),
):
    """Scores active purchase orders with the ML Delivery Delay Predictor."""
    return DeliveryDelayPredictor.score_active_orders(db, limit=limit)


@router.get("/commodities")
def list_forecast_commodities(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above),
):
    rows = db.query(MarketPrice.commodity).distinct().order_by(MarketPrice.commodity.asc()).all()
    return [r[0] for r in rows]


@router.get("/commodity-trend")
def forecast_commodity_trend(
    commodity: str = Query("Lithium Carbonate"),
    horizon: int = Query(6, ge=1, le=90, description="Forecast horizon in months, or days when greater than 24"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above),
):
    """
    Time-series commodity price forecast evaluated chronologically against naive baseline.
    If caller passes 30/60/90 days, converts to 1/2/3 monthly periods.
    """
    horizon_periods = max(1, (horizon + 29) // 30) if horizon > 24 else horizon
    records = (
        db.query(MarketPrice)
        .filter(MarketPrice.commodity.ilike(f"%{commodity[:8]}%"))
        .order_by(MarketPrice.date.asc())
        .all()
    )
    if not records:
        records = db.query(MarketPrice).filter(MarketPrice.commodity == "Lithium Carbonate").order_by(MarketPrice.date.asc()).all()

    hist_dicts = [r.to_dict() for r in records]
    return CommodityPriceForecaster.forecast_prices(
        commodity=records[0].commodity if records else commodity,
        historical_records=hist_dicts,
        horizon_periods=horizon_periods,
    )


@router.post("/recommend-suppliers")
def recommend_suppliers(
    payload: SupplierRecommendationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above),
):
    """Intelligent multi-criteria supplier recommendation engine."""
    return SupplierRecommendationEngine.recommend(
        db=db,
        commodity=payload.commodity,
        required_quantity=payload.required_quantity,
        target_lead_time_days=payload.target_lead_time_days,
        weights={
            "weight_price": payload.weight_price,
            "weight_quality": payload.weight_quality,
            "weight_delivery": payload.weight_delivery,
            "weight_risk": payload.weight_risk,
            "weight_lead_time": payload.weight_lead_time,
        },
    )


@router.get("/supplier-scores")
def get_supplier_scores(
    w_delivery: float = Query(0.25, ge=0.0, le=1.0),
    w_quality: float = Query(0.25, ge=0.0, le=1.0),
    w_cost: float = Query(0.20, ge=0.0, le=1.0),
    w_lead_time: float = Query(0.15, ge=0.0, le=1.0),
    w_reliability: float = Query(0.15, ge=0.0, le=1.0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above),
):
    return SupplierPerformanceScorer.score_suppliers(
        db,
        weights={
            "delivery": w_delivery,
            "quality": w_quality,
            "cost": w_cost,
            "lead_time": w_lead_time,
            "reliability": w_reliability,
        },
    )


@router.get("/order-anomalies")
def detect_order_anomalies(
    limit: int = Query(40, ge=5, le=200),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above),
):
    orders = db.query(PurchaseOrder).order_by(PurchaseOrder.order_date.desc()).limit(1000).all()
    order_dicts = [o.to_dict() for o in orders]
    return ProcurementAnomalyDetector.detect_order_anomalies(order_dicts, limit=limit)


@router.get("/supplier-clusters")
def get_supplier_clusters(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above),
):
    suppliers = db.query(Supplier).all()
    return SupplierClusteringModel.cluster_suppliers([s.to_dict() for s in suppliers])


@router.get("/inventory-rop")
def calculate_inventory_rop(
    item_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above),
):
    suppliers = {s.id: s for s in db.query(Supplier).all()}
    if item_id:
        item = db.query(Inventory).filter(Inventory.id == item_id).first()
        if not item:
            raise HTTPException(status_code=404, detail="Item not found")
        supp = suppliers.get(item.supplier_id)
        lead_time = supp.lead_time_days if supp else 14
        avg_demand = item.avg_daily_demand or max(2.0, item.stock_level / 45.0)
        result = InventoryOptimizationEngine.calculate_rop(avg_demand, lead_time)
        return {**result, "item_name": item.item_name, "current_stock": item.stock_level}

    items = db.query(Inventory).all()
    summaries = []
    for itm in items:
        supp = suppliers.get(itm.supplier_id)
        lead_time = supp.lead_time_days if supp else 14
        avg_demand = itm.avg_daily_demand or max(1.5, itm.stock_level / 40.0)
        rop_calc = InventoryOptimizationEngine.calculate_rop(avg_demand, lead_time_days=lead_time)
        summaries.append({
            "id": itm.id,
            "material_code": f"MAT-{itm.id:04d}",
            "item_name": itm.item_name,
            "commodity": itm.commodity or itm.category,
            "current_stock": itm.stock_level,
            "avg_daily_demand": rop_calc["avg_daily_demand"],
            "predicted_30d_demand": rop_calc["predicted_30d_demand"],
            "reorder_point": rop_calc["reorder_point"],
            "safety_stock": rop_calc["safety_stock"],
            "status": "Adequate" if itm.stock_level > rop_calc["reorder_point"] else "Reorder Alert",
        })
    return summaries


@router.get("/bundle-savings")
def get_bundle_savings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above),
):
    orders = db.query(PurchaseOrder).all()
    return CostOptimizationEngine.identify_bundle_savings([o.to_dict() for o in orders])
