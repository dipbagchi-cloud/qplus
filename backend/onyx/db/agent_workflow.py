"""Database operations for AgentWorkflow and AgentWorkflowRun."""

from __future__ import annotations

from datetime import datetime
from datetime import timezone
from typing import Any
from uuid import UUID

from sqlalchemy import and_
from sqlalchemy import desc
from sqlalchemy import or_
from sqlalchemy import select
from sqlalchemy.orm import Session

from onyx.db.models import AgentWorkflow
from onyx.db.models import AgentWorkflowRun
from onyx.db.models import Document
from onyx.db.models import DocumentByConnectorCredentialPair
from onyx.db.models import DocumentSet__ConnectorCredentialPair
from onyx.db.models import Persona
from onyx.db.models import Persona__DocumentSet
from onyx.server.features.agent_workflows.schedule import compile_workflow_cron
from onyx.server.features.agent_workflows.schedule import compute_next_run_at_tz
from onyx.server.features.agent_workflows.schedule import ScheduleFrequency


def get_workflow_by_persona_id(
    db_session: Session,
    persona_id: int,
) -> AgentWorkflow | None:
    return db_session.execute(
        select(AgentWorkflow).where(AgentWorkflow.persona_id == persona_id)
    ).scalar_one_or_none()


def get_workflows_by_persona_ids(
    db_session: Session,
    persona_ids: list[int],
) -> dict[int, AgentWorkflow]:
    if not persona_ids:
        return {}
    rows = (
        db_session.execute(
            select(AgentWorkflow).where(AgentWorkflow.persona_id.in_(persona_ids))
        )
        .scalars()
        .all()
    )
    return {row.persona_id: row for row in rows}


def upsert_agent_workflow(
    *,
    db_session: Session,
    persona_id: int,
    user_id: UUID | None,
    mode: str,
    task_prompt: str,
    steps_json: dict[str, Any] | None,
    review_before_acting: bool,
    schedule_enabled: bool,
    schedule_frequency: ScheduleFrequency,
    schedule_hour: int,
    schedule_minute: int,
    schedule_weekdays: list[int] | None,
    schedule_day_of_month: int | None,
    schedule_interval_minutes: int | None,
    schedule_cron: str | None,
    schedule_timezone: str,
    trigger_on_new_docs: bool,
    new_docs_config: dict[str, Any] | None,
    catalog_template_id: str | None = None,
) -> AgentWorkflow:
    now = datetime.now(tz=timezone.utc)
    compiled_cron = compile_workflow_cron(
        frequency=schedule_frequency,
        hour=schedule_hour,
        minute=schedule_minute,
        weekdays=schedule_weekdays,
        day_of_month=schedule_day_of_month,
        interval_minutes=schedule_interval_minutes,
        custom_cron=schedule_cron,
    )
    next_run_at = (
        compute_next_run_at_tz(compiled_cron, schedule_timezone, now)
        if schedule_enabled
        else None
    )

    workflow = get_workflow_by_persona_id(db_session=db_session, persona_id=persona_id)
    if workflow is None:
        workflow = AgentWorkflow(
            persona_id=persona_id,
            user_id=user_id,
            mode=mode,
            task_prompt=task_prompt,
            steps_json=steps_json,
            review_before_acting=review_before_acting,
            schedule_enabled=schedule_enabled,
            schedule_frequency=schedule_frequency,
            schedule_hour=schedule_hour,
            schedule_minute=schedule_minute,
            schedule_weekdays=schedule_weekdays,
            schedule_day_of_month=schedule_day_of_month,
            schedule_interval_minutes=schedule_interval_minutes,
            schedule_cron=compiled_cron,
            schedule_timezone=schedule_timezone or "UTC",
            next_run_at=next_run_at,
            trigger_on_new_docs=trigger_on_new_docs,
            new_docs_config=new_docs_config,
            catalog_template_id=catalog_template_id,
        )
        db_session.add(workflow)
    else:
        if user_id is not None and workflow.user_id is None:
            workflow.user_id = user_id
        workflow.mode = mode
        workflow.task_prompt = task_prompt
        workflow.steps_json = steps_json
        workflow.review_before_acting = review_before_acting
        workflow.schedule_enabled = schedule_enabled
        workflow.schedule_frequency = schedule_frequency
        workflow.schedule_hour = schedule_hour
        workflow.schedule_minute = schedule_minute
        workflow.schedule_weekdays = schedule_weekdays
        workflow.schedule_day_of_month = schedule_day_of_month
        workflow.schedule_interval_minutes = schedule_interval_minutes
        workflow.schedule_cron = compiled_cron
        workflow.schedule_timezone = schedule_timezone or "UTC"
        workflow.next_run_at = next_run_at
        workflow.trigger_on_new_docs = trigger_on_new_docs
        workflow.new_docs_config = new_docs_config
        if catalog_template_id is not None:
            workflow.catalog_template_id = catalog_template_id

    db_session.commit()
    db_session.refresh(workflow)
    return workflow


