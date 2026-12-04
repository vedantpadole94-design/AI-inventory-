"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/custom_data.py
═══════════════════════════════════════════════════════════════════
PURPOSE: CSV Upload, Data Blending, and Custom Dataset Management Router
WHY: Allows Owners and Managers to ingest external procurement CSVs,
     inspect schema matches, configure blending modes (REPLACE, APPEND, CUSTOM),
     and make external files accessible to the AI Copilot.
USED BY: backend/app/main.py, frontend/src/pages/UploadPage.tsx
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Imports and Router Setup
# ═══════════════════════════════════════════════════════════════════

import os
import uuid
import json
import pandas as pd
from typing import List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.database import get_db
from backend.app.core.security import get_current_manager_or_owner
from backend.app.models.user import User
from backend.app.models.dataset import UploadedDataset
from backend.app.models.supplier import Supplier
from backend.app.models.order import PurchaseOrder
from backend.app.models.inventory import Inventory
from backend.app.schemas import DatasetResponse

router = APIRouter(prefix="/data", tags=["Custom Data & CSV Blending"])


# ═══════════════════════════════════════════════════════════════════
# SECTION: Helper Utilities
# ═══════════════════════════════════════════════════════════════════

def detect_target_table(columns: List[str]) -> Optional[str]:
    """
    Intelligently analyzes uploaded column headers to detect if they match
    suppliers, purchase_orders, or inventory.
    """
    lower_cols = [c.lower().strip() for c in columns]
    
    if any("supplier" in c or "vendor" in c for c in lower_cols) and any("quality" in c or "lead_time" in c for c in lower_cols):
        return "suppliers"
    elif any("order" in c or "quantity" in c for c in lower_cols) and any("total" in c or "usd" in c for c in lower_cols):
        return "purchase_orders"
    elif any("stock" in c or "reorder" in c or "sku" in c for c in lower_cols):
        return "inventory"
    
    return "custom"


# ═══════════════════════════════════════════════════════════════════
# SECTION: Endpoints
# ═══════════════════════════════════════════════════════════════════

@router.post("/upload")
async def upload_csv_dataset(
    file: UploadFile = File(...),
    blend_mode: str = Form("CUSTOM"), # REPLACE, APPEND, CUSTOM
    target_table: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_manager_or_owner)
):
    """
    Uploads and analyzes a CSV file.
    RBAC: Owner or Manager only.
    Parses with Pandas, generates statistical preview, and persists metadata.
    """
    if not file.filename.endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only valid comma-separated (.csv) files are supported."
        )

    # Generate unique stored filename
    stored_filename = f"{uuid.uuid4().hex}_{file.filename}"
    file_path = os.path.join(settings.UPLOAD_DIR, stored_filename)

    # Save to disk
    contents = await file.read()
    with open(file_path, "wb") as f:
        f.write(contents)

    # Parse with Pandas
    try:
        df = pd.read_csv(file_path)
    except Exception as e:
        if os.path.exists(file_path):
            os.remove(file_path)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Failed to parse CSV file: {str(e)}"
        )

    columns = [str(c) for c in df.columns.tolist()]
    row_count = len(df)
    inferred_target = target_table or detect_target_table(columns)

    # Preview first 5 rows as JSON
    preview_data = df.head(5).to_dict(orient="records")

    # Persist in database
    dataset_record = UploadedDataset(
        filename=stored_filename,
        original_name=file.filename,
        uploaded_by=current_user.id,
        upload_date=datetime.now(timezone.utc),
        row_count=row_count,
        column_names=json.dumps(columns),
        data_json=json.dumps(preview_data),
        blend_mode=blend_mode.upper(),
        target_table=inferred_target
    )
    db.add(dataset_record)
    db.commit()
    db.refresh(dataset_record)

    # If blend_mode is APPEND or REPLACE and matching known table, execute DB blend
    if blend_mode.upper() in ["APPEND", "REPLACE"] and inferred_target in ["suppliers", "purchase_orders", "inventory"]:
        _apply_table_blend(df, inferred_target, blend_mode.upper(), db)

    return {
        "message": "Dataset uploaded and processed successfully",
        "dataset": dataset_record.to_dict(),
        "preview": preview_data,
        "columns": columns,
        "row_count": row_count,
        "detected_target_table": inferred_target
    }


def _apply_table_blend(df: pd.DataFrame, target: str, mode: str, db: Session):
    """Executes database blending when columns match target schema."""
    try:
        if target == "suppliers":
            if mode == "REPLACE":
                db.query(Supplier).delete()
            for _, r in df.iterrows():
                supp = Supplier(
                    name=str(r.get("name", f"Supplier_{uuid.uuid4().hex[:6]}")),
                    country_code=str(r.get("country_code", "US"))[:10],
                    industry=str(r.get("industry", "Manufacturing")),
                    tier=str(r.get("tier", "Tier 2")),
                    quality_score=float(r.get("quality_score", 90.0)),
                    delivery_score=float(r.get("delivery_score", 90.0)),
                    risk_level=str(r.get("risk_level", "Low")),
                    spend_usd=float(r.get("spend_usd", 10000.0)),
                    lead_time_days=int(r.get("lead_time_days", 14)),
                    status=str(r.get("status", "Active")),
                    contact_email=str(r.get("contact_email", ""))
                )
                db.add(supp)
            db.commit()

        elif target == "inventory":
            if mode == "REPLACE":
                db.query(Inventory).delete()
            for _, r in df.iterrows():
                inv = Inventory(
                    item_name=str(r.get("item_name", f"Item_{uuid.uuid4().hex[:6]}")),
                    stock_level=int(r.get("stock_level", 100)),
                    reorder_point=int(r.get("reorder_point", 30)),
                    unit_price=float(r.get("unit_price", 50.0)),
                    category=str(r.get("category", "General")),
                    warehouse_location=str(r.get("warehouse_location", "Warehouse A")),
                    status=str(r.get("status", "In Stock"))
                )
                db.add(inv)
            db.commit()
    except Exception as ex:
        db.rollback()
        print(f"[_apply_table_blend] Warning during direct table sync: {ex}")


@router.get("/uploads", response_model=List[DatasetResponse])
def list_uploaded_datasets(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_manager_or_owner)
):
    """
    Returns list of all uploaded CSV datasets.
    Accessible to Owner and Manager.
    """
    datasets = db.query(UploadedDataset).order_by(UploadedDataset.upload_date.desc()).all()
    return [d.to_dict() for d in datasets]


@router.delete("/uploads/{dataset_id}")
def delete_uploaded_dataset(
    dataset_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_manager_or_owner)
):
    """
    Deletes an uploaded dataset and its associated file on disk.
    Accessible to Owner and Manager.
    """
    dataset = db.query(UploadedDataset).filter(UploadedDataset.id == dataset_id).first()
    if not dataset:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Dataset not found"
        )

    # Remove file on disk if exists
    file_path = os.path.join(settings.UPLOAD_DIR, dataset.filename)
    if os.path.exists(file_path):
        try:
            os.remove(file_path)
        except Exception:
            pass

    db.delete(dataset)
    db.commit()

    return {"message": "Dataset removed successfully", "id": dataset_id}
