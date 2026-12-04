"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/services/copilot_service.py
═══════════════════════════════════════════════════════════════════
PURPOSE: AI Copilot Service with Real Data Grounding, Charts & CSV Blending
WHY: Answers procurement questions directly from relational tables + blended
     CSV uploads, produces inline charts & tables, enforces strict RBAC,
     and optionally enhances phrasing via OpenAI/NVIDIA with automatic fallback.
USED BY: backend/app/routers/copilot.py
═══════════════════════════════════════════════════════════════════
"""

import json
import os
from typing import Any, Dict, List, Optional, Tuple
import numpy as np
import pandas as pd
from openai import OpenAI
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.models.dataset import UploadedDataset
from backend.app.models.inventory import Inventory
from backend.app.models.market import MarketPrice
from backend.app.models.order import PurchaseOrder
from backend.app.models.risk import RiskAssessment
from backend.app.models.supplier import Supplier
from backend.app.models.user import User
from backend.app.services.ml_service import (
    CommodityPriceForecaster,
    DeliveryDelayPredictor,
    SupplierPerformanceScorer,
    SupplierRecommendationEngine,
)


def _init_ai_client() -> Optional[Tuple[OpenAI, str]]:
    if settings.OPENAI_API_KEY:
        try:
            return OpenAI(base_url=settings.OPENAI_BASE_URL, api_key=settings.OPENAI_API_KEY), settings.OPENAI_MODEL
        except Exception:
            pass
    if settings.NVIDIA_API_KEY:
        try:
            return OpenAI(base_url=settings.NVIDIA_BASE_URL, api_key=settings.NVIDIA_API_KEY), settings.NVIDIA_MODEL
        except Exception:
            pass
    return None


class DataBlendingEngine:
    """Loads database tables into Pandas DataFrames and blends uploaded CSV datasets."""

    @staticmethod
    def load_base_dataframes(db: Session) -> Dict[str, pd.DataFrame]:
        suppliers = [s.to_dict() for s in db.query(Supplier).all()]
        orders = [o.to_dict() for o in db.query(PurchaseOrder).all()]
        inventory = [i.to_dict() for i in db.query(Inventory).all()]
        risks = [r.to_dict() for r in db.query(RiskAssessment).all()]
        market = [m.to_dict() for m in db.query(MarketPrice).all()]

        return {
            "suppliers": pd.DataFrame(suppliers) if suppliers else pd.DataFrame(),
            "orders": pd.DataFrame(orders) if orders else pd.DataFrame(),
            "inventory": pd.DataFrame(inventory) if inventory else pd.DataFrame(),
            "risks": pd.DataFrame(risks) if risks else pd.DataFrame(),
            "market": pd.DataFrame(market) if market else pd.DataFrame(),
        }

    @staticmethod
    def blend_uploaded_datasets(
        base_dfs: Dict[str, pd.DataFrame],
        db: Session,
        dataset_ids: Optional[List[int]] = None,
    ) -> Tuple[Dict[str, pd.DataFrame], List[str]]:
        citations = ["Database: Core Procurement Tables"]
        query = db.query(UploadedDataset)
        if dataset_ids:
            query = query.filter(UploadedDataset.id.in_(dataset_ids))

        for record in query.all():
            file_path = os.path.join(settings.UPLOAD_DIR, record.filename)
            if not os.path.exists(file_path):
                continue
            try:
                uploaded_df = pd.read_csv(file_path)
                citations.append(f"Uploaded CSV: {record.original_name} ({len(uploaded_df)} rows)")
                target = record.target_table or "custom"
                blend_mode = (record.blend_mode or "CUSTOM").upper()
                if target in base_dfs:
                    if blend_mode == "REPLACE":
                        base_dfs[target] = uploaded_df
                    elif blend_mode == "APPEND":
                        base_dfs[target] = pd.concat([base_dfs[target], uploaded_df], ignore_index=True)
                    else:
                        base_dfs[f"uploaded_{record.id}"] = uploaded_df
                else:
                    base_dfs[f"uploaded_{record.id}"] = uploaded_df
            except Exception as err:
                print(f"[DataBlendingEngine] Error reading {record.filename}: {err}")

        return base_dfs, citations


class CopilotService:
    """Data-grounded AI Copilot orchestrator with deterministic analytics and optional LLM layer."""

    FINANCIAL_KEYWORDS = [
        "spend", "cost", "price", "revenue", "dollar", "usd", "margin",
        "financial", "budget", "expensive", "cheapest", "total_usd", "ratio",
    ]

    @classmethod
    def execute_query(
        cls,
        prompt: str,
        user: User,
        db: Session,
        dataset_ids: Optional[List[int]] = None,
    ) -> Dict[str, Any]:
        lower = prompt.lower().strip()

        # Strict RBAC enforcement for WORKER
        if user.role == "WORKER":
            has_fin = any(kw in lower for kw in cls.FINANCIAL_KEYWORDS)
            has_restricted = any(kw in lower for kw in ["supplier", "vendor", "contract", "owner", "manager", "risk", "commodity", "order", "spend"])
            if has_fin or has_restricted:
                return {
                    "answer": (
                        "Access Restricted by RBAC Policy: Your role (`WORKER`) is authorized for warehouse "
                        "inventory and physical stock queries only. Supplier scorecards, financial spend, "
                        "risk analytics, and commodity pricing require `DATA_ANALYST`, `MANAGER`, or `OWNER` access."
                    ),
                    "chart_type": None,
                    "chart_data": None,
                    "chart_title": None,
                    "table_columns": None,
                    "table_rows": None,
                    "citations": ["RBAC Security Policy"],
                    "blended_sources": [],
                    "mode": "rbac_blocked",
                }

        base_dfs = DataBlendingEngine.load_base_dataframes(db)
        blended_dfs, citations = DataBlendingEngine.blend_uploaded_datasets(base_dfs, db, dataset_ids)

        deterministic = cls._solve_deterministically(lower, prompt, blended_dfs, db)

        # Optional LLM polish strictly grounded in verified factual payload (falls back automatically)
        mode = "deterministic"
        ai_pair = _init_ai_client()
        if ai_pair is not None:
            client, model_name = ai_pair
            try:
                system_prompt = (
                    "You are SmartProcure AI Copilot. Rewrite and refine the verified procurement analysis below "
                    "into a crisp executive response. NEVER invent or alter any numbers, supplier names, or metrics "
                    "outside the verified data provided.\n\n"
                    f"User Role: {user.role}\n"
                    f"Verified Analysis: {deterministic['answer']}\n"
                    f"Data Sources: {', '.join(citations)}"
                )
                resp = client.chat.completions.create(
                    model=model_name,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": prompt},
                    ],
                    temperature=0.2,
                    max_tokens=450,
                )
                llm_text = resp.choices[0].message.content
                if llm_text and llm_text.strip():
                    deterministic["answer"] = llm_text.strip()
                    mode = f"llm_grounded:{model_name}"
            except Exception:
                mode = "deterministic_fallback"

        return {
            **deterministic,
            "citations": citations,
            "blended_sources": [c for c in citations if "Uploaded" in c],
            "mode": mode,
        }

    @classmethod
    def _solve_deterministically(
        cls,
        lower: str,
        raw_prompt: str,
        dfs: Dict[str, pd.DataFrame],
        db: Session,
    ) -> Dict[str, Any]:
        sup_df = dfs.get("suppliers", pd.DataFrame())
        ord_df = dfs.get("orders", pd.DataFrame())
        inv_df = dfs.get("inventory", pd.DataFrame())
        risk_df = dfs.get("risks", pd.DataFrame())
        mkt_df = dfs.get("market", pd.DataFrame())

        # 1. Inventory / Reorder questions (also accessible to WORKER)
        if any(k in lower for k in ["reorder", "inventory", "stock", "low stock", "out of stock", "warehouse"]):
            if inv_df.empty:
                return {"answer": "No inventory items are currently tracked.", "chart_type": None, "chart_data": None, "chart_title": None}
            low_df = inv_df[inv_df["stock_level"] <= inv_df["reorder_point"]].sort_values("stock_level")
            cat_counts = inv_df.groupby("category")["stock_level"].sum().reset_index()
            cat_counts.columns = ["name", "value"]
            top_rows = [
                {
                    "Material": r["item_name"],
                    "Stock": int(r["stock_level"]),
                    "Reorder Point": int(r["reorder_point"]),
                    "Status": r["status"],
                }
                for _, r in low_df.head(8).iterrows()
            ]
            return {
                "answer": (
                    f"Inventory tracks **{len(inv_df)} materials** totaling **{int(inv_df['stock_level'].sum()):,} units**. "
                    f"**{len(low_df)} items** are at or below their reorder point and require replenishment "
                    f"(including {len(inv_df[inv_df['stock_level'] <= 0])} out-of-stock SKUs)."
                ),
                "chart_type": "bar",
                "chart_title": "Total Stock Units by Category",
                "chart_data": cat_counts.to_dict(orient="records"),
                "table_columns": ["Material", "Stock", "Reorder Point", "Status"],
                "table_rows": top_rows,
            }

        # 2. Predicted commodity prices
        if any(k in lower for k in ["predict", "forecast", "commodity price", "market price", "lithium", "copper", "silicon"]):
            target_comm = "Lithium Carbonate"
            for comm_name in mkt_df["commodity"].unique() if not mkt_df.empty else []:
                if comm_name.lower().split()[0] in lower:
                    target_comm = comm_name
                    break
            recs = mkt_df[mkt_df["commodity"] == target_comm].to_dict(orient="records") if not mkt_df.empty else []
            fc = CommodityPriceForecaster.forecast_prices(target_comm, recs, horizon_periods=6)
            chart_pts = [{"date": f["date"][:7], "value": f["predicted_price"]} for f in fc["forecast"]]
            rows = [
                {
                    "Period": f["date"][:7],
                    "Predicted Price": f"${f['predicted_price']:,.2f}",
                    "95% Interval": f"${f['lower_bound']:,.0f} - ${f['upper_bound']:,.0f}",
                }
                for f in fc["forecast"]
            ]
            ev = fc.get("evaluation") or {}
            mae_note = f" (Temporal validation MAE: ${ev['mae']:,.2f}, MAPE: {ev['mape_pct']}%)" if "mae" in ev else ""
            return {
                "answer": (
                    f"For **{target_comm}** (current synthetic spot price **${fc['current_price']:,.2f} {fc['unit']}**), "
                    f"the 6-month Ridge time-series forecast projects **${fc['forecast'][-1]['predicted_price']:,.2f} {fc['unit']}**"
                    f"{mae_note}."
                ),
                "chart_type": "line",
                "chart_title": f"{target_comm} 6-Month Predicted Price ({fc['unit']})",
                "chart_data": chart_pts,
                "table_columns": ["Period", "Predicted Price", "95% Interval"],
                "table_rows": rows,
            }

        # 3. Purchase orders at risk of delay
        if any(k in lower for k in ["delay", "late", "at risk", "at-risk"]):
            scored = DeliveryDelayPredictor.score_active_orders(db, limit=8)
            at_risk = scored["orders_at_risk"]
            rows = [
                {
                    "PO": r["po_number"],
                    "Supplier": r["supplier_name"],
                    "Commodity": r["commodity"],
                    "Delay Prob": f"{round(r['delay_probability'] * 100)}%",
                    "Status": r["risk_status"],
                }
                for r in at_risk
            ]
            chart_pts = [{"name": r["po_number"], "value": round(r["delay_probability"] * 100, 1)} for r in at_risk[:6]]
            return {
                "answer": (
                    f"The ML Delivery Delay Predictor analyzed **{scored['total_active_orders']} active orders** "
                    f"and flagged **{scored['high_risk_count']} high-delay-risk orders** (>=60% probability). "
                    f"Top risk order is **{at_risk[0]['po_number']}** ({at_risk[0]['supplier_name']}) at "
                    f"**{round(at_risk[0]['delay_probability'] * 100)}%** delay probability."
                    if at_risk else "No active purchase orders are currently flagged at risk."
                ),
                "chart_type": "bar" if chart_pts else None,
                "chart_title": "Highest Delay Probability Active POs (%)" if chart_pts else None,
                "chart_data": chart_pts or None,
                "table_columns": ["PO", "Supplier", "Commodity", "Delay Prob", "Status"] if rows else None,
                "table_rows": rows or None,
            }

        # 4. Supplier selection / recommendation
        if any(k in lower for k in ["select", "recommend", "best supplier for", "new purchase", "choose"]):
            rec = SupplierRecommendationEngine.recommend(
                db=db,
                commodity="Semiconductor Silicon",
                required_quantity=500,
                target_lead_time_days=21,
                weights={"weight_price": 0.25, "weight_quality": 0.25, "weight_delivery": 0.20, "weight_risk": 0.15, "weight_lead_time": 0.15},
            )
            best = rec["recommended_supplier"]
            cands = ([best] if best else []) + rec["alternatives"][:4]
            rows = [
                {
                    "Supplier": c["name"],
                    "Score": c["recommendation_score"],
                    "Lead Time": f"{c['lead_time_days']}d",
                    "Est. Unit Price": f"${c['estimated_unit_price']:,.2f}",
                    "Reason": c["explanation"],
                }
                for c in cands
            ]
            return {
                "answer": (
                    f"For a new procurement request, **{best['name']}** ({best['country_code']}, {best['tier']}) "
                    f"ranks #1 with an overall recommendation score of **{best['recommendation_score']}/100**. "
                    f"Rationale: {best['explanation']}."
                    if best else "No eligible active suppliers matched the criteria."
                ),
                "chart_type": "bar" if cands else None,
                "chart_title": "Top Recommended Suppliers (Composite Score)",
                "chart_data": [{"name": c["name"][:18], "value": c["recommendation_score"]} for c in cands] if cands else None,
                "table_columns": ["Supplier", "Score", "Lead Time", "Est. Unit Price", "Reason"] if rows else None,
                "table_rows": rows or None,
            }

        # 5. High-risk suppliers
        if "high-risk" in lower or "high risk" in lower or ("risk" in lower and "supplier" in lower):
            high_sup = sup_df[sup_df["risk_level"].isin(["High", "Critical"])].sort_values("delivery_score") if not sup_df.empty else pd.DataFrame()
            tier_counts = sup_df["risk_level"].value_counts().reset_index() if not sup_df.empty else pd.DataFrame()
            if not tier_counts.empty:
                tier_counts.columns = ["name", "value"]
            rows = [
                {
                    "Supplier": r["name"],
                    "Country": r["country_code"],
                    "Delivery SLA": f"{r['delivery_score']}%",
                    "Quality": f"{r['quality_score']}%",
                    "Risk": r["risk_level"],
                }
                for _, r in high_sup.head(8).iterrows()
            ]
            return {
                "answer": (
                    f"There are currently **{len(high_sup)} High/Critical-risk suppliers** out of {len(sup_df)} total vendors. "
                    f"Key risk drivers include delivery scores below 85%, extended lead times, and regional corridor exposure."
                ),
                "chart_type": "pie" if not tier_counts.empty else None,
                "chart_title": "Supplier Risk Tier Distribution",
                "chart_data": tier_counts.to_dict(orient="records") if not tier_counts.empty else None,
                "table_columns": ["Supplier", "Country", "Delivery SLA", "Quality", "Risk"] if rows else None,
                "table_rows": rows or None,
            }

        # 6. Poor delivery performance
        if any(k in lower for k in ["poor delivery", "worst delivery", "low delivery", "delivery performance"]):
            poor = sup_df.sort_values("delivery_score", ascending=True).head(8) if not sup_df.empty else pd.DataFrame()
            rows = [
                {
                    "Supplier": r["name"],
                    "Delivery SLA": f"{r['delivery_score']}%",
                    "Lead Time": f"{int(r['lead_time_days'])}d",
                    "Risk": r["risk_level"],
                }
                for _, r in poor.iterrows()
            ]
            return {
                "answer": (
                    f"The bottom 8 suppliers by on-time delivery SLA range from **{poor['delivery_score'].min():.1f}%** "
                    f"to **{poor['delivery_score'].max():.1f}%** (platform average: **{sup_df['delivery_score'].mean():.1f}%**)."
                    if not poor.empty else "No supplier delivery records found."
                ),
                "chart_type": "bar" if not poor.empty else None,
                "chart_title": "Lowest Delivery SLA Suppliers (%)",
                "chart_data": [{"name": str(r["name"])[:16], "value": float(r["delivery_score"])} for _, r in poor.head(6).iterrows()] if not poor.empty else None,
                "table_columns": ["Supplier", "Delivery SLA", "Lead Time", "Risk"] if rows else None,
                "table_rows": rows or None,
            }

        # 7. Price-to-quality ratio
        if any(k in lower for k in ["price-to-quality", "price to quality", "value", "cost competitiveness"]):
            scored = SupplierPerformanceScorer.score_suppliers(
                db, weights={"delivery": 0.15, "quality": 0.40, "cost": 0.35, "lead_time": 0.05, "reliability": 0.05}
            )[:8]
            rows = [
                {
                    "Supplier": s["name"],
                    "Quality": f"{s['components']['quality_score']}%",
                    "Cost Score": f"{s['components']['cost_competitiveness']}",
                    "Value Index": s["composite_score"],
                }
                for s in scored
            ]
            return {
                "answer": (
                    f"**{scored[0]['name']}** leads in price-to-quality ratio with a value index of **{scored[0]['composite_score']}/100** "
                    f"(Quality: {scored[0]['components']['quality_score']}%, Cost Competitiveness: {scored[0]['components']['cost_competitiveness']})."
                    if scored else "Insufficient data to compute price-to-quality ratio."
                ),
                "chart_type": "bar" if scored else None,
                "chart_title": "Top Suppliers by Price-to-Quality Value Index",
                "chart_data": [{"name": s["name"][:16], "value": s["composite_score"]} for s in scored[:6]] if scored else None,
                "table_columns": ["Supplier", "Quality", "Cost Score", "Value Index"] if rows else None,
                "table_rows": rows or None,
            }

        # 8. Top rated suppliers
        if any(k in lower for k in ["top rated", "top-rated", "best supplier", "highest rated", "top supplier"]):
            scored = SupplierPerformanceScorer.score_suppliers(db)[:8]
            rows = [
                {
                    "Supplier": s["name"],
                    "Tier": s["tier"],
                    "Quality": f"{s['components']['quality_score']}%",
                    "Delivery": f"{s['components']['delivery_score']}%",
                    "Composite": s["composite_score"],
                }
                for s in scored
            ]
            return {
                "answer": (
                    f"Our highest-rated supplier is **{scored[0]['name']}** (Grade **{scored[0]['grade']}**, "
                    f"Composite Score **{scored[0]['composite_score']}/100**), followed by **{scored[1]['name']}** ({scored[1]['composite_score']})."
                    if len(scored) >= 2 else "No supplier scorecard records available."
                ),
                "chart_type": "bar" if scored else None,
                "chart_title": "Top Rated Suppliers (Composite Score)",
                "chart_data": [{"name": s["name"][:16], "value": s["composite_score"]} for s in scored[:6]] if scored else None,
                "table_columns": ["Supplier", "Tier", "Quality", "Delivery", "Composite"] if rows else None,
                "table_rows": rows or None,
            }

        # 9. Highest spending commodity
        if "commodity" in lower and ("spend" in lower or "highest" in lower or "top" in lower):
            valid_ord = ord_df[~ord_df["status"].isin(["Cancelled", "Rejected"])] if not ord_df.empty else pd.DataFrame()
            if valid_ord.empty or "commodity" not in valid_ord.columns:
                return {"answer": "No commodity spend records found.", "chart_type": None, "chart_data": None, "chart_title": None}
            comm_spend = valid_ord.groupby("commodity")["total_usd"].sum().sort_values(ascending=False).reset_index()
            comm_spend.columns = ["name", "value"]
            top_c = comm_spend.iloc[0]
            rows = [
                {"Commodity": r["name"], "Total Spend": f"${r['value']:,.2f}"}
                for _, r in comm_spend.head(8).iterrows()
            ]
            return {
                "answer": (
                    f"**{top_c['name']}** has the highest procurement spend at **${top_c['value']:,.2f} USD** "
                    f"({(top_c['value'] / comm_spend['value'].sum()) * 100:.1f}% of total active order spend)."
                ),
                "chart_type": "bar",
                "chart_title": "Procurement Spend by Commodity (USD)",
                "chart_data": [{"name": str(r["name"])[:16], "value": round(float(r["value"]), 2)} for _, r in comm_spend.head(7).iterrows()],
                "table_columns": ["Commodity", "Total Spend"],
                "table_rows": rows,
            }

        # 10. Monthly spending trend
        if any(k in lower for k in ["monthly", "trend", "spending over time", "spend over time"]):
            valid_ord = ord_df[~ord_df["status"].isin(["Cancelled", "Rejected"])].copy() if not ord_df.empty else pd.DataFrame()
            if valid_ord.empty:
                return {"answer": "No historical orders available to compute monthly trend.", "chart_type": None, "chart_data": None, "chart_title": None}
            valid_ord["month"] = pd.to_datetime(valid_ord["order_date"]).dt.strftime("%Y-%m")
            monthly = valid_ord.groupby("month")["total_usd"].sum().sort_index().tail(12).reset_index()
            monthly.columns = ["date", "value"]
            avg_m = float(monthly["value"].mean())
            latest_m = monthly.iloc[-1]
            return {
                "answer": (
                    f"Over the last {len(monthly)} months, average monthly procurement spend is **${avg_m:,.2f} USD**. "
                    f"The most recent month (**{latest_m['date']}**) recorded **${latest_m['value']:,.2f} USD**."
                ),
                "chart_type": "line",
                "chart_title": "Monthly Procurement Spending Trend (USD)",
                "chart_data": [{"date": r["date"], "value": round(float(r["value"]), 2)} for _, r in monthly.iterrows()],
                "table_columns": ["Month", "Spend (USD)"],
                "table_rows": [{"Month": r["date"], "Spend (USD)": f"${r['value']:,.2f}"} for _, r in monthly.tail(6).iterrows()],
            }

        # 11. How many suppliers
        if any(k in lower for k in ["how many supplier", "total supplier", "count of supplier"]):
            total = len(sup_df)
            active = int((sup_df["status"] == "Active").sum()) if "status" in sup_df.columns and not sup_df.empty else total
            avg_q = round(float(sup_df["quality_score"].mean()), 1) if "quality_score" in sup_df.columns and not sup_df.empty else 0.0
            avg_d = round(float(sup_df["delivery_score"].mean()), 1) if "delivery_score" in sup_df.columns and not sup_df.empty else 0.0
            tier_counts = sup_df["tier"].value_counts().reset_index() if "tier" in sup_df.columns and not sup_df.empty else pd.DataFrame()
            if not tier_counts.empty:
                tier_counts.columns = ["name", "value"]
            return {
                "answer": (
                    f"We have **{total} total suppliers** in the blended registry (**{active} Active**), "
                    f"spanning {sup_df['country_code'].nunique() if 'country_code' in sup_df.columns else 0} countries. "
                    f"Average quality score is **{avg_q}%** and average on-time delivery score is **{avg_d}%**."
                ),
                "chart_type": "pie" if not tier_counts.empty else None,
                "chart_title": "Supplier Tier Distribution",
                "chart_data": tier_counts.to_dict(orient="records") if not tier_counts.empty else None,
                "table_columns": None,
                "table_rows": None,
            }

        # 12. Total procurement spend
        if any(k in lower for k in ["total spend", "procurement spend", "how much spend", "total procurement"]):
            valid_ord = ord_df[~ord_df["status"].isin(["Cancelled", "Rejected"])] if not ord_df.empty else pd.DataFrame()
            total_ord_spend = float(valid_ord["total_usd"].sum()) if not valid_ord.empty else 0.0
            tier_spend = sup_df.groupby("tier")["spend_usd"].sum().reset_index() if not sup_df.empty else pd.DataFrame()
            if not tier_spend.empty:
                tier_spend.columns = ["name", "value"]
            return {
                "answer": (
                    f"Cumulative active procurement spend across **{len(valid_ord):,} valid purchase orders** "
                    f"is **${total_ord_spend:,.2f} USD** across **{len(sup_df)} suppliers**."
                ),
                "chart_type": "pie" if not tier_spend.empty else None,
                "chart_title": "Committed Spend by Supplier Tier",
                "chart_data": tier_spend.to_dict(orient="records") if not tier_spend.empty else None,
                "table_columns": None,
                "table_rows": None,
            }

        # Default general grounded overview
        total_sup = len(sup_df)
        total_ord = len(ord_df)
        total_spend = float(ord_df["total_usd"].sum()) if not ord_df.empty and "total_usd" in ord_df.columns else 0.0
        low_inv = int((inv_df["stock_level"] <= inv_df["reorder_point"]).sum()) if not inv_df.empty else 0
        return {
            "answer": (
                f"Live Blended Summary for *\"{raw_prompt}\"*:\n\n"
                f"• **Suppliers:** {total_sup} vendors\n"
                f"• **Purchase Orders:** {total_ord:,} orders (${total_spend:,.2f} USD)\n"
                f"• **Inventory Alerts:** {low_inv} materials at/below reorder point\n\n"
                f"Try asking about high-risk suppliers, delayed purchase orders, commodity price forecasts, or supplier recommendations."
            ),
            "chart_type": None,
            "chart_data": None,
            "chart_title": None,
            "table_columns": None,
            "table_rows": None,
        }