def list_runs_for_persona(
    db_session: Session,
    persona_id: int,
    limit: int = 25,
) -> list[AgentWorkflowRun]:
    return list(
        db_session.execute(
            select(AgentWorkflowRun)
            .where(AgentWorkflowRun.persona_id == persona_id)
            .order_by(desc(AgentWorkflowRun.started_at))
            .limit(limit)
        )
        .scalars()
        .all()
    )


def get_latest_runs_by_persona_ids(
    db_session: Session,
    persona_ids: list[int],
) -> dict[int, AgentWorkflowRun]:
    if not persona_ids:
        return {}
    # Ordered newest first; take first encountered per persona_id
    rows = (
        db_session.execute(
            select(AgentWorkflowRun)
            .where(AgentWorkflowRun.persona_id.in_(persona_ids))
            .order_by(desc(AgentWorkflowRun.started_at))
            .limit(max(len(persona_ids) * 4, 50))
        )
        .scalars()
        .all()
    )
    latest: dict[int, AgentWorkflowRun] = {}
    for row in rows:
        if row.persona_id not in latest:
            latest[row.persona_id] = row
    return latest


def get_run_by_id(
    db_session: Session,
    run_id: UUID,
) -> AgentWorkflowRun | None:
    return db_session.execute(
        select(AgentWorkflowRun).where(AgentWorkflowRun.id == run_id)
    ).scalar_one_or_none()


def has_in_flight_workflow_run(
    db_session: Session,
    workflow_id: UUID,
) -> bool:
    existing = db_session.execute(
        select(AgentWorkflowRun.id)
        .where(
            AgentWorkflowRun.workflow_id == workflow_id,
            AgentWorkflowRun.status.in_(["queued", "running"]),
        )
        .limit(1)
    ).first()
    return existing is not None


def create_workflow_run(
    *,
    db_session: Session,
    workflow: AgentWorkflow,
    triggered_by_user_id: UUID | None,
    trigger_source: str,
    resolved_prompt: str | None = None,
    status: str = "queued",
) -> AgentWorkflowRun:
    run = AgentWorkflowRun(
        workflow_id=workflow.id,
        persona_id=workflow.persona_id,
        triggered_by_user_id=triggered_by_user_id,
        trigger_source=trigger_source,
        status=status,
        resolved_prompt=resolved_prompt,
        step_trace=[],
    )
    db_session.add(run)
    db_session.commit()
    db_session.refresh(run)
    return run


