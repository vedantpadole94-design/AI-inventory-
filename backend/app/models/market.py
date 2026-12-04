"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/models/market.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Global Commodity and Raw Material Market Prices database model
WHY: Stores spot prices for commodities (Lithium, Steel, Silicon, Copper)
     to fuel ML market forecasting and procurement negotiation insights.
USED BY: backend/app/models/__init__.py, backend/app/routers/analytics.py,
         backend/app/services/ml_service.py
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Model Definition
# ═══════════════════════════════════════════════════════════════════

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, DateTime
from backend.app.core.database import Base


class MarketPrice(Base):
    """
    Market commodity spot price records used for index-tracking and predictive models.
    """
    __tablename__ = "market_prices"

    id = Column(Integer, primary_key=True, index=True)
    commodity = Column(String(100), index=True, nullable=False) # Lithium, Copper, Aluminum, Semiconductor Silicon, Crude Oil
    price_usd = Column(Float, nullable=False)
    date = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    unit = Column(String(50), nullable=False, default="USD/MT") # Metric Ton, Troy Oz, Barrel, Wafer
    change_pct = Column(Float, nullable=False, default=0.0)

    def to_dict(self):
        return {
            "id": self.id,
            "commodity": self.commodity,
            "price_usd": round(self.price_usd, 2),
            "date": self.date.strftime("%Y-%m-%d") if self.date else None,
            "unit": self.unit,
            "change_pct": round(self.change_pct, 2),
        }
