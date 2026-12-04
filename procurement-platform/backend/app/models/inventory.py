"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/models/inventory.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Inventory and warehouse stock level database model
WHY: Manages physical parts, reorder thresholds, safety stock,
     and categories. Accessible by all roles including WORKER.
USED BY: backend/app/models/__init__.py, backend/app/routers/inventory.py,
         backend/app/services/ml_service.py
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Model Definition
# ═══════════════════════════════════════════════════════════════════

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, DateTime
from app.core.database import Base


class Inventory(Base):
    """
    Inventory item entity holding physical counts, category,
    unit cost, warehouse bin location, and reorder alerts.
    """
    __tablename__ = "inventory"

    id = Column(Integer, primary_key=True, index=True)
    item_name = Column(String(255), unique=True, index=True, nullable=False)
    stock_level = Column(Integer, nullable=False, default=0)
    reorder_point = Column(Integer, nullable=False, default=50)
    unit_price = Column(Float, nullable=False, default=0.0)
    category = Column(String(100), nullable=False, default="Raw Materials") # Electronics, Raw Materials, Mechanical, Packaging, Chemicals
    warehouse_location = Column(String(100), nullable=False, default="Warehouse A-1")
    status = Column(String(50), nullable=False, default="In Stock") # In Stock, Low Stock, Reorder Required, Out of Stock
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self):
        # Calculate calculated status if not explicitly overridden
        computed_status = "In Stock"
        if self.stock_level <= 0:
            computed_status = "Out of Stock"
        elif self.stock_level <= self.reorder_point:
            computed_status = "Reorder Required"
        elif self.stock_level <= self.reorder_point * 1.5:
            computed_status = "Low Stock"

        return {
            "id": self.id,
            "item_name": self.item_name,
            "stock_level": self.stock_level,
            "reorder_point": self.reorder_point,
            "unit_price": round(self.unit_price, 2),
            "category": self.category,
            "warehouse_location": self.warehouse_location,
            "status": self.status or computed_status,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
