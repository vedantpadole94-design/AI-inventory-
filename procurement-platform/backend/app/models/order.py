"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/models/order.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Purchase Order database model
WHY: Tracks procurement orders, supplier links, financial expenditure,
     quantities, order dates, and delivery statuses.
USED BY: backend/app/models/__init__.py, backend/app/routers/orders.py,
         backend/app/services/ml_service.py
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Model Definition
# ═══════════════════════════════════════════════════════════════════

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.core.database import Base


class PurchaseOrder(Base):
    """
    Purchase Order entity representing committed procurement spend,
    item deliveries, and status tracking (Pending, Shipped, Delivered, Delayed).
    """
    __tablename__ = "purchase_orders"

    id = Column(Integer, primary_key=True, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id", ondelete="CASCADE"), nullable=False, index=True)
    item_name = Column(String(255), nullable=False)
    quantity = Column(Integer, nullable=False, default=1)
    total_usd = Column(Float, nullable=False, default=0.0)
    status = Column(String(50), nullable=False, default="Pending")  # Pending, Processing, Shipped, Delivered, Delayed, Cancelled
    order_date = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    expected_delivery = Column(DateTime, nullable=True)

    # Relationships
    supplier = relationship("Supplier", back_populates="purchase_orders")

    def to_dict(self):
        return {
            "id": self.id,
            "supplier_id": self.supplier_id,
            "supplier_name": self.supplier.name if self.supplier else None,
            "item_name": self.item_name,
            "quantity": self.quantity,
            "total_usd": round(self.total_usd, 2),
            "status": self.status,
            "order_date": self.order_date.isoformat() if self.order_date else None,
            "expected_delivery": self.expected_delivery.isoformat() if self.expected_delivery else None,
        }
