"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/models/risk.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Supplier Risk Assessment database model
WHY: Persists multi-dimensional risk scores (financial, operational,
     geopolitical) and mitigation strategies for risk matrix analysis.
USED BY: backend/app/models/__init__.py, backend/app/routers/analytics.py,
         backend/app/services/ml_service.py
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Model Definition
# ═══════════════════════════════════════════════════════════════════

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from backend.app.core.database import Base


class RiskAssessment(Base):
    """
    Risk Assessment entity evaluating financial, operational, and geopolitical
    vulnerabilities of a given supplier.
    """
    __tablename__ = "risk_assessments"

    id = Column(Integer, primary_key=True, index=True)
    supplier_id = Column(Integer, ForeignKey("suppliers.id", ondelete="CASCADE"), nullable=False, index=True)
    financial_risk = Column(Float, nullable=False, default=20.0)      # 0 (Safe) - 100 (Critical)
    operational_risk = Column(Float, nullable=False, default=20.0)    # 0 - 100
    geopolitical_risk = Column(Float, nullable=False, default=15.0)   # 0 - 100
    overall_risk_score = Column(Float, nullable=False, default=25.0)  # Weighted average composite
    assessment_date = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    mitigation_plan = Column(Text, nullable=True)

    # Relationships
    supplier = relationship("Supplier", back_populates="risk_assessments")

    def to_dict(self):
        return {
            "id": self.id,
            "supplier_id": self.supplier_id,
            "supplier_name": self.supplier.name if self.supplier else None,
            "financial_risk": round(self.financial_risk, 1),
            "operational_risk": round(self.operational_risk, 1),
            "geopolitical_risk": round(self.geopolitical_risk, 1),
            "overall_risk_score": round(self.overall_risk_score, 1),
            "assessment_date": self.assessment_date.isoformat() if self.assessment_date else None,
            "mitigation_plan": self.mitigation_plan or "Maintain active multi-sourcing contracts.",
        }
