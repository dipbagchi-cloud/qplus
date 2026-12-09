"""FastAPI router for Agent Catalog, Workflows, Schedules, and Runs."""

from __future__ import annotations

import threading
from datetime import datetime
from datetime import timezone
from typing import Any
from typing import Literal
from uuid import UUID

from fastapi import APIRouter
from fastapi import Depends
from fastapi import HTTPException
from fastapi import Query
from pydantic import BaseModel
from pydantic import Field
from sqlalchemy.orm import Session

from onyx.auth.permissions import require_permission
from onyx.background.celery.versioned_apps.client import app as celery_app
from onyx.configs.constants import OnyxCeleryPriority
from onyx.configs.constants import OnyxCeleryQueues
from onyx.configs.constants import OnyxCeleryTask
from onyx.configs.constants import PUBLIC_API_TAGS
from onyx.db.agent_workflow import create_workflow_run
from onyx.db.agent_workflow import get_latest_runs_by_persona_ids
from onyx.db.agent_workflow import get_run_by_id
from onyx.db.agent_workflow import get_workflow_by_persona_id
from onyx.db.agent_workflow import get_workflows_by_persona_ids
from onyx.db.agent_workflow import list_runs_for_persona
from onyx.db.agent_workflow import upsert_agent_workflow
from onyx.db.engine.sql_engine import get_session
from onyx.db.enums import Permission
from onyx.db.enums import PersonaAccessLevel
from onyx.db.models import AgentWorkflow
from onyx.db.models import AgentWorkflowRun
from onyx.db.models import Persona
from onyx.db.models import User
from onyx.db.persona import get_minimal_persona_snapshots_for_user
from onyx.db.persona_sharing import get_persona_access_level
from onyx.db.persona_sharing import get_user_group_ids_for_user
from onyx.server.features.agent_workflows.catalog import AGENT_CATALOG
from onyx.server.features.agent_workflows.catalog import CATALOG_DEPARTMENTS
from onyx.server.features.agent_workflows.catalog import CATALOG_INDUSTRIES
from onyx.server.features.agent_workflows.catalog import CATALOG_WORKS_WITH
from onyx.server.features.agent_workflows.catalog import WORKFLOW_QUICK_TEMPLATES
from onyx.server.features.agent_workflows.executor import handle_review_decision
from onyx.server.features.agent_workflows.executor import run_agent_workflow_logic
from onyx.server.features.agent_workflows.schedule import compile_workflow_cron
from onyx.server.features.agent_workflows.schedule import format_human_schedule
from onyx.server.features.agent_workflows.schedule import next_n_fires_tz
from onyx.server.features.agent_workflows.schedule import ScheduleFrequency
from onyx.utils.logger import setup_logger
from shared_configs.contextvars import get_current_tenant_id

logger = setup_logger()

router = APIRouter(prefix="/agent-workflows", tags=PUBLIC_API_TAGS)


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------


class WorkflowUpsertRequest(BaseModel):
    mode: Literal["simple", "steps"] = "simple"
    task_prompt: str = ""
    steps_json: dict[str, Any] | None = None
    review_before_acting: bool = False
    schedule_enabled: bool = False
    schedule_frequency: ScheduleFrequency = "weekdays"
    schedule_hour: int = Field(default=8, ge=0, le=23)
    schedule_minute: int = Field(default=0, ge=0, le=59)
    schedule_weekdays: list[int] | None = Field(default_factory=lambda: [1, 2, 3, 4, 5])
    schedule_day_of_month: int | None = Field(default=None, ge=1, le=28)
    schedule_interval_minutes: int | None = Field(default=30, ge=1, le=1440)
    schedule_cron: str | None = None
    schedule_timezone: str = "UTC"
    trigger_on_new_docs: bool = False
    new_docs_config: dict[str, Any] | None = None
    catalog_template_id: str | None = None


class SchedulePreviewRequest(BaseModel):
    schedule_frequency: ScheduleFrequency = "weekdays"
    schedule_hour: int = Field(default=8, ge=0, le=23)
    schedule_minute: int = Field(default=0, ge=0, le=59)
    schedule_weekdays: list[int] | None = Field(default_factory=lambda: [1, 2, 3, 4, 5])
    schedule_day_of_month: int | None = Field(default=None, ge=1, le=28)
    schedule_interval_minutes: int | None = Field(default=30, ge=1, le=1440)
    schedule_cron: str | None = None
    schedule_timezone: str = "UTC"


