"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/services/copilot_service.py
═══════════════════════════════════════════════════════════════════
PURPOSE: AI Copilot Service with Dynamic CSV Data Blending & RBAC Enforcement
WHY: Blends core database tables with uploaded CSV datasets in pandas,
     classifies user intent, synthesizes insights with NVIDIA Nemotron
     (via OpenAI SDK), enforces strict RBAC data restrictions, and
     generates inline chart payloads.
USED BY: backend/app/routers/copilot.py, backend/app/main.py
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Imports and Client Initialization
# ═══════════════════════════════════════════════════════════════════

import os
import json
import pandas as pd
import numpy as np
from typing import Dict, List, Any, Optional
from sqlalchemy.orm import Session
from openai import OpenAI

from app.core.config import settings
from app.models.supplier import Supplier
from app.models.order import PurchaseOrder
from app.models.inventory import Inventory
from app.models.risk import RiskAssessment
from app.models.market import MarketPrice
from app.models.dataset import UploadedDataset
from app.models.user import User

# Optional NVIDIA / OpenAI client
ai_client: Optional[OpenAI] = None
if settings.NVIDIA_API_KEY:
    try:
        ai_client = OpenAI(
            base_url=settings.NVIDIA_BASE_URL,
            api_key=settings.NVIDIA_API_KEY
        )
    except Exception as e:
        print(f"[CopilotService] AI Client initialization warning: {e}")


# ═══════════════════════════════════════════════════════════════════
# SECTION: Data Blending Engine (Pandas)
# ═══════════════════════════════════════════════════════════════════

class DataBlendingEngine:
    """
    Pulls core system tables into Pandas DataFrames and blends them
    with user-uploaded CSV datasets based on configured blend modes
    (REPLACE, APPEND, or CUSTOM).
    """

    @staticmethod
    def load_base_dataframes(db: Session) -> Dict[str, pd.DataFrame]:
        """
        Loads base tables into Pandas DataFrames for rapid querying.
        """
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
        dataset_ids: Optional[List[int]] = None
    ) -> (Dict[str, pd.DataFrame], List[str]):
        """
        Merges uploaded datasets into the base DataFrames based on blend_mode.
        Returns the updated dictionary of DataFrames and a list of blended citations.
        """
        citations = ["Database: Core Procurement Records"]
        query = db.query(UploadedDataset)
        if dataset_ids:
            query = query.filter(UploadedDataset.id.in_(dataset_ids))
        
        uploaded_records = query.all()
        for record in uploaded_records:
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
                print(f"[DataBlendingEngine] Error loading {record.filename}: {err}")

        return base_dfs, citations


# ═══════════════════════════════════════════════════════════════════
# SECTION: Copilot Query Processing & RBAC Governance
# ═══════════════════════════════════════════════════════════════════

