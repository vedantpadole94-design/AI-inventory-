"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/models/order.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Purchase Order database model
WHY: Tracks procurement orders, supplier links, commodities, quantities,
     unit pricing, workflow statuses, approvals, and delivery dates.
USED BY: backend/app/models/__init__.py, backend/app/routers/orders.py,
         backend/app/services/ml_service.py
═══════════════════════════════════════════════════════════════════
"""

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base


class PurchaseOrder(Base):
    """
    Purchase Order entity tracking full lifecycle:
    Draft -> Pending Approval -> Approved -> In Transit -> Delivered
    plus Rejected, Cancelled, Delayed.
    """
    __tablename__ = "purchase_orders"

    id = Column(Integer, primary_key=True, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id", ondelete="CASCADE"), nullable=False, index=True)
    item_name = Column(String(255), nullable=False)
    commodity = Column(String(100), nullable=True, default="Semiconductor Silicon", index=True)
    quantity = Column(Integer, nullable=False, default=1)
    unit_price = Column(Float, nullable=True, default=0.0)
    total_usd = Column(Float, nullable=False, default=0.0)
    status = Column(String(50), nullable=False, default="Pending Approval", index=True)
    payment_status = Column(String(50), nullable=True, default="Pending")  # Unpaid, Pending, Paid, Refunded
    order_date = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False, index=True)
    expected_delivery = Column(DateTime, nullable=True)
    actual_delivery = Column(DateTime, nullable=True)
    approved_by = Column(Integer, nullable=True)
    approved_at = Column(DateTime, nullable=True)
    notes = Column(Text, nullable=True)

    supplier = relationship("Supplier", back_populates="purchase_orders")

    def to_dict(self):
        qty = self.quantity or 1
        computed_unit = self.unit_price if (self.unit_price and self.unit_price > 0) else round(self.total_usd / qty, 2)
        return {
            "id": self.id,
            "po_number": f"PO-{self.id:05d}" if self.id else None,
            "supplier_id": self.supplier_id,
            "supplier_name": self.supplier.name if self.supplier else None,
            "item_name": self.item_name,
            "commodity": self.commodity or (self.supplier.commodity if self.supplier else "General"),
            "quantity": self.quantity,
            "unit_price": round(computed_unit, 2),
            "total_usd": round(self.total_usd, 2),
            "status": self.status,
            "payment_status": self.payment_status or "Pending",
            "order_date": self.order_date.isoformat() if self.order_date else None,
            "expected_delivery": self.expected_delivery.isoformat() if self.expected_delivery else None,
            "actual_delivery": self.actual_delivery.isoformat() if self.actual_delivery else None,
            "approved_by": self.approved_by,
            "approved_at": self.approved_at.isoformat() if self.approved_at else None,
            "notes": self.notes,
        }