class SchedulePreviewResponse(BaseModel):
    cron_expression: str
    human_readable: str
    next_runs: list[datetime]


class WorkflowRunSnapshot(BaseModel):
    id: str
    workflow_id: str
    persona_id: int
    chat_session_id: str | None
    trigger_source: str
    status: str
    resolved_prompt: str | None
    draft_output: str | None
    step_trace: list[dict[str, Any]]
    summary: str | None
    error_message: str | None
    started_at: datetime
    finished_at: datetime | None

    @classmethod
    def from_model(cls, run: AgentWorkflowRun) -> "WorkflowRunSnapshot":
        return cls(
            id=str(run.id),
            workflow_id=str(run.workflow_id),
            persona_id=run.persona_id,
            chat_session_id=str(run.chat_session_id)
            if run.chat_session_id is not None
            else None,
            trigger_source=run.trigger_source,
            status=run.status,
            resolved_prompt=run.resolved_prompt,
            draft_output=run.draft_output,
            step_trace=list(run.step_trace or []),
            summary=run.summary,
            error_message=run.error_message,
            started_at=run.started_at,
            finished_at=run.finished_at,
        )


class AgentWorkflowSnapshot(BaseModel):
    id: str | None = None
    persona_id: int
    mode: str = "simple"
    task_prompt: str = ""
    steps_json: dict[str, Any] | None = None
    review_before_acting: bool = False
    schedule_enabled: bool = False
    schedule_frequency: ScheduleFrequency = "weekdays"
    schedule_hour: int = 8
    schedule_minute: int = 0
    schedule_weekdays: list[int] = Field(default_factory=lambda: [1, 2, 3, 4, 5])
    schedule_day_of_month: int | None = 1
    schedule_interval_minutes: int | None = 30
    schedule_cron: str | None = None
    schedule_timezone: str = "UTC"
    human_readable_schedule: str = ""
    next_run_at: datetime | None = None
    next_runs: list[datetime] = Field(default_factory=list)
    trigger_on_new_docs: bool = False
    new_docs_config: dict[str, Any] | None = None
    catalog_template_id: str | None = None
    last_run_at: datetime | None = None
    recent_runs: list[WorkflowRunSnapshot] = Field(default_factory=list)

    @classmethod
    def from_model(
        cls,
        workflow: AgentWorkflow | None,
        persona_id: int,
        runs: list[AgentWorkflowRun],
    ) -> "AgentWorkflowSnapshot":
        if workflow is None:
            default_cron = compile_workflow_cron(frequency="weekdays", hour=8, minute=0)
            return cls(
                persona_id=persona_id,
                human_readable_schedule=format_human_schedule(
                    frequency="weekdays", hour=8, minute=0, tz_name="UTC"
                ),
                schedule_cron=default_cron,
                next_runs=next_n_fires_tz(default_cron, "UTC", count=3),
                recent_runs=[WorkflowRunSnapshot.from_model(r) for r in runs],
            )
        freq = workflow.schedule_frequency  # type: ignore[assignment]
        cron_expr = workflow.schedule_cron or compile_workflow_cron(
            frequency=freq,  # type: ignore[arg-type]
            hour=workflow.schedule_hour,
            minute=workflow.schedule_minute,
            weekdays=workflow.schedule_weekdays,
            day_of_month=workflow.schedule_day_of_month,
            interval_minutes=workflow.schedule_interval_minutes,
        )
        next_runs = (
            next_n_fires_tz(cron_expr, workflow.schedule_timezone, count=3)
            if workflow.schedule_enabled
            else []
        )
        return cls(
            id=str(workflow.id),
            persona_id=workflow.persona_id,
            mode=workflow.mode,
            task_prompt=workflow.task_prompt,
            steps_json=workflow.steps_json,
            review_before_acting=workflow.review_before_acting,
            schedule_enabled=workflow.schedule_enabled,
            schedule_frequency=freq,  # type: ignore[arg-type]
            schedule_hour=workflow.schedule_hour,
            schedule_minute=workflow.schedule_minute,
            schedule_weekdays=list(workflow.schedule_weekdays or [1, 2, 3, 4, 5]),
            schedule_day_of_month=workflow.schedule_day_of_month,
            schedule_interval_minutes=workflow.schedule_interval_minutes,
            schedule_cron=cron_expr,
            schedule_timezone=workflow.schedule_timezone,
            human_readable_schedule=format_human_schedule(
                frequency=freq,  # type: ignore[arg-type]
                hour=workflow.schedule_hour,
                minute=workflow.schedule_minute,
                weekdays=workflow.schedule_weekdays,
                day_of_month=workflow.schedule_day_of_month,
                interval_minutes=workflow.schedule_interval_minutes,
                cron_expr=cron_expr,
                tz_name=workflow.schedule_timezone,
            ),
            next_run_at=workflow.next_run_at,
            next_runs=next_runs,
            trigger_on_new_docs=workflow.trigger_on_new_docs,
            new_docs_config=workflow.new_docs_config,
            catalog_template_id=workflow.catalog_template_id,
            last_run_at=workflow.last_run_at,
            recent_runs=[WorkflowRunSnapshot.from_model(r) for r in runs],
        )