def update_workflow_run(
    *,
    db_session: Session,
    run_id: UUID,
    status: str | None = None,
    chat_session_id: UUID | None = None,
    resolved_prompt: str | None = None,
    draft_output: str | None = None,
    step_trace: list[dict[str, Any]] | None = None,
    summary: str | None = None,
    error_message: str | None = None,
    finished_at: datetime | None = None,
) -> AgentWorkflowRun | None:
    run = get_run_by_id(db_session=db_session, run_id=run_id)
    if run is None:
        return None
    if status is not None:
        run.status = status
    if chat_session_id is not None:
        run.chat_session_id = chat_session_id
    if resolved_prompt is not None:
        run.resolved_prompt = resolved_prompt
    if draft_output is not None:
        run.draft_output = draft_output
    if step_trace is not None:
        run.step_trace = step_trace
    if summary is not None:
        run.summary = summary
    if error_message is not None:
        run.error_message = error_message
    if finished_at is not None:
        run.finished_at = finished_at
    db_session.commit()
    db_session.refresh(run)
    return run


def claim_due_agent_workflows(
    *,
    db_session: Session,
    now: datetime,
    batch_size: int = 50,
) -> list[AgentWorkflow]:
    stmt = (
        select(AgentWorkflow)
        .join(Persona, Persona.id == AgentWorkflow.persona_id)
        .where(
            and_(
                AgentWorkflow.schedule_enabled.is_(True),
                AgentWorkflow.next_run_at.is_not(None),
                AgentWorkflow.next_run_at <= now,
                Persona.deleted.is_(False),
            )
        )
        .order_by(AgentWorkflow.next_run_at.asc())
        .limit(batch_size)
        .with_for_update(skip_locked=True)
    )
    return list(db_session.execute(stmt).scalars().all())


def advance_workflow_next_run(
    *,
    db_session: Session,
    workflow: AgentWorkflow,
    now: datetime,
) -> None:
    if not workflow.schedule_enabled or not workflow.schedule_cron:
        workflow.next_run_at = None
        return
    workflow.next_run_at = compute_next_run_at_tz(
        workflow.schedule_cron,
        workflow.schedule_timezone,
        after=now,
    )
    workflow.last_run_at = now


def list_new_doc_trigger_workflows(db_session: Session) -> list[AgentWorkflow]:
    stmt = (
        select(AgentWorkflow)
        .join(Persona, Persona.id == AgentWorkflow.persona_id)
        .where(
            and_(
                AgentWorkflow.trigger_on_new_docs.is_(True),
                Persona.deleted.is_(False),
            )
        )
    )
    return list(db_session.execute(stmt).scalars().all())


def find_new_documents_for_workflow(
    *,
    db_session: Session,
    workflow: AgentWorkflow,
    since: datetime,
    limit: int = 10,
) -> list[Document]:
    """Find newly indexed/updated documents matching this agent's knowledge scope."""
    config = workflow.new_docs_config or {}
    configured_ds_ids: list[int] = [
        int(x) for x in (config.get("document_set_ids") or []) if isinstance(x, (int, str))
    ]
    if not configured_ds_ids:
        configured_ds_ids = list(
            db_session.execute(
                select(Persona__DocumentSet.document_set_id).where(
                    Persona__DocumentSet.persona_id == workflow.persona_id
                )
            )
            .scalars()
            .all()
        )

    stmt = select(Document).where(
        or_(
            Document.last_synced > since,
            Document.doc_updated_at > since,
        )
    )
    if configured_ds_ids:
        stmt = (
            stmt.join(
                DocumentByConnectorCredentialPair,
                DocumentByConnectorCredentialPair.id == Document.id,
            )
            .join(
                DocumentSet__ConnectorCredentialPair,
                DocumentSet__ConnectorCredentialPair.connector_credential_pair_id
                == DocumentByConnectorCredentialPair.connector_credential_pair_id,
            )
            .where(
                DocumentSet__ConnectorCredentialPair.document_set_id.in_(
                    configured_ds_ids
                )
            )
        )

    stmt = stmt.order_by(desc(Document.last_synced)).limit(limit)
    return list(db_session.execute(stmt).scalars().unique().all())
