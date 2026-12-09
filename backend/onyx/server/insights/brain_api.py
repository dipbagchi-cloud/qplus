"""FastAPI endpoints for Project Brains and User Brains admin governance."""

from typing import Any

from fastapi import APIRouter
from fastapi import Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from onyx.auth.permissions import require_permission
from onyx.db.brain import _serialize_brain_settings
from onyx.db.brain import fetch_project_brains_dashboard
from onyx.db.brain import fetch_user_brains_dashboard
from onyx.db.brain import get_or_create_brain_settings
from onyx.db.brain import trigger_nightly_pass
from onyx.db.engine.sql_engine import get_session
from onyx.db.enums import Permission
from onyx.db.models import User

router = APIRouter(prefix="/admin/insights", tags=["Insights Brains"])


@router.get("/project-brains")
def get_project_brains(
    days: int = 30,
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
    db_session: Session = Depends(get_session),
) -> dict[str, Any]:
    return fetch_project_brains_dashboard(db_session, days=days)


@router.get("/user-brains")
def get_user_brains(
    days: int = 30,
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
    db_session: Session = Depends(get_session),
) -> dict[str, Any]:
    return fetch_user_brains_dashboard(db_session, days=days)


class BrainSettingsUpdateRequest(BaseModel):
    user_brain_enabled: bool | None = None
    auto_capture_facts: bool | None = None
    preinject_persona_context: bool | None = None
    project_cross_sync: bool | None = None
    nightly_pass_enabled: bool | None = None
    memory_decay_enabled: bool | None = None
    dreaming_grace_period_days: int | None = None


@router.put("/user-brains/settings")
def update_user_brains_settings(
    payload: BrainSettingsUpdateRequest,
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
    db_session: Session = Depends(get_session),
) -> dict[str, Any]:
    settings = get_or_create_brain_settings(db_session)
    for field_name, val in payload.model_dump(exclude_none=True).items():
        setattr(settings, field_name, val)
    db_session.commit()
    db_session.refresh(settings)
    return _serialize_brain_settings(settings)


@router.post("/user-brains/run-nightly")
def run_user_brains_nightly_pass(
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
    db_session: Session = Depends(get_session),
) -> dict[str, Any]:
    return trigger_nightly_pass(db_session, mode="manual")