class AgentWorkflowSummaryItem(BaseModel):
    persona_id: int
    mode: str
    schedule_enabled: bool
    human_readable_schedule: str | None
    next_run_at: datetime | None
    trigger_on_new_docs: bool
    review_before_acting: bool
    last_run_status: str | None
    last_run_at: datetime | None
    last_chat_session_id: str | None


class RunWorkflowRequest(BaseModel):
    prompt_override: str | None = None


class ReviewDecisionRequest(BaseModel):
    decision: Literal["accept", "revise", "reject"]
    instructions: str | None = None


class CatalogDepartmentInfo(BaseModel):
    id: str
    label: str
    dot: str
    count: int


class CatalogResponse(BaseModel):
    total: int
    industries: list[str]
    departments: list[CatalogDepartmentInfo]
    works_with: list[dict[str, str]]
    templates: list[dict[str, Any]]
    quick_templates: list[dict[str, Any]]


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _require_persona_access(
    db_session: Session,
    persona_id: int,
    user: User,
    require_edit: bool = False,
) -> Persona:
    persona = db_session.get(Persona, persona_id)
    if persona is None or persona.deleted:
        raise HTTPException(status_code=404, detail="Agent not found")
    user_group_ids = get_user_group_ids_for_user(
        db_session=db_session, user_id=user.id
    )
    access = get_persona_access_level(
        persona=persona, user=user, user_group_ids=user_group_ids
    )
    if access is None:
        raise HTTPException(status_code=403, detail="No access to this agent")
    if require_edit and access not in (
        PersonaAccessLevel.OWNER,
        PersonaAccessLevel.EDITOR,
    ):
        raise HTTPException(
            status_code=403, detail="You do not have permission to edit this agent"
        )
    return persona


# ---------------------------------------------------------------------------
# Catalog Endpoints
# ---------------------------------------------------------------------------


@router.get("/catalog")
def get_agent_catalog(
    industry: str | None = Query(default=None),
    department: str | None = Query(default=None),
    tool: str | None = Query(default=None),
    q: str | None = Query(default=None),
    _: User = Depends(require_permission(Permission.BASIC_ACCESS)),
) -> CatalogResponse:
    templates = list(AGENT_CATALOG)
    if industry and industry != "All industries":
        templates = [t for t in templates if industry in t.get("industries", [])]

    # Department counts reflect the currently selected industry filter
    dept_counts: dict[str, int] = {}
    for t in templates:
        dept = t["department"]
        dept_counts[dept] = dept_counts.get(dept, 0) + 1

    if department and department != "All":
        templates = [t for t in templates if t["department"] == department]
    if tool:
        templates = [t for t in templates if tool in t.get("works_with", [])]
    if q and q.strip():
        needle = q.strip().lower()
        templates = [
            t
            for t in templates
            if needle in t["name"].lower()
            or needle in t["description"].lower()
            or needle in t["department"].lower()
        ]

    departments_out = [
        CatalogDepartmentInfo(
            id=d["id"],
            label=d["label"],
            dot=d["dot"],
            count=dept_counts.get(d["id"], 0),
        )
        for d in CATALOG_DEPARTMENTS
    ]

    return CatalogResponse(
        total=len(AGENT_CATALOG),
        industries=CATALOG_INDUSTRIES,
        departments=departments_out,
        works_with=CATALOG_WORKS_WITH,
        templates=templates,
        quick_templates=WORKFLOW_QUICK_TEMPLATES,
    )


# ---------------------------------------------------------------------------
# Summary & Workflow CRUD Endpoints
# ---------------------------------------------------------------------------


