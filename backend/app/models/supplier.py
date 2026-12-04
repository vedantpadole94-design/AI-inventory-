"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/models/supplier.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Supplier entity database model
WHY: Stores supplier metadata, performance scores (quality, delivery),
     risk tier, industry classification, and total spend.
USED BY: backend/app/models/__init__.py, backend/app/routers/suppliers.py,
         backend/app/services/ml_service.py
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Model Definition
# ═══════════════════════════════════════════════════════════════════

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, DateTime
from sqlalchemy.orm import relationship
from backend.app.core.database import Base


class Supplier(Base):
    """
    Supplier entity containing vendor profile, operational metrics,
    tiering (Tier 1, Tier 2, Strategic), and quality/delivery scores.
    """
    __tablename__ = "suppliers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), unique=True, index=True, nullable=False)
    country_code = Column(String(10), nullable=False, default="US")
    country_name = Column(String(100), nullable=True, default="United States")
    industry = Column(String(100), nullable=False, default="Manufacturing")
    commodity = Column(String(100), nullable=True, default="Semiconductor Silicon")
    tier = Column(String(50), nullable=False, default="Tier 1")
    quality_score = Column(Float, nullable=False, default=90.0)      # 0 to 100
    delivery_score = Column(Float, nullable=False, default=90.0)     # 0 to 100
    risk_level = Column(String(50), nullable=False, default="Low")   # Low, Medium, High, Critical
    spend_usd = Column(Float, nullable=False, default=0.0)
    lead_time_days = Column(Integer, nullable=False, default=14)
    capacity_units = Column(Integer, nullable=True, default=10000)
    status = Column(String(50), nullable=False, default="Active")     # Active, Onboarding, Suspended, Inactive, Archived
    contact_email = Column(String(255), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=True)

    # Relationships
    purchase_orders = relationship("PurchaseOrder", back_populates="supplier", cascade="all, delete-orphan")
    risk_assessments = relationship("RiskAssessment", back_populates="supplier", cascade="all, delete-orphan")
    performances = relationship("SupplierPerformance", back_populates="supplier", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "supplier_code": f"SUP-{self.id:04d}" if self.id else None,
            "name": self.name,
            "country_code": self.country_code,
            "country_name": self.country_name or self.country_code,
            "industry": self.industry,
            "commodity": self.commodity or self.industry,
            "tier": self.tier,
            "quality_score": round(self.quality_score, 1),
            "delivery_score": round(self.delivery_score, 1),
            "risk_level": self.risk_level,
            "spend_usd": round(self.spend_usd, 2),
            "lead_time_days": self.lead_time_days,
            "capacity_units": self.capacity_units or 10000,
            "status": self.status,
            "contact_email": self.contact_email,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
