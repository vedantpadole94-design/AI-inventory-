"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/risk.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Dedicated Risk Intelligence Router (/api/risk)
WHY: Provides overall procurement risk posture, high/medium/low breakdowns,
     delayed-order/quality/financial risk counts, historical risk trends,
     ML Risk Classifier evaluation metrics, and explainable risk reasons.
USED BY: backend/app/main.py, frontend/src/pages/RiskPage.tsx
═══════════════════════════════════════════════════════════════════
"""

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import require_roles
from backend.app.models.order import PurchaseOrder
from backend.app.models.risk import RiskAssessment
from backend.app.models.supplier import Supplier
from backend.app.models.user import User
from backend.app.services.ml_service import DeliveryDelayPredictor, SupplierRiskPredictor

router = APIRouter(prefix="/risk", tags=["Risk Intelligence"])
get_analyst_or_above = require_roles(["OWNER", "MANAGER", "DATA_ANALYST"])


@router.get("/overview")
def get_risk_overview(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above),
):
    """
    Returns comprehensive procurement risk analytics, historical trend series,
    ML classifier evaluation metrics, and explainable supplier risk leaderboard.
    """
    suppliers = {s.id: s for s in db.query(Supplier).all()}
    assessments = db.query(RiskAssessment).order_by(RiskAssessment.assessment_date.asc()).all()
    ml_risk = SupplierRiskPredictor.evaluate_and_predict_all(db)
    ml_pred_map = {p["supplier_id"]: p for p in ml_risk.get("predictions", [])}

    # Latest assessment per supplier
    latest_by_supp = {}
    trend_rows = []
    for a in assessments:
        latest_by_supp[a.supplier_id] = a
        if a.assessment_date:
            trend_rows.append({
                "month": a.assessment_date.strftime("%Y-%m"),
                "overall": a.overall_risk_score,
                "financial": a.financial_risk,
                "operational": a.operational_risk,
                "geopolitical": a.geopolitical_risk,
            })

    historical_trends = []
    if trend_rows:
        tdf = pd.DataFrame(trend_rows).groupby("month").mean(numeric_only=True).sort_index()
        historical_trends = [
            {
                "month": m,
                "overall_risk": round(float(r["overall"]), 1),
                "financial_risk": round(float(r["financial"]), 1),
                "operational_risk": round(float(r["operational"]), 1),
                "geopolitical_risk": round(float(r["geopolitical"]), 1),
            }
            for m, r in tdf.iterrows()
        ]

    leaderboard = []
    high_cnt = med_cnt = low_cnt = quality_risk_cnt = financial_risk_cnt = 0
    overall_scores = []

    for sid, s in suppliers.items():
        ra = latest_by_supp.get(sid)
        fin = ra.financial_risk if ra else 20.0
        op = ra.operational_risk if ra else 20.0
        geo = ra.geopolitical_risk if ra else 15.0
        overall = ra.overall_risk_score if ra else round(0.35 * fin + 0.45 * op + 0.20 * geo, 1)
        overall_scores.append(overall)

        tier = "High" if (s.risk_level in ("High", "Critical") or overall >= 45) else ("Medium" if (s.risk_level == "Medium" or overall >= 25) else "Low")
        if tier == "High":
            high_cnt += 1
        elif tier == "Medium":
            med_cnt += 1
        else:
            low_cnt += 1

        if s.quality_score < 88.0:
            quality_risk_cnt += 1
        if fin >= 40.0:
            financial_risk_cnt += 1

        ml_info = ml_pred_map.get(sid, {})
        leaderboard.append({
            "supplier_id": sid,
            "supplier_code": f"SUP-{sid:04d}",
            "supplier_name": s.name,
            "country_code": s.country_code,
            "industry": s.industry,
            "commodity": s.commodity or s.industry,
            "tier": s.tier,
            "spend_usd": round(s.spend_usd, 2),
            "quality_score": round(s.quality_score, 1),
            "delivery_score": round(s.delivery_score, 1),
            "lead_time_days": s.lead_time_days,
            "financial_risk": round(fin, 1),
            "operational_risk": round(op, 1),
            "geopolitical_risk": round(geo, 1),
            "overall_risk_score": round(overall, 1),
            "risk_tier": tier,
            "predicted_risk_level": ml_info.get("predicted_risk_level", tier),
            "prediction_confidence": ml_info.get("confidence"),
            "risk_reasons": ml_info.get("reasons", ["Risk computed from financial, operational, and geopolitical dimensions."]),
            "recommendation": ml_info.get("recommendation", ra.mitigation_plan if ra else "Monitor supplier SLA."),
            "mitigation_plan": ra.mitigation_plan if ra else ml_info.get("recommendation", ""),
        })

    leaderboard.sort(key=lambda x: x["overall_risk_score"], reverse=True)

    delay_overview = DeliveryDelayPredictor.score_active_orders(db, limit=10)
    delayed_orders_count = db.query(PurchaseOrder).filter(PurchaseOrder.status == "Delayed").count()

    return {
        "is_synthetic_data": True,
        "summary": {
            "overall_procurement_risk": round(sum(overall_scores) / max(1, len(overall_scores)), 1),
            "high_risk_suppliers": high_cnt,
            "medium_risk_suppliers": med_cnt,
            "low_risk_suppliers": low_cnt,
            "delayed_order_risk_count": delay_overview["high_risk_count"] + delayed_orders_count,
            "quality_risk_suppliers": quality_risk_cnt,
            "financial_risk_suppliers": financial_risk_cnt,
        },
        "risk_distribution": [
            {"name": "High Risk", "value": high_cnt},
            {"name": "Medium Risk", "value": med_cnt},
            {"name": "Low Risk", "value": low_cnt},
        ],
        "historical_trends": historical_trends,
        "ml_model": {
            "model_type": ml_risk.get("model_type"),
            "metrics": ml_risk.get("model_metrics"),
        },
        "leaderboard": leaderboard,
    }


@router.get("/supplier/{supplier_id}")
def get_supplier_risk_detail(
    supplier_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_analyst_or_above),
):
    supplier = db.query(Supplier).filter(Supplier.id == supplier_id).first()
    if not supplier:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")

    history = (
        db.query(RiskAssessment)
        .filter(RiskAssessment.supplier_id == supplier_id)
        .order_by(RiskAssessment.assessment_date.asc())
        .all()
    )
    ml_risk = SupplierRiskPredictor.evaluate_and_predict_all(db)
    pred = next((p for p in ml_risk.get("predictions", []) if p["supplier_id"] == supplier_id), None)

    return {
        "supplier": supplier.to_dict(),
        "prediction": pred,
        "history": [h.to_dict() for h in history],
    }