@router.get("/summary")
def get_workflows_summary(
    user: User = Depends(require_permission(Permission.BASIC_ACCESS)),
    db_session: Session = Depends(get_session),
) -> dict[int, AgentWorkflowSummaryItem]:
    personas = get_minimal_persona_snapshots_for_user(
        user=user, db_session=db_session, include_deleted=False
    )
    persona_ids = [p.id for p in personas if not p.builtin_persona]
    workflows = get_workflows_by_persona_ids(db_session=db_session, persona_ids=persona_ids)
    latest_runs = get_latest_runs_by_persona_ids(db_session=db_session, persona_ids=persona_ids)

    result: dict[int, AgentWorkflowSummaryItem] = {}
    for pid, wf in workflows.items():
        last_run = latest_runs.get(pid)
        freq = wf.schedule_frequency  # type: ignore[assignment]
        human = (
            format_human_schedule(
                frequency=freq,  # type: ignore[arg-type]
                hour=wf.schedule_hour,
                minute=wf.schedule_minute,
                weekdays=wf.schedule_weekdays,
                day_of_month=wf.schedule_day_of_month,
                interval_minutes=wf.schedule_interval_minutes,
                cron_expr=wf.schedule_cron,
                tz_name=wf.schedule_timezone,
            )
            if wf.schedule_enabled
            else None
        )
        result[pid] = AgentWorkflowSummaryItem(
            persona_id=pid,
            mode=wf.mode,
            schedule_enabled=wf.schedule_enabled,
            human_readable_schedule=human,
            next_run_at=wf.next_run_at,
            trigger_on_new_docs=wf.trigger_on_new_docs,
            review_before_acting=wf.review_before_acting,
            last_run_status=last_run.status if last_run else None,
            last_run_at=last_run.started_at if last_run else wf.last_run_at,
            last_chat_session_id=str(last_run.chat_session_id)
            if last_run and last_run.chat_session_id
            else None,
        )
    return result


