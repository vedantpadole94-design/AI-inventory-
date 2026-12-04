"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/schemas/__init__.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Pydantic request/response data contracts and validation schemas
WHY: Provides strict input validation, OpenAPI schema documentation,
     and consistent serialization across all API endpoints.
USED BY: backend/app/routers/*.py
═══════════════════════════════════════════════════════════════════
"""

from typing import Optional, List, Dict, Any
from pydantic import BaseModel, EmailStr, Field


# --- Auth & User Schemas ---
class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    full_name: str = Field(..., min_length=2, max_length=255)
    role: str = "WORKER"


class UserUpdate(BaseModel):
    full_name: Optional[str] = Field(None, min_length=2, max_length=255)
    role: Optional[str] = None
    is_active: Optional[bool] = None


class PasswordResetPayload(BaseModel):
    new_password: str = Field(..., min_length=6, max_length=128)


class RoleUpdate(BaseModel):
    role: str


class DemoLoginRequest(BaseModel):
    role: str


class UserResponse(BaseModel):
    id: int
    email: str
    full_name: str
    role: str
    is_active: bool
    last_login: Optional[str] = None
    created_at: Optional[str] = None

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse
    permissions: List[str] = []


# --- Supplier Schemas ---
class SupplierBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    country_code: str = Field(default="US", min_length=2, max_length=10)
    country_name: Optional[str] = "United States"
    industry: str = Field(default="Manufacturing", max_length=100)
    commodity: Optional[str] = Field(default="Semiconductor Silicon", max_length=100)
    tier: str = Field(default="Tier 1", max_length=50)
    quality_score: float = Field(default=90.0, ge=0.0, le=100.0)
    delivery_score: float = Field(default=90.0, ge=0.0, le=100.0)
    risk_level: str = Field(default="Low", max_length=50)
    spend_usd: float = Field(default=0.0, ge=0.0)
    lead_time_days: int = Field(default=14, ge=1, le=365)
    capacity_units: Optional[int] = Field(default=10000, ge=1)
    status: str = Field(default="Active", max_length=50)
    contact_email: Optional[str] = None


class SupplierCreate(SupplierBase):
    pass


class SupplierUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=255)
    country_code: Optional[str] = Field(None, min_length=2, max_length=10)
    country_name: Optional[str] = None
    industry: Optional[str] = None
    commodity: Optional[str] = None
    tier: Optional[str] = None
    quality_score: Optional[float] = Field(None, ge=0.0, le=100.0)
    delivery_score: Optional[float] = Field(None, ge=0.0, le=100.0)
    risk_level: Optional[str] = None
    spend_usd: Optional[float] = Field(None, ge=0.0)
    lead_time_days: Optional[int] = Field(None, ge=1, le=365)
    capacity_units: Optional[int] = Field(None, ge=1)
    status: Optional[str] = None
    contact_email: Optional[str] = None


class SupplierResponse(SupplierBase):
    id: int
    supplier_code: Optional[str] = None
    created_at: Optional[str] = None

    class Config:
        from_attributes = True


# --- Order Schemas ---
class OrderBase(BaseModel):
    supplier_id: int
    item_name: str = Field(..., min_length=2, max_length=255)
    commodity: Optional[str] = "Semiconductor Silicon"
    quantity: int = Field(..., ge=1)
    unit_price: Optional[float] = Field(default=0.0, ge=0.0)
    total_usd: float = Field(..., ge=0.0)
    status: str = "Pending Approval"
    payment_status: Optional[str] = "Pending"
    expected_delivery: Optional[str] = None
    notes: Optional[str] = None


class OrderCreate(OrderBase):
    pass


class OrderUpdate(BaseModel):
    status: Optional[str] = None
    payment_status: Optional[str] = None
    quantity: Optional[int] = Field(None, ge=1)
    unit_price: Optional[float] = Field(None, ge=0.0)
    total_usd: Optional[float] = Field(None, ge=0.0)
    commodity: Optional[str] = None
    expected_delivery: Optional[str] = None
    actual_delivery: Optional[str] = None
    notes: Optional[str] = None


class OrderStatusTransition(BaseModel):
    status: str
    actual_delivery: Optional[str] = None
    notes: Optional[str] = None


class OrderResponse(OrderBase):
    id: int
    po_number: Optional[str] = None
    supplier_name: Optional[str] = None
    order_date: Optional[str] = None
    actual_delivery: Optional[str] = None
    approved_by: Optional[int] = None
    approved_at: Optional[str] = None
    delay_probability: Optional[float] = None
    delivery_prediction: Optional[str] = None

    class Config:
        from_attributes = True


# --- Inventory & Movement Schemas ---
class InventoryBase(BaseModel):
    item_name: str = Field(..., min_length=2, max_length=255)
    supplier_id: Optional[int] = None
    commodity: Optional[str] = "Semiconductor Silicon"
    stock_level: int = Field(..., ge=0)
    available_stock: Optional[int] = Field(default=None, ge=0)
    reserved_quantity: Optional[int] = Field(default=0, ge=0)
    avg_daily_demand: Optional[float] = Field(default=5.0, ge=0.0)
    reorder_point: int = Field(..., ge=0)
    reorder_quantity: Optional[int] = Field(default=150, ge=1)
    unit_price: float = Field(..., ge=0.0)
    category: str = Field(..., min_length=2, max_length=100)
    warehouse_location: str = Field(..., min_length=2, max_length=100)
    status: Optional[str] = "Healthy"


class InventoryCreate(InventoryBase):
    pass


class InventoryUpdate(BaseModel):
    supplier_id: Optional[int] = None
    commodity: Optional[str] = None
    stock_level: Optional[int] = Field(None, ge=0)
    available_stock: Optional[int] = Field(None, ge=0)
    reserved_quantity: Optional[int] = Field(None, ge=0)
    avg_daily_demand: Optional[float] = Field(None, ge=0.0)
    reorder_point: Optional[int] = Field(None, ge=0)
    reorder_quantity: Optional[int] = Field(None, ge=1)
    unit_price: Optional[float] = Field(None, ge=0.0)
    category: Optional[str] = None
    warehouse_location: Optional[str] = None
    status: Optional[str] = None


class InventoryAdjustRequest(BaseModel):
    movement_type: str = Field(..., pattern="^(IN|OUT|ADJUST)$")
    quantity: int = Field(..., ge=0)
    reference: Optional[str] = None
    reason: Optional[str] = None


class InventoryResponse(InventoryBase):
    id: int
    material_code: Optional[str] = None
    supplier_name: Optional[str] = None
    updated_at: Optional[str] = None

    class Config:
        from_attributes = True


class InventoryMovementResponse(BaseModel):
    id: int
    inventory_id: int
    item_name: Optional[str] = None
    movement_type: str
    quantity_change: int
    previous_stock: int
    new_stock: int
    reference: Optional[str] = None
    reason: Optional[str] = None
    performed_by: Optional[int] = None
    performed_by_name: Optional[str] = None
    created_at: Optional[str] = None


# --- Edit Request Schemas (Manager Approval Flow) ---
class EditRequestCreate(BaseModel):
    target_entity: str
    target_id: Optional[int] = None
    action_type: str = "UPDATE"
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
    chart_type: Optional[str] = None
    chart_data: Optional[List[Dict[str, Any]]] = None
    chart_title: Optional[str] = None
    table_columns: Optional[List[str]] = None
    table_rows: Optional[List[Dict[str, Any]]] = None
    citations: List[str] = []
    blended_sources: List[str] = []
    mode: str = "deterministic"


# --- Supplier Recommendation Schemas ---
class SupplierRecommendationRequest(BaseModel):
    commodity: str = "Semiconductor Silicon"
    required_quantity: int = Field(default=500, ge=1)
    target_lead_time_days: int = Field(default=21, ge=1, le=365)
    weight_price: float = Field(default=0.25, ge=0.0, le=1.0)
    weight_quality: float = Field(default=0.25, ge=0.0, le=1.0)
    weight_delivery: float = Field(default=0.20, ge=0.0, le=1.0)
    weight_risk: float = Field(default=0.15, ge=0.0, le=1.0)
    weight_lead_time: float = Field(default=0.15, ge=0.0, le=1.0)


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


class AuditLogResponse(BaseModel):
    id: int
    user_id: Optional[int] = None
    user_email: str
    user_role: str
    action: str
    entity_type: str
    entity_id: Optional[str] = None
    details: Optional[str] = None
    ip_address: Optional[str] = None
    created_at: Optional[str] = None
