"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/models/__init__.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Package index exporting all 11 SQLAlchemy models
WHY: Ensures complete database schema registration under Base.metadata
     and provides unified imports for routers and seed scripts.
USED BY: backend/app/main.py, backend/app/routers/*, backend/app/services/*
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Model Exports
# ═══════════════════════════════════════════════════════════════════

from app.core.database import Base
from app.models.user import User
from app.models.supplier import Supplier
from app.models.order import PurchaseOrder
from app.models.customer import Customer
from app.models.inventory import Inventory
from app.models.risk import RiskAssessment
from app.models.performance import SupplierPerformance
from app.models.market import MarketPrice
from app.models.edit_request import EditRequest
from app.models.dataset import UploadedDataset
from app.models.settings import Settings

__all__ = [
    "Base",
    "User",
    "Supplier",
    "PurchaseOrder",
    "Customer",
    "Inventory",
    "RiskAssessment",
    "SupplierPerformance",
    "MarketPrice",
    "EditRequest",
    "UploadedDataset",
    "Settings",
]
