"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/models/customer.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Enterprise customer database model
WHY: Stores client accounts, industries, tiering, historical spend,
     and customer satisfaction metrics.
USED BY: backend/app/models/__init__.py, backend/app/routers/analytics.py
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Model Definition
# ═══════════════════════════════════════════════════════════════════

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, DateTime
from backend.app.core.database import Base


class Customer(Base):
    """
    Enterprise customer entity representing buyers of assembled goods or enterprise contracts.
    """
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True, index=True)
    company_name = Column(String(255), unique=True, index=True, nullable=False)
    industry = Column(String(100), nullable=False, default="Technology")
    tier = Column(String(50), nullable=False, default="Enterprise")  # Enterprise, Mid-Market, SMB
    total_spend = Column(Float, nullable=False, default=0.0)
    satisfaction_score = Column(Float, nullable=False, default=95.0)  # 0 to 100
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "company_name": self.company_name,
            "industry": self.industry,
            "tier": self.tier,
            "total_spend": round(self.total_spend, 2),
            "satisfaction_score": round(self.satisfaction_score, 1),
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
