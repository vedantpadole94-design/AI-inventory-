"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/models/inventory_movement.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Inventory Stock-In / Stock-Out / Adjustment Transaction Model
WHY: Maintains an immutable ledger of physical stock movements for auditability
     and demand forecasting.
USED BY: backend/app/models/__init__.py, backend/app/routers/inventory.py
═══════════════════════════════════════════════════════════════════
"""

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from backend.app.core.database import Base


class InventoryMovement(Base):
    """Transactional stock movement record."""
    __tablename__ = "inventory_movements"

    id = Column(Integer, primary_key=True, index=True)
    inventory_id = Column(Integer, ForeignKey("inventory.id", ondelete="CASCADE"), nullable=False, index=True)
    movement_type = Column(String(20), nullable=False)  # IN, OUT, ADJUST
    quantity_change = Column(Integer, nullable=False)
    previous_stock = Column(Integer, nullable=False)
    new_stock = Column(Integer, nullable=False)
    reference = Column(String(120), nullable=True)
    reason = Column(Text, nullable=True)
    performed_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False, index=True)

    inventory_item = relationship("Inventory", back_populates="movements")
    actor = relationship("User")

    def to_dict(self):
        return {
            "id": self.id,
            "inventory_id": self.inventory_id,
            "item_name": self.inventory_item.item_name if self.inventory_item else None,
            "movement_type": self.movement_type,
            "quantity_change": self.quantity_change,
            "previous_stock": self.previous_stock,
            "new_stock": self.new_stock,
            "reference": self.reference,
            "reason": self.reason,
            "performed_by": self.performed_by,
            "performed_by_name": self.actor.full_name if self.actor else "System",
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
