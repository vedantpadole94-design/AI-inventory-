"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/models/edit_request.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Edit Request database model for Manager-to-Owner Approval Workflow
WHY: Implements strict enterprise governance where Managers propose edits
     and Owners review, approve (auto-applying changes), or reject them.
USED BY: backend/app/models/__init__.py, backend/app/routers/manager.py,
         backend/app/routers/admin.py
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Model Definition
# ═══════════════════════════════════════════════════════════════════

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from backend.app.core.database import Base


class EditRequest(Base):
    """
    Manager edit request representing an audit-logged proposal to alter
    supplier details, purchase orders, or inventory items pending Owner approval.
    """
    __tablename__ = "edit_requests"

    id = Column(Integer, primary_key=True, index=True)
    manager_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    target_entity = Column(String(50), nullable=False)   # 'supplier', 'order', 'inventory', 'settings'
    target_id = Column(Integer, nullable=True)           # ID of the record, or null for new additions
    action_type = Column(String(50), nullable=False, default="UPDATE") # UPDATE, CREATE, DELETE
    requested_changes = Column(Text, nullable=False)     # Serialized JSON string of changed key-values
    reason = Column(Text, nullable=True)                 # Justification provided by Manager
    status = Column(String(50), nullable=False, default="PENDING")  # PENDING, APPROVED, REJECTED
    owner_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    review_comment = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    reviewed_at = Column(DateTime, nullable=True)

    # Relationships
    manager = relationship("User", foreign_keys=[manager_id], back_populates="edit_requests_submitted")
    owner = relationship("User", foreign_keys=[owner_id], back_populates="edit_requests_reviewed")

    def to_dict(self):
        return {
            "id": self.id,
            "manager_id": self.manager_id,
            "manager_name": self.manager.full_name if self.manager else None,
            "manager_email": self.manager.email if self.manager else None,
            "target_entity": self.target_entity,
            "target_id": self.target_id,
            "action_type": self.action_type,
            "requested_changes": self.requested_changes,
            "reason": self.reason,
            "status": self.status,
            "owner_id": self.owner_id,
            "owner_name": self.owner.full_name if self.owner else None,
            "review_comment": self.review_comment,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "reviewed_at": self.reviewed_at.isoformat() if self.reviewed_at else None,
        }
