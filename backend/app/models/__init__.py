"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/models/__init__.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Package index exporting all SQLAlchemy models
WHY: Ensures complete database schema registration under Base.metadata
     and provides unified imports for routers and seed scripts.
USED BY: backend/app/main.py, backend/app/routers/*, backend/app/services/*
═══════════════════════════════════════════════════════════════════
"""

from backend.app.core.database import Base
from backend.app.models.user import User
from backend.app.models.supplier import Supplier
from backend.app.models.order import PurchaseOrder
from backend.app.models.customer import Customer
from backend.app.models.inventory import Inventory
from backend.app.models.inventory_movement import InventoryMovement
from backend.app.models.risk import RiskAssessment
from backend.app.models.performance import SupplierPerformance
from backend.app.models.market import MarketPrice
from backend.app.models.edit_request import EditRequest
from backend.app.models.dataset import UploadedDataset
from backend.app.models.settings import Settings
from backend.app.models.audit_log import AuditLog

__all__ = [
    "Base",
    "User",
    "Supplier",
    "PurchaseOrder",
    "Customer",
    "Inventory",
    "InventoryMovement",
    "RiskAssessment",
    "SupplierPerformance",
    "MarketPrice",
    "EditRequest",
    "UploadedDataset",
    "Settings",
    "AuditLog",
]
