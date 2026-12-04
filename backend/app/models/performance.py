"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/models/performance.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Monthly Supplier Performance tracking database model
WHY: Maintains historical time-series of quality, delivery, compliance,
     and cost metrics for trend analytics and predictive ML models.
USED BY: backend/app/models/__init__.py, backend/app/routers/analytics.py,
         backend/app/services/ml_service.py
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Model Definition
# ═══════════════════════════════════════════════════════════════════

from sqlalchemy import Column, Integer, String, Float, ForeignKey
from sqlalchemy.orm import relationship
from backend.app.core.database import Base


class SupplierPerformance(Base):
    """
    Monthly snapshot of vendor scorecard for longitudinal performance analysis.
    """
    __tablename__ = "supplier_performances"

    id = Column(Integer, primary_key=True, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id", ondelete="CASCADE"), nullable=False, index=True)
    month = Column(String(20), nullable=False)  # e.g. "2025-01", "2025-02"
    quality_score = Column(Float, nullable=False, default=90.0)
    delivery_score = Column(Float, nullable=False, default=90.0)
    compliance_rate = Column(Float, nullable=False, default=98.0)
    cost_variance = Column(Float, nullable=False, default=1.2)  # Percentage +/- against target contract

    # Relationships
    supplier = relationship("Supplier", back_populates="performances")

    def to_dict(self):
        return {
            "id": self.id,
            "supplier_id": self.supplier_id,
            "supplier_name": self.supplier.name if self.supplier else None,
            "month": self.month,
            "quality_score": round(self.quality_score, 1),
            "delivery_score": round(self.delivery_score, 1),
            "compliance_rate": round(self.compliance_rate, 1),
            "cost_variance": round(self.cost_variance, 2),
        }
