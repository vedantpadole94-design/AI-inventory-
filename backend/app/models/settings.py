"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/models/settings.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Enterprise System Settings and Branding database model
WHY: Allows the Owner to customize company branding, default currency,
     active theme, AI model endpoints, and upload permissions.
USED BY: backend/app/models/__init__.py, backend/app/routers/settings.py
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Model Definition
# ═══════════════════════════════════════════════════════════════════

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Boolean, DateTime
from backend.app.core.database import Base


class Settings(Base):
    """
    Platform configuration entity for enterprise branding and global preferences.
    """
    __tablename__ = "settings"

    id = Column(Integer, primary_key=True, index=True)
    company_name = Column(String(255), nullable=False, default="SmartProcure AI Enterprise")
    currency = Column(String(10), nullable=False, default="USD")
    theme = Column(String(50), nullable=False, default="light")
    logo_url = Column(String(500), nullable=True)
    allow_manager_uploads = Column(Boolean, nullable=False, default=True)
    ai_model_name = Column(String(100), nullable=False, default="meta/llama-3.1-70b-instruct")
    institution = Column(String(255), nullable=False, default="Vishwakarma Institute of Technology")
    group_info = Column(String(255), nullable=False, default="Group 12 | Guide: Prof. Amruta Mankawade")
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    def to_dict(self):
        return {
            "id": self.id,
            "company_name": self.company_name,
            "currency": self.currency,
            "theme": self.theme,
            "logo_url": self.logo_url,
            "allow_manager_uploads": self.allow_manager_uploads,
            "ai_model_name": self.ai_model_name,
            "institution": self.institution,
            "group_info": self.group_info,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