class CopilotService:
    """
    Intelligent procurement copilot orchestrator. Enforces role restrictions,
    prepares blended statistical summaries, formats chart payloads, and queries
    NVIDIA Nemotron.
    """

    FINANCIAL_KEYWORDS = [
        "spend", "cost", "price", "revenue", "dollar", "usd", "margin",
        "financial", "budget", "expensive", "cheapest", "total_usd"
    ]

    @classmethod
    def execute_query(
        cls,
        prompt: str,
        user: User,
        db: Session,
        dataset_ids: Optional[List[int]] = None
    ) -> Dict[str, Any]:
        """
        Executes an AI copilot query against blended data while enforcing strict RBAC.
        """
        lower_prompt = prompt.lower()

        # 1. Strict RBAC Enforcement
        if user.role == "WORKER":
            # Workers cannot query financial or supplier data
            has_financial_intent = any(kw in lower_prompt for kw in cls.FINANCIAL_KEYWORDS)
            has_supplier_intent = any(kw in lower_prompt for kw in ["supplier", "vendor", "contract", "owner", "manager"])
            
            if has_financial_intent or has_supplier_intent:
                return {
                    "answer": (
                        f"🔒 **Access Restricted by RBAC Policy**\n\n"
                        f"Your current role is **{user.role}**. Workers are granted permission to access "
                        f"physical stock levels and inventory metrics only. Financial data, supplier scorecards, "
                        f"and procurement contracts require **DATA_ANALYST**, **MANAGER**, or **OWNER** privileges."
                    ),
                    "chart_type": None,
                    "chart_data": None,
                    "chart_title": None,
                    "citations": ["Enterprise RBAC Security Policy"],
                    "blended_sources": []
                }

        # 2. Blend Base + Uploaded Data
        base_dfs = DataBlendingEngine.load_base_dataframes(db)
        blended_dfs, citations = DataBlendingEngine.blend_uploaded_datasets(base_dfs, db, dataset_ids)

        suppliers_df = blended_dfs.get("suppliers", pd.DataFrame())
        orders_df = blended_dfs.get("orders", pd.DataFrame())
        inventory_df = blended_dfs.get("inventory", pd.DataFrame())

        # 3. Intent Detection & Statistical Context Formulation
        summary_stats = cls._compute_blended_metrics(blended_dfs)
        chart_result = cls._generate_chart_payload(lower_prompt, blended_dfs)

        # 4. Generate Answer via NVIDIA Nemotron or High-Fidelity Local Engine
        answer_text = cls._generate_ai_response(
            prompt=prompt,
            summary_stats=summary_stats,
            user_role=user.role,
            citations=citations
        )

        return {
            "answer": answer_text,
            "chart_type": chart_result.get("type"),
            "chart_data": chart_result.get("data"),
            "chart_title": chart_result.get("title"),
            "citations": citations,
            "blended_sources": [c for c in citations if "Uploaded" in c]
        }

    @staticmethod
    def _compute_blended_metrics(dfs: Dict[str, pd.DataFrame]) -> Dict[str, Any]:
        """Calculates fast blended metrics from DataFrames."""
        metrics = {}
        suppliers_df = dfs.get("suppliers", pd.DataFrame())
        orders_df = dfs.get("orders", pd.DataFrame())
        inventory_df = dfs.get("inventory", pd.DataFrame())

        if not suppliers_df.empty:
            metrics["total_suppliers"] = int(len(suppliers_df))
            metrics["avg_quality_score"] = round(float(suppliers_df["quality_score"].mean()), 1) if "quality_score" in suppliers_df.columns else 0.0
            metrics["avg_delivery_score"] = round(float(suppliers_df["delivery_score"].mean()), 1) if "delivery_score" in suppliers_df.columns else 0.0
            metrics["total_supplier_spend"] = round(float(suppliers_df["spend_usd"].sum()), 2) if "spend_usd" in suppliers_df.columns else 0.0

        if not orders_df.empty:
            metrics["total_orders"] = int(len(orders_df))
            metrics["total_order_spend"] = round(float(orders_df["total_usd"].sum()), 2) if "total_usd" in orders_df.columns else 0.0

        if not inventory_df.empty:
            metrics["total_skus"] = int(len(inventory_df))
            metrics["low_stock_items"] = int(len(inventory_df[inventory_df["stock_level"] <= inventory_df["reorder_point"]])) if "reorder_point" in inventory_df.columns else 0

        return metrics

    @classmethod
    def _generate_chart_payload(cls, prompt: str, dfs: Dict[str, pd.DataFrame]) -> Dict[str, Any]:
        """
        Determines appropriate chart visualization (bar, line, pie) based on query context.
        """
        suppliers_df = dfs.get("suppliers", pd.DataFrame())
        orders_df = dfs.get("orders", pd.DataFrame())
        inventory_df = dfs.get("inventory", pd.DataFrame())

        if any(w in prompt for w in ["supplier", "vendor", "tier"]) and not suppliers_df.empty:
            if "spend" in prompt and "spend_usd" in suppliers_df.columns:
                top_spenders = suppliers_df.sort_values(by="spend_usd", ascending=False).head(5)
                data = [{"name": str(r["name"])[:16], "value": float(r["spend_usd"])} for _, r in top_spenders.iterrows()]
                return {
                    "type": "bar",
                    "title": "Top 5 Suppliers by Spend (USD)",
                    "data": data
                }
            if "tier" in prompt and "tier" in suppliers_df.columns:
                tier_counts = suppliers_df["tier"].value_counts().reset_index()
                tier_counts.columns = ["name", "value"]
                return {
                    "type": "pie",
                    "title": "Supplier Tier Distribution",
                    "data": tier_counts.to_dict(orient="records")
                }

        if any(w in prompt for w in ["inventory", "stock", "warehouse"]) and not inventory_df.empty:
            if "category" in inventory_df.columns:
                cat_counts = inventory_df.groupby("category")["stock_level"].sum().reset_index()
                cat_counts.columns = ["name", "value"]
                return {
                    "type": "bar",
                    "title": "Stock Units by Category",
                    "data": cat_counts.to_dict(orient="records")
                }

        if any(w in prompt for w in ["order", "spend", "purchas"]) and not orders_df.empty:
            if "status" in orders_df.columns:
                status_counts = orders_df["status"].value_counts().reset_index()
                status_counts.columns = ["name", "value"]
                return {
                    "type": "pie",
                    "title": "Purchase Order Status Distribution",
                    "data": status_counts.to_dict(orient="records")
                }

        return {"type": None, "title": None, "data": None}

    @classmethod
    def _generate_ai_response(
        cls,
        prompt: str,
        summary_stats: Dict[str, Any],
        user_role: str,
        citations: List[str]
    ) -> str:
        """
        Synthesizes prompt with live metrics using NVIDIA Nemotron if available,
        or robust deterministic synthesis engine.
        """
        system_instructions = (
            f"You are SmartProcure AI Copilot, an elite enterprise procurement intelligence assistant "
            f"developed at Vishwakarma Institute of Technology (Group 12, Guide: Prof. Amruta Mankawade). "
            f"The user has role '{user_role}'. "
            f"Live blended data metrics: {json.dumps(summary_stats)}. "
            f"Active blended sources: {', '.join(citations)}. "
            f"Answer concisely, professionally, and quote relevant metrics accurately."
        )

        if ai_client and settings.NVIDIA_API_KEY:
            try:
                response = ai_client.chat.completions.create(
                    model=settings.NVIDIA_MODEL,
                    messages=[
                        {"role": "system", "content": system_instructions},
                        {"role": "user", "content": prompt}
                    ],
                    temperature=0.3,
                    max_tokens=500
                )
                return response.choices[0].message.content
            except Exception as e:
                print(f"[CopilotService] NVIDIA AI API fallback triggered: {e}")

        # Deterministic Intelligence Fallback
        lower = prompt.lower()
        if "how many supplier" in lower or "total supplier" in lower:
            count = summary_stats.get("total_suppliers", 0)
            avg_q = summary_stats.get("avg_quality_score", 0.0)
            avg_d = summary_stats.get("avg_delivery_score", 0.0)
            return (
                f"We currently have **{count} total suppliers** registered across the blended database. "
                f"Across all vendors, the average quality rating stands at **{avg_q}%** "
                f"with a delivery reliability benchmark of **{avg_d}%**."
            )
        elif "how much spend" in lower or "total spend" in lower or "financial" in lower:
            spend = summary_stats.get("total_supplier_spend", 0.0)
            orders = summary_stats.get("total_orders", 0)
            return (
                f"Total cumulative procurement expenditure across active contracts is **${spend:,.2f} USD** "
                f"spanning **{orders} purchase orders**."
            )
        elif "inventory" in lower or "stock" in lower or "reorder" in lower:
            skus = summary_stats.get("total_skus", 0)
            low = summary_stats.get("low_stock_items", 0)
            return (
                f"The inventory system currently tracks **{skus} unique SKUs**. "
                f"There are currently **{low} items at or below their automated reorder points** "
                f"requiring replenishment attention."
            )
        else:
            return (
                f"Analysis of blended dataset for prompt: *\"{prompt}\"*\n\n"
                f"• **Active Suppliers:** {summary_stats.get('total_suppliers', 'N/A')}\n"
                f"• **Total Tracked Spend:** ${summary_stats.get('total_supplier_spend', 0):,.2f} USD\n"
                f"• **Active Inventory SKUs:** {summary_stats.get('total_skus', 'N/A')}\n"
                f"• **Low Stock Alerts:** {summary_stats.get('low_stock_items', 0)} items\n\n"
                f"All metrics include both primary core databases and active blended custom CSV uploads."
            )
