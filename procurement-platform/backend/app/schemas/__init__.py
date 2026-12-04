"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/schemas/__init__.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Pydantic request/response data contracts and validation schemas
WHY: Provides type safety, OpenAPI schema documentation, and serialization
     between API clients and SQLAlchemy models.
USED BY: backend/app/routers/*.py
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Imports and Schemas
# ═══════════════════════════════════════════════════════════════════

from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List, Dict, Any
from datetime import datetime


# --- Auth & User Schemas ---
class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserRegister(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: str = "WORKER"

class RoleUpdate(BaseModel):
    role: str

class UserResponse(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    is_active: bool
    created_at: Optional[str] = None

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse


# --- Supplier Schemas ---
class SupplierBase(BaseModel):
    name: str
    country_code: str = "US"
    industry: str = "Manufacturing"
    tier: str = "Tier 1"
    quality_score: float = 90.0
    delivery_score: float = 90.0
    risk_level: str = "Low"
    spend_usd: float = 0.0
    lead_time_days: int = 14
    status: str = "Active"
    contact_email: Optional[str] = None

class SupplierCreate(SupplierBase):
    pass

class SupplierUpdate(BaseModel):
    name: Optional[str] = None
    country_code: Optional[str] = None
    industry: Optional[str] = None
    tier: Optional[str] = None
    quality_score: Optional[float] = None
    delivery_score: Optional[float] = None
    risk_level: Optional[str] = None
    spend_usd: Optional[float] = None
    lead_time_days: Optional[int] = None
    status: Optional[str] = None
    contact_email: Optional[str] = None

class SupplierResponse(SupplierBase):
    id: int
    created_at: Optional[str] = None

    class Config:
        from_attributes = True


# --- Order Schemas ---
class OrderBase(BaseModel):
    supplier_id: int
    item_name: str
    quantity: int
    total_usd: float
    status: str = "Pending"
    expected_delivery: Optional[str] = None

class OrderCreate(OrderBase):
    pass

class OrderUpdate(BaseModel):
    status: Optional[str] = None
    quantity: Optional[int] = None
    total_usd: Optional[float] = None
    expected_delivery: Optional[str] = None

class OrderResponse(OrderBase):
    id: int
    supplier_name: Optional[str] = None
    order_date: Optional[str] = None

    class Config:
        from_attributes = True


# --- Inventory Schemas ---
class InventoryBase(BaseModel):
    item_name: str
    stock_level: int
    reorder_point: int
    unit_price: float
    category: str
    warehouse_location: str
    status: Optional[str] = "In Stock"

class InventoryCreate(InventoryBase):
    pass

class InventoryUpdate(BaseModel):
    stock_level: Optional[int] = None
    reorder_point: Optional[int] = None
    unit_price: Optional[float] = None
    category: Optional[str] = None
    warehouse_location: Optional[str] = None
    status: Optional[str] = None

class InventoryResponse(InventoryBase):
    id: int
    updated_at: Optional[str] = None

    class Config:
        from_attributes = True


# --- Edit Request Schemas (Manager Approval Flow) ---
class EditRequestCreate(BaseModel):
    target_entity: str  # supplier, order, inventory, settings
    target_id: Optional[int] = None
    action_type: str = "UPDATE" # UPDATE, CREATE, DELETE
    requested_changes: Dict[str, Any]
    reason: Optional[str] = None

class EditRequestReview(BaseModel):
    review_comment: Optional[str] = None

class EditRequestResponse(BaseModel):
    id: int
    manager_id: int
    manager_name: Optional[str] = None
    manager_email: Optional[str] = None
    target_entity: str
    target_id: Optional[int] = None
    action_type: str
    requested_changes: str
    reason: Optional[str] = None
    status: str
    owner_id: Optional[int] = None
    owner_name: Optional[str] = None
    review_comment: Optional[str] = None
    created_at: Optional[str] = None
    reviewed_at: Optional[str] = None

    class Config:
        from_attributes = True


# --- Dataset & CSV Upload Schemas ---
class DatasetResponse(BaseModel):
    id: int
    filename: str
    original_name: str
    uploaded_by: int
    uploader_name: Optional[str] = None
    upload_date: Optional[str] = None
    row_count: int
    column_names: List[str]
    blend_mode: str
    target_table: Optional[str] = None

    class Config:
        from_attributes = True


# --- AI Copilot Schemas ---
class CopilotQuery(BaseModel):
    prompt: str
    dataset_ids: Optional[List[int]] = None

class CopilotResponse(BaseModel):
    answer: str
    chart_type: Optional[str] = None # bar, line, pie, None
    chart_data: Optional[List[Dict[str, Any]]] = None
    chart_title: Optional[str] = None
    citations: List[str] = []
    blended_sources: List[str] = []


# --- Settings Schemas ---
class SettingsUpdate(BaseModel):
    company_name: Optional[str] = None
    currency: Optional[str] = None
    theme: Optional[str] = None
    logo_url: Optional[str] = None
    allow_manager_uploads: Optional[bool] = None
    ai_model_name: Optional[str] = None

class SettingsResponse(BaseModel):
    id: int
    company_name: str
    currency: str
    theme: str
    logo_url: Optional[str] = None
    allow_manager_uploads: bool
    ai_model_name: str
    institution: str
    group_info: str
    updated_at: Optional[str] = None

    class Config:
        from_attributes = True
