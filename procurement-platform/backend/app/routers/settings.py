"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/settings.py
═══════════════════════════════════════════════════════════════════
PURPOSE: System Settings & Customization API router
WHY: Enables the Owner to configure company branding, active currency,
     interface themes, upload policies, and displays academic attribution
     for Vishwakarma Institute of Technology (Group 12).
USED BY: backend/app/main.py, frontend/src/pages/SettingsPage.tsx
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Imports and Router Setup
# ═══════════════════════════════════════════════════════════════════

from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user, get_current_owner
from app.models.user import User
from app.models.settings import Settings
from app.schemas import SettingsUpdate, SettingsResponse

router = APIRouter(prefix="/settings", tags=["System Settings & Branding"])


# ═══════════════════════════════════════════════════════════════════
# SECTION: Endpoints
# ═══════════════════════════════════════════════════════════════════

@router.get("", response_model=SettingsResponse)
def get_system_settings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Returns platform settings and enterprise branding configuration.
    Accessible to all authenticated users.
    """
    settings_record = db.query(Settings).first()
    if not settings_record:
        # Create default fallback settings
        settings_record = Settings(
            company_name="SmartProcure AI Enterprise",
            currency="USD",
            theme="light",
            logo_url=None,
            allow_manager_uploads=True,
            ai_model_name="meta/llama-3.1-70b-instruct",
            institution="Vishwakarma Institute of Technology",
            group_info="Group 12 | Guide: Prof. Amruta Mankawade"
        )
        db.add(settings_record)
        db.commit()
        db.refresh(settings_record)

    return settings_record.to_dict()


@router.put("", response_model=SettingsResponse)
def update_system_settings(
    payload: SettingsUpdate,
    db: Session = Depends(get_db),
    current_owner: User = Depends(get_current_owner)
):
    """
    Updates platform customization, branding, currency, or theme.
    RBAC: Owner only.
    """
    settings_record = db.query(Settings).first()
    if not settings_record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Settings not found")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(settings_record, field, value)

    settings_record.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(settings_record)

    return settings_record.to_dict()
