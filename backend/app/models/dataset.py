"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/models/dataset.py
═══════════════════════════════════════════════════════════════════
PURPOSE: Uploaded Dataset database model for CSV files and Blended AI Datasets
WHY: Tracks user-uploaded CSV datasets, column schemas, blend modes,
     and cached parsed data for Copilot integration and blending.
USED BY: backend/app/models/__init__.py, backend/app/routers/custom_data.py,
         backend/app/services/copilot_service.py
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Model Definition
# ═══════════════════════════════════════════════════════════════════

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from backend.app.core.database import Base


class UploadedDataset(Base):
    """
    Persisted metadata and records for uploaded CSV files.
    Allows data analysts and managers to blend external CSVs with core tables.
    """
    __tablename__ = "uploaded_datasets"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(255), nullable=False)           # System storage filename on disk
    original_name = Column(String(255), nullable=False)      # Client original filename
    uploaded_by = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    upload_date = Column(DateTime, default=lambda: datetime.now(timezone.utc), nullable=False)
    row_count = Column(Integer, nullable=False, default=0)
    column_names = Column(Text, nullable=False)              # JSON string list of column names
    data_json = Column(Text, nullable=True)                  # Sample/preview JSON data
    blend_mode = Column(String(50), nullable=False, default="CUSTOM") # REPLACE, APPEND, CUSTOM
    target_table = Column(String(50), nullable=True)         # suppliers, purchase_orders, inventory, custom

    # Relationships
    uploader = relationship("User", back_populates="uploaded_datasets")

    def to_dict(self):
        import json
        cols = []
        try:
            cols = json.loads(self.column_names) if self.column_names else []
        except Exception:
            cols = self.column_names.split(",") if self.column_names else []

        return {
            "id": self.id,
            "filename": self.filename,
            "original_name": self.original_name,
            "uploaded_by": self.uploaded_by,
            "uploader_name": self.uploader.full_name if self.uploader else None,
            "upload_date": self.upload_date.isoformat() if self.upload_date else None,
            "row_count": self.row_count,
            "column_names": cols,
            "blend_mode": self.blend_mode,
            "target_table": self.target_table,
        }
