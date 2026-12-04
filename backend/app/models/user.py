"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/models/user.py
═══════════════════════════════════════════════════════════════════
PURPOSE: User database model for authentication and role management
WHY: Persists platform users, hashed credentials, and RBAC roles
     (OWNER, MANAGER, DATA_ANALYST, WORKER).
USED BY: backend/app/models/__init__.py, backend/app/core/security.py,
         backend/app/routers/auth.py, backend/app/routers/admin.py
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Model Definition
# ═══════════════════════════════════════════════════════════════════

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Boolean, DateTime
from sqlalchemy.orm import relationship
from backend.app.core.database import Base


class User(Base):
    """
    User entity representing a platform member with a specific RBAC role.
    Roles:
      - OWNER: Full system administration, edit approval, configuration
      - MANAGER: Operational management, can submit Edit Requests
      - DATA_ANALYST: Read-only access to analytics, forecasting, copilot
      - WORKER: Restrictive access to inventory and stock levels only
    """
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(255), nullable=False)
    role = Column(String(50), nullable=False, default="WORKER")  # OWNER, MANAGER, DATA_ANALYST, WORKER
    is_active = Column(Boolean, default=True, nullable=False)
    last_login = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)

    # Relationships
    edit_requests_submitted = relationship(
        "EditRequest",
        back_populates="manager",
        foreign_keys="EditRequest.manager_id"
    )
    edit_requests_reviewed = relationship(
        "EditRequest",
        back_populates="owner",
        foreign_keys="EditRequest.owner_id"
    )
    uploaded_datasets = relationship("UploadedDataset", back_populates="uploader")

    def to_dict(self):
        return {
            "id": self.id,
            "email": self.email,
            "full_name": self.full_name,
            "role": self.role,
            "is_active": self.is_active,
            "last_login": self.last_login.isoformat() if self.last_login else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
