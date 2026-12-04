"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/models/inventory.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Inventory and warehouse stock level database model
WHY: Manages physical parts, available/reserved quantities, daily demand,
     reorder levels/quantities, and supplier linkages.
USED BY: backend/app/models/__init__.py, backend/app/routers/inventory.py,
         backend/app/services/ml_service.py
═══════════════════════════════════════════════════════════════════
"""

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from backend.app.core.database import Base


def compute_inventory_status(stock_level: int, reorder_point: int) -> str:
    """Computes canonical inventory status consistently from stock vs reorder threshold."""
    if stock_level <= 0:
        return "Out of Stock"
    if stock_level <= max(1, int(reorder_point * 0.5)):
        return "Critical"
    if stock_level <= reorder_point:
        return "Low Stock"
    return "Healthy"


class Inventory(Base):
    """
    Inventory item entity holding physical counts, available/reserved units,
    demand velocity, reorder levels, and warehouse bin locations.
    """
    __tablename__ = "inventory"

    id = Column(Integer, primary_key=True, index=True)
    item_name = Column(String(255), unique=True, index=True, nullable=False)
    supplier_id = Column(Integer, ForeignKey("suppliers.id", ondelete="SET NULL"), nullable=True, index=True)
    commodity = Column(String(100), nullable=True, default="Semiconductor Silicon")
    stock_level = Column(Integer, nullable=False, default=0)
    available_stock = Column(Integer, nullable=True, default=0)
    reserved_quantity = Column(Integer, nullable=True, default=0)
    avg_daily_demand = Column(Float, nullable=True, default=5.0)
    reorder_point = Column(Integer, nullable=False, default=50)
    reorder_quantity = Column(Integer, nullable=True, default=150)
    unit_price = Column(Float, nullable=False, default=0.0)
    category = Column(String(100), nullable=False, default="Raw Materials")
    warehouse_location = Column(String(100), nullable=False, default="Warehouse A-1")
    status = Column(String(50), nullable=False, default="Healthy")
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    supplier = relationship("Supplier")
    movements = relationship("InventoryMovement", back_populates="inventory_item", cascade="all, delete-orphan")

    def to_dict(self):
        computed_status = compute_inventory_status(self.stock_level, self.reorder_point)
        reserved = self.reserved_quantity or 0
        available = self.available_stock if (self.available_stock is not None and self.available_stock >= 0) else max(0, self.stock_level - reserved)
        return {
            "id": self.id,
            "material_code": f"MAT-{self.id:04d}" if self.id else None,
            "item_name": self.item_name,
            "supplier_id": self.supplier_id,
            "supplier_name": self.supplier.name if self.supplier else None,
            "commodity": self.commodity or self.category,
            "stock_level": self.stock_level,
            "available_stock": available,
            "reserved_quantity": reserved,
            "avg_daily_demand": round(self.avg_daily_demand or 5.0, 2),
            "reorder_point": self.reorder_point,
            "reorder_quantity": self.reorder_quantity or max(50, self.reorder_point * 2),
            "unit_price": round(self.unit_price, 2),
            "category": self.category,
            "warehouse_location": self.warehouse_location,
            "status": computed_status,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