@router.post("/preview-schedule")
def preview_schedule(
    req: SchedulePreviewRequest,
    _: User = Depends(require_permission(Permission.BASIC_ACCESS)),
) -> SchedulePreviewResponse:
    try:
        cron_expr = compile_workflow_cron(
            frequency=req.schedule_frequency,
            hour=req.schedule_hour,
            minute=req.schedule_minute,
            weekdays=req.schedule_weekdays,
            day_of_month=req.schedule_day_of_month,
            interval_minutes=req.schedule_interval_minutes,
            custom_cron=req.schedule_cron,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    now = datetime.now(tz=timezone.utc)
    return SchedulePreviewResponse(
        cron_expression=cron_expr,
        human_readable=format_human_schedule(
            frequency=req.schedule_frequency,
            hour=req.schedule_hour,
            minute=req.schedule_minute,
            weekdays=req.schedule_weekdays,
            day_of_month=req.schedule_day_of_month,
            interval_minutes=req.schedule_interval_minutes,
            cron_expr=cron_expr,
            tz_name=req.schedule_timezone,
        ),
        next_runs=next_n_fires_tz(cron_expr, req.schedule_timezone, count=3, after=now),
    )


@router.get("/persona/{persona_id}")
def get_persona_workflow(
    persona_id: int,
    user: User = Depends(require_permission(Permission.BASIC_ACCESS)),
    db_session: Session = Depends(get_session),
) -> AgentWorkflowSnapshot:
    _require_persona_access(db_session, persona_id, user, require_edit=False)
    workflow = get_workflow_by_persona_id(db_session=db_session, persona_id=persona_id)
    runs = list_runs_for_persona(db_session=db_session, persona_id=persona_id, limit=25)
    return AgentWorkflowSnapshot.from_model(workflow, persona_id, runs)


@router.put("/persona/{persona_id}")
def upsert_persona_workflow_endpoint(
    persona_id: int,
    req: WorkflowUpsertRequest,
    user: User = Depends(require_permission(Permission.BASIC_ACCESS)),
    db_session: Session = Depends(get_session),
) -> AgentWorkflowSnapshot:
    _require_persona_access(db_session, persona_id, user, require_edit=True)
    try:
        workflow = upsert_agent_workflow(
            db_session=db_session,
            persona_id=persona_id,
            user_id=user.id,
            mode=req.mode,
            task_prompt=req.task_prompt,
            steps_json=req.steps_json,
            review_before_acting=req.review_before_acting,
            schedule_enabled=req.schedule_enabled,
            schedule_frequency=req.schedule_frequency,
            schedule_hour=req.schedule_hour,
            schedule_minute=req.schedule_minute,
            schedule_weekdays=req.schedule_weekdays,
            schedule_day_of_month=req.schedule_day_of_month,
            schedule_interval_minutes=req.schedule_interval_minutes,
            schedule_cron=req.schedule_cron,
            schedule_timezone=req.schedule_timezone,
            trigger_on_new_docs=req.trigger_on_new_docs,
            new_docs_config=req.new_docs_config,
            catalog_template_id=req.catalog_template_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    runs = list_runs_for_persona(db_session=db_session, persona_id=persona_id, limit=25)
    return AgentWorkflowSnapshot.from_model(workflow, persona_id, runs)


# ---------------------------------------------------------------------------
# Run & Review Endpoints
# ---------------------------------------------------------------------------


@router.post("/persona/{persona_id}/run")
def trigger_persona_workflow_run(
    persona_id: int,
    req: RunWorkflowRequest | None = None,
    user: User = Depends(require_permission(Permission.BASIC_ACCESS)),
    db_session: Session = Depends(get_session),
) -> WorkflowRunSnapshot:
    persona = _require_persona_access(db_session, persona_id, user, require_edit=False)
    workflow = get_workflow_by_persona_id(db_session=db_session, persona_id=persona_id)
    if workflow is None:
        workflow = upsert_agent_workflow(
            db_session=db_session,
            persona_id=persona_id,
            user_id=user.id,
            mode="simple",
            task_prompt=persona.task_prompt or persona.description or "",
            steps_json=None,
            review_before_acting=False,
            schedule_enabled=False,
            schedule_frequency="weekdays",
            schedule_hour=8,
            schedule_minute=0,
            schedule_weekdays=[1, 2, 3, 4, 5],
            schedule_day_of_month=1,
            schedule_interval_minutes=30,
            schedule_cron=None,
            schedule_timezone="UTC",
            trigger_on_new_docs=False,
            new_docs_config=None,
        )

    run = create_workflow_run(
        db_session=db_session,
        workflow=workflow,
        triggered_by_user_id=user.id,
        trigger_source="manual",
        resolved_prompt=req.prompt_override if req else None,
        status="queued",
    )

    tenant_id = get_current_tenant_id()
    try:
        celery_app.send_task(
            OnyxCeleryTask.AGENT_WORKFLOW_RUN,
            kwargs={"run_id": str(run.id), "tenant_id": tenant_id},
            queue=OnyxCeleryQueues.SCHEDULED_TASKS,
            priority=OnyxCeleryPriority.HIGH,
            expires=900,
        )
    except Exception:
        logger.exception(
            "Celery dispatch failed for agent workflow run %s; running in background thread",
            run.id,
        )
        threading.Thread(
            target=run_agent_workflow_logic,
            args=(run.id,),
            daemon=True,
        ).start()

    return WorkflowRunSnapshot.from_model(run)


@router.get("/persona/{persona_id}/runs")
def list_persona_workflow_runs(
    persona_id: int,
    limit: int = Query(default=25, ge=1, le=100),
    user: User = Depends(require_permission(Permission.BASIC_ACCESS)),
    db_session: Session = Depends(get_session),
) -> list[WorkflowRunSnapshot]:
    _require_persona_access(db_session, persona_id, user, require_edit=False)
    runs = list_runs_for_persona(db_session=db_session, persona_id=persona_id, limit=limit)
    return [WorkflowRunSnapshot.from_model(r) for r in runs]


@router.post("/runs/{run_id}/review")
def review_workflow_run(
    run_id: UUID,
    req: ReviewDecisionRequest,
    user: User = Depends(require_permission(Permission.BASIC_ACCESS)),
    db_session: Session = Depends(get_session),
) -> WorkflowRunSnapshot:
    run = get_run_by_id(db_session=db_session, run_id=run_id)
    if run is None:
        raise HTTPException(status_code=404, detail="Workflow run not found")
    _require_persona_access(db_session, run.persona_id, user, require_edit=False)
    try:
        updated = handle_review_decision(
            run_id=run_id,
            decision=req.decision,
            instructions=req.instructions,
            user=user,
            db_session=db_session,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return WorkflowRunSnapshot.from_model(updated)
