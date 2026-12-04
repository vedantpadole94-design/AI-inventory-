"""
═══════════════════════════════════════════════════════════════════
FILE: backend/app/routers/copilot.py
═══════════════════════════════════════════════════════════════════
PURPOSE: AI Copilot conversational endpoint with data blending
WHY: Exposes interactive natural language interface to query procurement
     metrics, blend uploaded CSV datasets, and return structured chart data.
USED BY: backend/app/main.py, frontend/src/pages/CopilotPage.tsx
═══════════════════════════════════════════════════════════════════
"""

# ═══════════════════════════════════════════════════════════════════
# SECTION: Imports and Router Setup
# ═══════════════════════════════════════════════════════════════════

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.core.database import get_db
from backend.app.core.security import get_current_user
from backend.app.models.user import User
from backend.app.schemas import CopilotQuery, CopilotResponse
from backend.app.services.copilot_service import CopilotService

router = APIRouter(prefix="/copilot", tags=["AI Copilot & Data Blending"])


# ═══════════════════════════════════════════════════════════════════
# SECTION: Endpoints
# ═══════════════════════════════════════════════════════════════════

@router.post("/query", response_model=CopilotResponse)
def query_copilot(
    payload: CopilotQuery,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Executes a natural language AI Copilot query.
    Enforces strict role governance:
      - WORKER: restricted to non-financial stock questions only.
      - DATA_ANALYST, MANAGER, OWNER: full access to blended analytical insights.
    """
    if not payload.prompt or not payload.prompt.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Prompt cannot be empty"
        )

    result = CopilotService.execute_query(
        prompt=payload.prompt.strip(),
        user=current_user,
        db=db,
        dataset_ids=payload.dataset_ids
    )

    return result
