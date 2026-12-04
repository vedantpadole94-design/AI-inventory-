"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/models/audit_log.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Security and Operational Audit Log Model
WHY: Records logins, logouts, user/role changes, order approvals, inventory
     adjustments, and settings updates for Owner governance.
USED BY: backend/app/core/security.py, backend/app/routers/admin.py
═══════════════════════════════════════════════════════════════════
"""

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime
from backend.app.core.database import Base


class AuditLog(Base):
    """Immutable audit log event."""
    __tablename__ = "audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, nullable=True, index=True)
    user_email = Column(String(255), nullable=False)
    user_role = Column(String(50), nullable=False)
    action = Column(String(100), nullable=False, index=True)
    entity_type = Column(String(100), nullable=False)
    entity_id = Column(String(100), nullable=True)
    details = Column(Text, nullable=True)
    ip_address = Column(String(64), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False, index=True)

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "user_email": self.user_email,
            "user_role": self.user_role,
            "action": self.action,
            "entity_type": self.entity_type,
            "entity_id": self.entity_id,
            "details": self.details,
            "ip_address": self.ip_address,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
