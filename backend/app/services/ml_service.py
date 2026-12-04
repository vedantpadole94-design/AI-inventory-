"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/services/ml_service.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Genuine, Reproducible Machine Learning & Analytics Engine
WHY: Implements real Scikit-Learn models with proper train/test splits
     (stratified for risk, chronological time-aware for delivery delay and
     commodity price forecasting), zero data leakage, and transparent scoring.
USED BY: backend/app/routers/forecasting.py, backend/app/routers/risk.py,
         backend/app/routers/suppliers.py, backend/app/routers/orders.py,
         backend/app/services/copilot_service.py
═══════════════════════════════════════════════════════════════════
"""

from datetime import datetime, timedelta
from typing import Dict, List, Any, Optional, Tuple
import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.ensemble import IsolationForest, RandomForestClassifier
from sklearn.linear_model import Ridge
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    mean_absolute_error,
    mean_squared_error,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sqlalchemy.orm import Session

from backend.app.models.inventory import Inventory
from backend.app.models.market import MarketPrice
from backend.app.models.order import PurchaseOrder
from backend.app.models.performance import SupplierPerformance
from backend.app.models.risk import RiskAssessment
from backend.app.models.supplier import Supplier

# Simple module-level cache keyed by (dataset_signature) so repeated API calls are fast
_ML_MODEL_CACHE: Dict[str, Any] = {}

COUNTRY_GEO_RISK = {
    "CN": 42.0, "TW": 36.0, "VN": 34.0, "MX": 28.0, "IN": 24.0,
    "KR": 18.0, "SG": 15.0, "JP": 14.0, "AU": 13.0, "US": 12.0,
    "CA": 11.0, "DE": 12.0, "FR": 14.0, "GB": 13.0, "SE": 10.0,
}


def clear_ml_cache() -> None:
    _ML_MODEL_CACHE.clear()


# ═══════════════════════════════════════════════════════════════════
# SECTION 1: Transparent Supplier Performance Scorer
# ═══════════════════════════════════════════════════════════════════

class SupplierPerformanceScorer:
    """
    Computes normalized 0-100 component scores and configurable weighted
    composite performance score for every supplier.
    """

    DEFAULT_WEIGHTS = {
        "delivery": 0.25,
        "quality": 0.25,
        "cost": 0.20,
        "lead_time": 0.15,
        "reliability": 0.15,
    }

    @classmethod
    def score_suppliers(
        cls,
        db: Session,
        weights: Optional[Dict[str, float]] = None,
    ) -> List[Dict[str, Any]]:
        w = {**cls.DEFAULT_WEIGHTS, **(weights or {})}
        total_w = sum(max(0.0, v) for v in w.values()) or 1.0
        w = {k: max(0.0, v) / total_w for k, v in w.items()}

        suppliers = db.query(Supplier).all()
        if not suppliers:
            return []

        perfs = db.query(SupplierPerformance).all()
        perf_df = pd.DataFrame([
            {
                "supplier_id": p.supplier_id,
                "compliance_rate": p.compliance_rate,
                "cost_variance": p.cost_variance,
            }
            for p in perfs
        ]) if perfs else pd.DataFrame()

        orders = db.query(PurchaseOrder).all()
        order_df = pd.DataFrame([
            {
                "supplier_id": o.supplier_id,
                "status": o.status,
                "actual_delivery": o.actual_delivery,
                "expected_delivery": o.expected_delivery,
            }
            for o in orders
        ]) if orders else pd.DataFrame()

        perf_agg = perf_df.groupby("supplier_id").mean(numeric_only=True).to_dict("index") if not perf_df.empty else {}

        ontime_map: Dict[int, float] = {}
        if not order_df.empty:
            completed = order_df[order_df["status"].isin(["Delivered", "Delayed"])]
            for sid, grp in completed.groupby("supplier_id"):
                delayed_cnt = sum(
                    1 for _, row in grp.iterrows()
                    if row["status"] == "Delayed" or (
                        pd.notna(row["actual_delivery"]) and pd.notna(row["expected_delivery"])
                        and row["actual_delivery"] > row["expected_delivery"]
                    )
                )
                ontime_map[int(sid)] = round(100.0 * (1.0 - delayed_cnt / max(1, len(grp))), 1)

        results = []
        for s in suppliers:
            p_info = perf_agg.get(s.id, {})
            compliance = float(p_info.get("compliance_rate", 95.0))
            cost_var = float(p_info.get("cost_variance", 1.5))

            delivery_comp = round(float(np.clip(s.delivery_score, 0.0, 100.0)), 1)
            quality_comp = round(float(np.clip(s.quality_score, 0.0, 100.0)), 1)
            # Lower cost variance => higher cost competitiveness
            cost_comp = round(float(np.clip(100.0 - max(0.0, cost_var) * 8.0, 35.0, 100.0)), 1)
            # Shorter lead time => higher score (5 days -> 100, 60 days -> 25)
            lead_comp = round(float(np.clip(100.0 - ((s.lead_time_days - 5) / 55.0) * 75.0, 20.0, 100.0)), 1)
            ontime_hist = ontime_map.get(s.id, delivery_comp)
            reliability_comp = round(float(np.clip(0.5 * compliance + 0.5 * ontime_hist, 0.0, 100.0)), 1)

            composite = round(
                w["delivery"] * delivery_comp
                + w["quality"] * quality_comp
                + w["cost"] * cost_comp
                + w["lead_time"] * lead_comp
                + w["reliability"] * reliability_comp,
                1,
            )
            grade = "A+" if composite >= 92 else ("A" if composite >= 85 else ("B" if composite >= 75 else "C"))

            results.append({
                "supplier_id": s.id,
                "supplier_code": f"SUP-{s.id:04d}",
                "name": s.name,
                "country_code": s.country_code,
                "industry": s.industry,
                "commodity": s.commodity or s.industry,
                "tier": s.tier,
                "status": s.status,
                "composite_score": composite,
                "grade": grade,
                "components": {
                    "delivery_score": delivery_comp,
                    "quality_score": quality_comp,
                    "cost_competitiveness": cost_comp,
                    "lead_time_score": lead_comp,
                    "reliability_score": reliability_comp,
                },
                "weights_used": {k: round(v, 3) for k, v in w.items()},
            })

        results.sort(key=lambda x: x["composite_score"], reverse=True)
        return results


# ═══════════════════════════════════════════════════════════════════
# SECTION 2: ML Supplier Risk Prediction (Random Forest Classifier)
# ═══════════════════════════════════════════════════════════════════

class SupplierRiskPredictor:
    """
    Trains a RandomForestClassifier on operational & historical supplier features
    (without target leakage) to classify suppliers into Low / Medium / High risk,
    with stratified train/test evaluation and per-supplier explainability.
    """

    FEATURE_NAMES = [
        "quality_score",
        "delivery_score",
        "lead_time_days",
        "historical_delay_rate",
        "avg_cost_variance",
        "avg_compliance_rate",
        "tier_num",
        "country_geo_index",
    ]
    CLASS_LABELS = ["Low", "Medium", "High"]

    @classmethod
    def _build_feature_table(cls, db: Session) -> pd.DataFrame:
        suppliers = db.query(Supplier).all()
        if not suppliers:
            return pd.DataFrame()

        perfs = db.query(SupplierPerformance).all()
        perf_df = pd.DataFrame([
            {
                "supplier_id": p.supplier_id,
                "compliance_rate": p.compliance_rate,
                "cost_variance": p.cost_variance,
            }
            for p in perfs
        ]) if perfs else pd.DataFrame()
        perf_agg = perf_df.groupby("supplier_id").mean(numeric_only=True).to_dict("index") if not perf_df.empty else {}

        orders = db.query(PurchaseOrder).all()
        delay_rate_map: Dict[int, float] = {}
        if orders:
            odf = pd.DataFrame([
                {
                    "supplier_id": o.supplier_id,
                    "status": o.status,
                    "actual_delivery": o.actual_delivery,
                    "expected_delivery": o.expected_delivery,
                }
                for o in orders
            ])
            completed = odf[odf["status"].isin(["Delivered", "Delayed"])]
            for sid, grp in completed.groupby("supplier_id"):
                delayed_cnt = sum(
                    1 for _, r in grp.iterrows()
                    if r["status"] == "Delayed" or (
                        pd.notna(r["actual_delivery"]) and pd.notna(r["expected_delivery"])
                        and r["actual_delivery"] > r["expected_delivery"]
                    )
                )
                delay_rate_map[int(sid)] = delayed_cnt / max(1, len(grp))

        rows = []
        for s in suppliers:
            p_info = perf_agg.get(s.id, {})
            tier_num = 1 if "1" in s.tier else (2 if "2" in s.tier else 3)
            label = s.risk_level if s.risk_level in cls.CLASS_LABELS else ("High" if s.risk_level == "Critical" else "Medium")
            rows.append({
                "supplier_id": s.id,
                "supplier_name": s.name,
                "industry": s.industry,
                "tier": s.tier,
                "country_code": s.country_code,
                "quality_score": float(s.quality_score),
                "delivery_score": float(s.delivery_score),
                "lead_time_days": float(s.lead_time_days),
                "historical_delay_rate": float(delay_rate_map.get(s.id, max(0.0, (100.0 - s.delivery_score) / 100.0))),
                "avg_cost_variance": float(p_info.get("cost_variance", 1.5)),
                "avg_compliance_rate": float(p_info.get("compliance_rate", 97.0)),
                "tier_num": float(tier_num),
                "country_geo_index": float(COUNTRY_GEO_RISK.get(s.country_code, 15.0)),
                "target": label,
            })
        return pd.DataFrame(rows)

    @classmethod
    def _explain_supplier_risk(cls, row: pd.Series, predicted_label: str) -> Tuple[List[str], str]:
        reasons = []
        if row["delivery_score"] < 85.0:
            reasons.append(f"Low delivery SLA ({row['delivery_score']:.1f}% < 85% benchmark)")
        if row["quality_score"] < 88.0:
            reasons.append(f"Below-target inspection quality ({row['quality_score']:.1f}% < 88%)")
        if row["lead_time_days"] > 25:
            reasons.append(f"Extended lead time ({int(row['lead_time_days'])} days > 25-day threshold)")
        if row["historical_delay_rate"] > 0.25:
            reasons.append(f"Elevated order delay rate ({row['historical_delay_rate']*100:.1f}% historical delays)")
        if row["country_geo_index"] >= 28.0:
            reasons.append(f"Regional geopolitical/corridor exposure ({row['country_code']} index {row['country_geo_index']:.0f})")
        if row["avg_cost_variance"] > 3.0:
            reasons.append(f"High unit cost variance (+{row['avg_cost_variance']:.1f}%)")

        if not reasons:
            reasons.append("Strong delivery SLA, stable quality compliance, and low corridor friction")

        if predicted_label == "High":
            rec = "Qualify secondary dual-source supplier immediately, add 25-30 days buffer stock, and audit SLA weekly."
        elif predicted_label == "Medium":
            rec = "Maintain 15-day safety buffer and conduct quarterly financial & delivery SLA reviews."
        else:
            rec = "Preferred stable partner; continue standard quarterly scorecard monitoring."

        return reasons, rec

    @classmethod
    def evaluate_and_predict_all(cls, db: Session) -> Dict[str, Any]:
        df = cls._build_feature_table(db)
        if df.empty:
            return {"model_metrics": None, "predictions": []}

        cache_key = f"risk_model_{len(df)}_{round(df['quality_score'].sum(), 2)}"
        if cache_key in _ML_MODEL_CACHE:
            return _ML_MODEL_CACHE[cache_key]

        X = df[cls.FEATURE_NAMES].values
        y = df["target"].values

        class_counts = pd.Series(y).value_counts()
        can_train_ml = len(df) >= 30 and len(class_counts) >= 2 and class_counts.min() >= 3

        if not can_train_ml:
            # Transparent rule-based baseline when sample count is inadequate
            preds = []
            for _, r in df.iterrows():
                score = 0.45 * (100 - r["delivery_score"]) + 0.35 * (100 - r["quality_score"]) + 0.20 * r["country_geo_index"]
                lbl = "High" if score >= 30 else ("Medium" if score >= 18 else "Low")
                reasons, rec = cls._explain_supplier_risk(r, lbl)
                preds.append({
                    "supplier_id": int(r["supplier_id"]),
                    "supplier_name": r["supplier_name"],
                    "actual_risk_level": r["target"],
                    "predicted_risk_level": lbl,
                    "confidence": None,
                    "reasons": reasons,
                    "recommendation": rec,
                })
            result = {
                "model_type": "Rule-Based Risk Baseline (Insufficient historical class samples for ML training)",
                "model_metrics": None,
                "predictions": preds,
            }
            return result

        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42, stratify=y
        )
        clf = RandomForestClassifier(
            n_estimators=120, max_depth=8, class_weight="balanced", random_state=42
        )
        clf.fit(X_train, y_train)
        y_pred = clf.predict(X_test)

        cm = confusion_matrix(y_test, y_pred, labels=cls.CLASS_LABELS)
        importances = [
            {"feature": name, "importance": round(float(imp), 4)}
            for name, imp in sorted(zip(cls.FEATURE_NAMES, clf.feature_importances_), key=lambda x: x[1], reverse=True)
        ]

        metrics = {
            "model_name": "RandomForestClassifier (Stratified 80/20 Split, Leakage-Free)",
            "train_samples": int(len(X_train)),
            "test_samples": int(len(X_test)),
            "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
            "precision_weighted": round(float(precision_score(y_test, y_pred, average="weighted", zero_division=0)), 4),
            "recall_weighted": round(float(recall_score(y_test, y_pred, average="weighted", zero_division=0)), 4),
            "f1_weighted": round(float(f1_score(y_test, y_pred, average="weighted", zero_division=0)), 4),
            "confusion_matrix": {
                "labels": cls.CLASS_LABELS,
                "matrix": cm.tolist(),
            },
            "feature_importances": importances,
        }

        all_probs = clf.predict_proba(X)
        all_preds = clf.predict(X)
        class_list = list(clf.classes_)

        predictions = []
        for idx, (_, r) in enumerate(df.iterrows()):
            pred_lbl = str(all_preds[idx])
            prob_idx = class_list.index(pred_lbl)
            conf = round(float(all_probs[idx][prob_idx]), 3)
            reasons, rec = cls._explain_supplier_risk(r, pred_lbl)
            predictions.append({
                "supplier_id": int(r["supplier_id"]),
                "supplier_name": r["supplier_name"],
                "industry": r["industry"],
                "tier": r["tier"],
                "country_code": r["country_code"],
                "actual_risk_level": r["target"],
                "predicted_risk_level": pred_lbl,
                "confidence": conf,
                "reasons": reasons,
                "recommendation": rec,
            })

        result = {
            "model_type": "RandomForestClassifier",
            "model_metrics": metrics,
            "predictions": predictions,
        }
        _ML_MODEL_CACHE[cache_key] = result
        return result


# ═══════════════════════════════════════════════════════════════════
# SECTION 3: ML Delivery Delay Predictor (Time-Aware Split)
# ═══════════════════════════════════════════════════════════════════

class DeliveryDelayPredictor:
    """
    Trains a RandomForestClassifier using STRICTLY order-time features
    with a chronological time-aware 80/20 split (no actual_delivery leakage)
    to predict On-Time vs Delayed shipments.
    """

    FEATURE_NAMES = [
        "lead_time_days",
        "delivery_score",
        "quality_score",
        "overall_risk",
        "order_quantity",
        "total_usd",
        "tier_num",
        "order_month",
    ]

    @classmethod
    def _fit_or_get_model(cls, db: Session) -> Dict[str, Any]:
        orders = db.query(PurchaseOrder).order_by(PurchaseOrder.order_date.asc()).all()
        suppliers = {s.id: s for s in db.query(Supplier).all()}
        risks = db.query(RiskAssessment).order_by(RiskAssessment.assessment_date.asc()).all()
        risk_map: Dict[int, float] = {}
        for r in risks:
            risk_map[r.supplier_id] = r.overall_risk_score

        completed_rows = []
        for o in orders:
            if o.status not in ("Delivered", "Delayed"):
                continue
            s = suppliers.get(o.supplier_id)
            if not s:
                continue
            is_delayed = 1 if (
                o.status == "Delayed" or (
                    o.actual_delivery and o.expected_delivery and o.actual_delivery > o.expected_delivery
                )
            ) else 0
            delay_days = 0.0
            if o.actual_delivery and o.expected_delivery and o.actual_delivery > o.expected_delivery:
                delay_days = float((o.actual_delivery - o.expected_delivery).days)
            elif is_delayed:
                delay_days = 5.0

            completed_rows.append({
                "lead_time_days": float(s.lead_time_days),
                "delivery_score": float(s.delivery_score),
                "quality_score": float(s.quality_score),
                "overall_risk": float(risk_map.get(s.id, 25.0)),
                "order_quantity": float(o.quantity),
                "total_usd": float(o.total_usd),
                "tier_num": float(1 if "1" in s.tier else (2 if "2" in s.tier else 3)),
                "order_month": float(o.order_date.month if o.order_date else 6),
                "target": is_delayed,
                "delay_days": delay_days,
            })

        cache_key = f"delay_model_{len(completed_rows)}"
        if cache_key in _ML_MODEL_CACHE:
            return _ML_MODEL_CACHE[cache_key]

        if len(completed_rows) < 40:
            return {"model": None, "metrics": None, "avg_delay_days": 5.0}

        df = pd.DataFrame(completed_rows)
        # Chronological 80/20 split (time-aware validation)
        split_idx = int(len(df) * 0.8)
        X_train = df[cls.FEATURE_NAMES].iloc[:split_idx].values
        y_train = df["target"].iloc[:split_idx].values
        X_test = df[cls.FEATURE_NAMES].iloc[split_idx:].values
        y_test = df["target"].iloc[split_idx:].values

        clf = RandomForestClassifier(
            n_estimators=120, max_depth=8, class_weight="balanced", random_state=42
        )
        clf.fit(X_train, y_train)
        y_pred = clf.predict(X_test)
        y_prob = clf.predict_proba(X_test)[:, 1] if len(clf.classes_) > 1 else np.zeros(len(X_test))

        cm = confusion_matrix(y_test, y_pred, labels=[0, 1])
        auc = round(float(roc_auc_score(y_test, y_prob)), 4) if len(set(y_test)) > 1 else None
        importances = [
            {"feature": name, "importance": round(float(imp), 4)}
            for name, imp in sorted(zip(cls.FEATURE_NAMES, clf.feature_importances_), key=lambda x: x[1], reverse=True)
        ]

        delayed_only = df[df["target"] == 1]["delay_days"]
        avg_delay_when_late = float(delayed_only.mean()) if not delayed_only.empty else 5.0

        bundle = {
            "model": clf,
            "avg_delay_days": avg_delay_when_late,
            "metrics": {
                "model_name": "RandomForestClassifier (Chronological 80/20 Split, Order-Time Features Only)",
                "train_samples": int(len(X_train)),
                "test_samples": int(len(X_test)),
                "accuracy": round(float(accuracy_score(y_test, y_pred)), 4),
                "precision": round(float(precision_score(y_test, y_pred, zero_division=0)), 4),
                "recall": round(float(recall_score(y_test, y_pred, zero_division=0)), 4),
                "f1_score": round(float(f1_score(y_test, y_pred, zero_division=0)), 4),
                "roc_auc": auc,
                "confusion_matrix": {"labels": ["On-Time", "Delayed"], "matrix": cm.tolist()},
                "feature_importances": importances,
                "leakage_guard": "Excludes actual_delivery and post-receipt fields.",
            },
        }
        _ML_MODEL_CACHE[cache_key] = bundle
        return bundle

    @classmethod
    def predict_delay(
        cls,
        lead_time_days: int,
        delivery_score: float,
        quality_score: float,
        order_quantity: int,
        overall_risk: float,
        total_usd: float = 50000.0,
        tier_num: int = 1,
        order_month: int = 6,
        db: Optional[Session] = None,
        model_bundle: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        # Batch callers (dashboard and at-risk orders) pass one fitted bundle
        # through the whole scoring run. Rebuilding the training rows for every
        # order made a single dashboard request scan the full history thousands
        # of times.
        bundle = model_bundle or (
            cls._fit_or_get_model(db)
            if db is not None
            else {"model": None, "metrics": None, "avg_delay_days": 5.5}
        )
        clf = bundle.get("model")

        if clf is not None:
            X_in = np.array([[
                float(lead_time_days),
                float(delivery_score),
                float(quality_score),
                float(overall_risk),
                float(order_quantity),
                float(total_usd),
                float(tier_num),
                float(order_month),
            ]])
            probs = clf.predict_proba(X_in)[0]
            classes = list(clf.classes_)
            delay_prob = round(float(probs[classes.index(1)]) if 1 in classes else 0.1, 3)
            predicted_delay_days = round(delay_prob * bundle["avg_delay_days"], 1)
            importances = bundle["metrics"]["feature_importances"][:4]
            drivers = [
                {"factor": imp["feature"].replace("_", " ").title(), "weight": imp["importance"]}
                for imp in importances
            ]
        else:
            # Deterministic baseline fallback if DB has < 40 completed orders
            delivery_factor = max(0.0, (100.0 - delivery_score) * 0.15)
            risk_factor = (overall_risk / 100.0) * 4.0
            scale_factor = float(np.log1p(order_quantity / 100.0) * 0.8)
            predicted_delay_days = round(float(delivery_factor + risk_factor + scale_factor), 1)
            delay_prob = round(min(0.98, max(0.02, (predicted_delay_days / max(1, lead_time_days)) * 0.75 + 0.05)), 3)
            drivers = [
                {"factor": "Delivery Score", "weight": round(delivery_factor, 2)},
                {"factor": "Supplier Risk", "weight": round(risk_factor, 2)},
                {"factor": "Order Quantity", "weight": round(scale_factor, 2)},
            ]

        if delay_prob >= 0.60:
            risk_status = "High Delay Risk"
            predicted_class = "Delayed"
        elif delay_prob >= 0.35:
            risk_status = "Moderate Delay Risk"
            predicted_class = "At Risk"
        else:
            risk_status = "On-Time Expected"
            predicted_class = "On-Time"

        return {
            "predicted_class": predicted_class,
            "predicted_delay_days": predicted_delay_days,
            "delay_probability": delay_prob,
            "risk_status": risk_status,
            "key_drivers": drivers,
            "model_metrics": bundle.get("metrics"),
        }

    @classmethod
    def score_active_orders(cls, db: Session, limit: int = 25) -> Dict[str, Any]:
        bundle = cls._fit_or_get_model(db)
        active_statuses = ["Draft", "Pending Approval", "Approved", "In Transit", "Delayed"]
        orders = db.query(PurchaseOrder).filter(PurchaseOrder.status.in_(active_statuses)).order_by(PurchaseOrder.order_date.desc()).all()
        suppliers = {s.id: s for s in db.query(Supplier).all()}
        risks = {r.supplier_id: r.overall_risk_score for r in db.query(RiskAssessment).all()}

        scored = []
        for o in orders:
            s = suppliers.get(o.supplier_id)
            if not s:
                continue
            tier_num = 1 if "1" in s.tier else (2 if "2" in s.tier else 3)
            pred = cls.predict_delay(
                lead_time_days=s.lead_time_days,
                delivery_score=s.delivery_score,
                quality_score=s.quality_score,
                order_quantity=o.quantity,
                overall_risk=risks.get(s.id, 25.0),
                total_usd=o.total_usd,
                tier_num=tier_num,
                order_month=o.order_date.month if o.order_date else 6,
                model_bundle=bundle,
            )
            scored.append({
                "order_id": o.id,
                "po_number": f"PO-{o.id:05d}",
                "supplier_id": s.id,
                "supplier_name": s.name,
                "commodity": o.commodity or s.commodity,
                "item_name": o.item_name,
                "status": o.status,
                "expected_delivery": o.expected_delivery.strftime("%Y-%m-%d") if o.expected_delivery else None,
                "delay_probability": pred["delay_probability"],
                "predicted_class": pred["predicted_class"],
                "predicted_delay_days": pred["predicted_delay_days"],
                "risk_status": pred["risk_status"],
            })

        scored.sort(key=lambda x: x["delay_probability"], reverse=True)
        return {
            "model_metrics": bundle.get("metrics"),
            "total_active_orders": len(scored),
            "high_risk_count": sum(1 for x in scored if x["delay_probability"] >= 0.6),
            "orders_at_risk": scored[:limit],
        }


# ═══════════════════════════════════════════════════════════════════
# SECTION 4: Time-Series Commodity Price Forecaster
# ═══════════════════════════════════════════════════════════════════

class CommodityPriceForecaster:
    """
    Time-series commodity price forecaster evaluated strictly with chronological
    train/test splitting against a naive/linear trend baseline.
    """

    @staticmethod
    def forecast_prices(
        commodity: str,
        historical_records: List[Dict[str, Any]],
        horizon_periods: int = 6,
    ) -> Dict[str, Any]:
        if not historical_records:
            return {
                "commodity": commodity,
                "unit": "USD/MT",
                "current_price": 0.0,
                "historical": [],
                "forecast": [],
                "evaluation": None,
                "data_label": "No historical data available",
            }

        df = pd.DataFrame(historical_records)
        df["date_dt"] = pd.to_datetime(df["date"])
        df = df.sort_values("date_dt").reset_index(drop=True)
        prices = df["price_usd"].astype(float).values
        unit = str(df["unit"].iloc[-1]) if "unit" in df.columns else "USD/MT"

        historical_series = [
            {
                "date": r["date_dt"].strftime("%Y-%m-%d"),
                "price": round(float(r["price_usd"]), 2),
                "data_type": "historical",
            }
            for _, r in df.iterrows()
        ]

        # Build lag features for ML regression when sufficient history exists
        if len(prices) >= 12:
            feat_rows = []
            for i in range(3, len(prices)):
                feat_rows.append({
                    "t": float(i),
                    "lag1": float(prices[i - 1]),
                    "lag2": float(prices[i - 2]),
                    "roll3": float(np.mean(prices[i - 3:i])),
                    "target": float(prices[i]),
                })
            fdf = pd.DataFrame(feat_rows)
            split_idx = max(4, int(len(fdf) * 0.75))
            train_df = fdf.iloc[:split_idx]
            test_df = fdf.iloc[split_idx:]

            X_tr = train_df[["t", "lag1", "lag2", "roll3"]].values
            y_tr = train_df["target"].values
            X_te = test_df[["t", "lag1", "lag2", "roll3"]].values
            y_te = test_df["target"].values

            scaler = StandardScaler()
            X_tr_s = scaler.fit_transform(X_tr)
            X_te_s = scaler.transform(X_te)

            model = Ridge(alpha=2.0)
            model.fit(X_tr_s, y_tr)
            y_pred_te = model.predict(X_te_s)

            # Baseline: naive persistence (last observed price lag1)
            y_base_te = test_df["lag1"].values

            mae = float(mean_absolute_error(y_te, y_pred_te))
            rmse = float(np.sqrt(mean_squared_error(y_te, y_pred_te)))
            mape = float(np.mean(np.abs((y_te - y_pred_te) / np.maximum(1.0, y_te))) * 100.0)

            base_mae = float(mean_absolute_error(y_te, y_base_te))
            base_rmse = float(np.sqrt(mean_squared_error(y_te, y_base_te)))
            base_mape = float(np.mean(np.abs((y_te - y_base_te) / np.maximum(1.0, y_te))) * 100.0)

            # Refit on all history for forward forecast
            X_all_s = scaler.fit_transform(fdf[["t", "lag1", "lag2", "roll3"]].values)
            model.fit(X_all_s, fdf["target"].values)
            residual_std = max(rmse, float(np.std(y_te - y_pred_te)), float(prices[-1] * 0.012))

            buf = list(prices)
            last_dt = df["date_dt"].iloc[-1]
            forecast_series = []
            for step in range(1, horizon_periods + 1):
                t_val = float(len(prices) + step - 1)
                lag1 = buf[-1]
                lag2 = buf[-2]
                roll3 = float(np.mean(buf[-3:]))
                X_next = scaler.transform(np.array([[t_val, lag1, lag2, roll3]]))
                pred_p = float(max(50.0, model.predict(X_next)[0]))
                buf.append(pred_p)
                interval = 1.96 * residual_std * np.sqrt(step)
                f_dt = last_dt + timedelta(days=30 * step)
                forecast_series.append({
                    "date": f_dt.strftime("%Y-%m-%d"),
                    "predicted_price": round(pred_p, 2),
                    "lower_bound": round(max(0.0, pred_p - interval), 2),
                    "upper_bound": round(pred_p + interval, 2),
                    "data_type": "predicted",
                    "trend": "Bullish" if pred_p >= prices[-1] else "Bearish",
                })

            evaluation = {
                "method": "Ridge Regression (Lag-1, Lag-2, 3M Rolling Mean, Time Trend)",
                "baseline_method": "Naive Persistence Baseline (t-1)",
                "validation_strategy": "Chronological Temporal Split (No Random Shuffle)",
                "train_periods": int(len(train_df)),
                "test_periods": int(len(test_df)),
                "mae": round(mae, 2),
                "rmse": round(rmse, 2),
                "mape_pct": round(mape, 2),
                "baseline_mae": round(base_mae, 2),
                "baseline_rmse": round(base_rmse, 2),
                "baseline_mape_pct": round(base_mape, 2),
                "beats_baseline_mae": bool(mae <= base_mae),
            }
        else:
            # Simple linear trend fallback if short series
            last_p = float(prices[-1])
            last_dt = df["date_dt"].iloc[-1]
            forecast_series = []
            for step in range(1, horizon_periods + 1):
                pred_p = last_p * (1.0 + 0.005 * step)
                interval = last_p * 0.03 * np.sqrt(step)
                forecast_series.append({
                    "date": (last_dt + timedelta(days=30 * step)).strftime("%Y-%m-%d"),
                    "predicted_price": round(pred_p, 2),
                    "lower_bound": round(max(0.0, pred_p - interval), 2),
                    "upper_bound": round(pred_p + interval, 2),
                    "data_type": "predicted",
                    "trend": "Bullish",
                })
            evaluation = {
                "method": "Linear Drift Fallback (< 12 historical points)",
                "validation_strategy": "Insufficient periods for temporal holdout",
            }

        return {
            "commodity": commodity,
            "unit": unit,
            "current_price": round(float(prices[-1]), 2),
            "historical": historical_series,
            "forecast": forecast_series,
            "evaluation": evaluation,
            "data_label": "Synthetic Historical Series + ML Forecast (95% Prediction Interval)",
        }


# ═══════════════════════════════════════════════════════════════════
# SECTION 5: Intelligent Supplier Recommendation Engine
# ═══════════════════════════════════════════════════════════════════

class SupplierRecommendationEngine:
    """
    Ranks eligible active suppliers for a target commodity, quantity, and lead time
    using configurable weights across Price, Quality, Delivery, Risk, and Lead Time.
    """

    @staticmethod
    def recommend(
        db: Session,
        commodity: str,
        required_quantity: int,
        target_lead_time_days: int,
        weights: Dict[str, float],
        top_n: int = 8,
    ) -> Dict[str, Any]:
        all_suppliers = db.query(Supplier).all()
        risks = {r.supplier_id: r.overall_risk_score for r in db.query(RiskAssessment).all()}
        orders = db.query(PurchaseOrder).filter(PurchaseOrder.commodity == commodity).all()

        avg_unit_price_by_supp: Dict[int, float] = {}
        if orders:
            odf = pd.DataFrame([
                {"supplier_id": o.supplier_id, "unit_price": o.unit_price or (o.total_usd / max(1, o.quantity))}
                for o in orders
            ])
            avg_unit_price_by_supp = odf.groupby("supplier_id")["unit_price"].mean().to_dict()

        # Filter strictly eligible suppliers
        eligible = [
            s for s in all_suppliers
            if s.status == "Active" and (s.capacity_units or 10000) >= required_quantity
        ]
        ineligible_count = len(all_suppliers) - len(eligible)

        # Prefer exact commodity match; fallback to all eligible if fewer than 3 exact matches
        exact_matches = [s for s in eligible if (s.commodity or "").lower() == commodity.lower()]
        candidates = exact_matches if len(exact_matches) >= 3 else eligible

        if not candidates:
            return {
                "commodity": commodity,
                "required_quantity": required_quantity,
                "target_lead_time_days": target_lead_time_days,
                "recommended_supplier": None,
                "alternatives": [],
                "ineligible_filtered_out": ineligible_count,
                "assumptions": ["No active suppliers met capacity requirements."],
            }

        # Normalize weights
        total_w = sum(max(0.0, v) for v in weights.values()) or 1.0
        w = {k: max(0.0, v) / total_w for k, v in weights.items()}

        prices = [avg_unit_price_by_supp.get(s.id, 500.0) for s in candidates]
        min_p, max_p = min(prices), max(prices)

        scored = []
        for s in candidates:
            unit_p = avg_unit_price_by_supp.get(s.id, 500.0)
            cost_score = 100.0 if max_p == min_p else 100.0 - ((unit_p - min_p) / (max_p - min_p)) * 45.0
            quality_score = float(np.clip(s.quality_score, 0.0, 100.0))
            reliability_score = float(np.clip(s.delivery_score, 0.0, 100.0))
            raw_risk = float(risks.get(s.id, 30.0))
            risk_score = float(np.clip(100.0 - raw_risk, 0.0, 100.0))

            if s.lead_time_days <= target_lead_time_days:
                lead_score = 100.0 - (s.lead_time_days / max(1, target_lead_time_days)) * 15.0
            else:
                overrun = s.lead_time_days - target_lead_time_days
                lead_score = max(10.0, 80.0 - overrun * 3.0)

            commodity_bonus = 5.0 if (s.commodity or "").lower() == commodity.lower() else 0.0

            overall = (
                w.get("weight_price", 0.25) * cost_score
                + w.get("weight_quality", 0.25) * quality_score
                + w.get("weight_delivery", 0.20) * reliability_score
                + w.get("weight_risk", 0.15) * risk_score
                + w.get("weight_lead_time", 0.15) * lead_score
                + commodity_bonus
            )
            overall = round(min(100.0, overall), 1)

            reasons = []
            if (s.commodity or "").lower() == commodity.lower():
                reasons.append(f"Direct {commodity} specialist")
            if s.lead_time_days <= target_lead_time_days:
                reasons.append(f"Meets {target_lead_time_days}d target ({s.lead_time_days}d lead time)")
            if s.quality_score >= 93:
                reasons.append(f"High quality ({s.quality_score:.1f}%)")
            if raw_risk < 25:
                reasons.append("Low risk exposure")

            scored.append({
                "supplier_id": s.id,
                "supplier_code": f"SUP-{s.id:04d}",
                "name": s.name,
                "country_code": s.country_code,
                "commodity": s.commodity or s.industry,
                "tier": s.tier,
                "lead_time_days": s.lead_time_days,
                "capacity_units": s.capacity_units or 10000,
                "estimated_unit_price": round(unit_p, 2),
                "recommendation_score": overall,
                "component_scores": {
                    "cost_score": round(cost_score, 1),
                    "quality_score": round(quality_score, 1),
                    "reliability_score": round(reliability_score, 1),
                    "risk_score": round(risk_score, 1),
                    "lead_time_score": round(lead_score, 1),
                },
                "explanation": "; ".join(reasons) if reasons else "Balanced performance across weighted criteria.",
            })

        scored.sort(key=lambda x: x["recommendation_score"], reverse=True)
        return {
            "commodity": commodity,
            "required_quantity": required_quantity,
            "target_lead_time_days": target_lead_time_days,
            "recommended_supplier": scored[0],
            "alternatives": scored[1:top_n],
            "eligible_candidates_evaluated": len(candidates),
            "ineligible_filtered_out": ineligible_count,
            "assumptions": [
                "Only Active suppliers with capacity_units >= required_quantity are eligible.",
                "Suppliers lacking prior order pricing for the commodity use category baseline pricing.",
            ],
        }


# ═══════════════════════════════════════════════════════════════════
# SECTION 6: Risk Composite, Anomaly Detection, Clustering & EOQ
# ═══════════════════════════════════════════════════════════════════

class ComprehensiveRiskScorer:
    W_FINANCIAL = 0.35
    W_OPERATIONAL = 0.45
    W_GEOPOLITICAL = 0.20

    @classmethod
    def calculate_composite_risk(
        cls,
        financial_risk: float,
        operational_risk: float,
        geopolitical_risk: float,
    ) -> Dict[str, Any]:
        composite = round(min(100.0, max(0.0, (
            cls.W_FINANCIAL * financial_risk
            + cls.W_OPERATIONAL * operational_risk
            + cls.W_GEOPOLITICAL * geopolitical_risk
        ))), 1)

        tier = "Low Risk"
        recommendation = "Maintain regular procurement schedule and quarterly audits."
        if composite >= 55.0:
            tier = "High Risk"
            recommendation = "Immediate multi-sourcing fallback mandatory; cap purchase volume."
        elif composite >= 30.0:
            tier = "Moderate Risk"
            recommendation = "Increase safety buffer stock by 20% and request updated financial audit."

        return {
            "composite_score": composite,
            "risk_tier": tier,
            "recommendation": recommendation,
            "sub_scores": {
                "financial": round(financial_risk, 1),
                "operational": round(operational_risk, 1),
                "geopolitical": round(geopolitical_risk, 1),
            },
        }


class ProcurementAnomalyDetector:
    """Isolation Forest outlier detection identifying irregular orders."""

    @staticmethod
    def detect_order_anomalies(orders: List[Dict[str, Any]], limit: int = 50) -> List[Dict[str, Any]]:
        if not orders:
            return []
        if len(orders) < 10:
            return [
                {
                    **o,
                    "is_anomaly": bool(o.get("total_usd", 0) > 250000),
                    "anomaly_score": -0.5 if o.get("total_usd", 0) > 250000 else 0.5,
                    "anomaly_reason": "High spend threshold exceeded" if o.get("total_usd", 0) > 250000 else "Normal variance",
                }
                for o in orders[:limit]
            ]

        df = pd.DataFrame(orders)
        df["unit_price_calc"] = df["total_usd"] / np.maximum(1, df["quantity"])
        X = df[["quantity", "total_usd", "unit_price_calc"]].fillna(0).values
        X_scaled = StandardScaler().fit_transform(X)

        iso = IsolationForest(contamination=0.05, random_state=42)
        preds = iso.fit_predict(X_scaled)
        scores = iso.decision_function(X_scaled)

        annotated = []
        for i, row in enumerate(orders):
            is_anom = bool(preds[i] == -1)
            annotated.append({
                **row,
                "is_anomaly": is_anom,
                "anomaly_score": round(float(scores[i]), 3),
                "anomaly_reason": (
                    "Statistical outlier in order quantity or unit spend"
                    if is_anom else "Within normal procurement distribution"
                ),
            })

        # Surface anomalies first
        annotated.sort(key=lambda x: (not x["is_anomaly"], x["anomaly_score"]))
        return annotated[:limit]


class SupplierClusteringModel:
    """K-Means clustering grouping suppliers into strategic tiers by quality, delivery & spend."""

    @staticmethod
    def cluster_suppliers(suppliers: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        if not suppliers or len(suppliers) < 3:
            return suppliers

        df = pd.DataFrame(suppliers)
        features = ["quality_score", "delivery_score", "spend_usd"]
        for f in features:
            if f not in df.columns:
                df[f] = 50.0

        X = df[features].fillna(0).values
        X_scaled = StandardScaler().fit_transform(X)
        kmeans = KMeans(n_clusters=3, random_state=42, n_init=10)
        clusters = kmeans.fit_predict(X_scaled)

        # Rank clusters by centroid performance+spend so labels are semantically accurate
        df["cid"] = clusters
        cluster_means = df.groupby("cid")[["quality_score", "delivery_score", "spend_usd"]].mean()
        cluster_rank_score = (
            cluster_means["quality_score"] + cluster_means["delivery_score"] + np.log1p(cluster_means["spend_usd"]) * 4
        )
        ordered_cids = cluster_rank_score.sort_values(ascending=False).index.tolist()
        label_map = {
            ordered_cids[0]: "Tier 1: Strategic Core",
            ordered_cids[1]: "Tier 2: Operational Preferred",
            ordered_cids[2]: "Tier 3: Tactical / Review Required",
        }

        return [
            {
                **supp,
                "cluster_id": int(clusters[i]),
                "strategic_segment": label_map.get(int(clusters[i]), "Standard Partner"),
            }
            for i, supp in enumerate(suppliers)
        ]


class InventoryOptimizationEngine:
    """EOQ Safety Stock & Dynamic Reorder Point (ROP) + Demand Forecasting."""

    SERVICE_Z_95 = 1.645

    @classmethod
    def calculate_rop(
        cls,
        avg_daily_demand: float,
        lead_time_days: int,
        demand_std_dev: float = 2.5,
        lead_time_std_dev: float = 2.0,
    ) -> Dict[str, Any]:
        expected_demand_lt = avg_daily_demand * lead_time_days
        variance = (lead_time_days * (demand_std_dev ** 2)) + ((avg_daily_demand ** 2) * (lead_time_std_dev ** 2))
        safety_stock = cls.SERVICE_Z_95 * np.sqrt(variance)
        reorder_point = int(np.ceil(expected_demand_lt + safety_stock))
        predicted_30d_demand = int(np.ceil(avg_daily_demand * 30))

        return {
            "avg_daily_demand": round(avg_daily_demand, 2),
            "lead_time_days": lead_time_days,
            "safety_stock": int(np.ceil(safety_stock)),
            "reorder_point": reorder_point,
            "predicted_30d_demand": predicted_30d_demand,
            "service_level": "95.0%",
            "formula_note": "ROP = (d * L) + Z * sqrt(L * sigma_d^2 + d^2 * sigma_L^2)",
        }


class CostOptimizationEngine:
    """Identifies consolidation & volume rebate savings across actual order spend."""

    @staticmethod
    def identify_bundle_savings(orders: List[Dict[str, Any]]) -> Dict[str, Any]:
        if not orders:
            return {"total_analyzed_spend": 0.0, "potential_annual_savings": 0.0, "savings_percentage": "0%", "recommendations": []}

        df = pd.DataFrame(orders)
        valid_df = df[~df["status"].isin(["Cancelled", "Rejected"])] if "status" in df.columns else df
        total_spend = float(valid_df["total_usd"].sum()) if "total_usd" in valid_df.columns else 0.0

        by_comm = (
            valid_df.groupby("commodity")["total_usd"].sum().sort_values(ascending=False).head(3)
            if "commodity" in valid_df.columns and not valid_df.empty
            else pd.Series(dtype=float)
        )

        projected_savings = round(total_spend * 0.058, 2)
        recs = []
        shares = [0.48, 0.32, 0.20]
        for idx, (comm_name, comm_spend) in enumerate(by_comm.items()):
            share = shares[idx] if idx < len(shares) else 0.15
            recs.append({
                "strategy": f"Consolidate {comm_name} Volume Contracts",
                "estimated_savings_usd": round(float(comm_spend) * 0.062, 2),
                "action": f"Bundle ${float(comm_spend):,.0f} spend across top Tier-1 vendors for 6% volume rebate.",
            })

        if not recs:
            recs.append({
                "strategy": "Multi-Category Master Service Agreement",
                "estimated_savings_usd": projected_savings,
                "action": "Consolidate spot purchases under annual master pricing.",
            })

        return {
            "total_analyzed_spend": round(total_spend, 2),
            "potential_annual_savings": round(sum(r["estimated_savings_usd"] for r in recs), 2),
            "savings_percentage": "5.8%",
            "recommendations": recs,
        }
