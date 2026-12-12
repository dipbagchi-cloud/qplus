"""Celery tasks for agent workflows: the due-schedule dispatcher, the
new-documents trigger and the run executor."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

from celery import Task, shared_task

from onyx.background.celery.apps.app_base import task_logger
from onyx.configs.constants import (
    OnyxCeleryPriority,
    OnyxCeleryQueues,
    OnyxCeleryTask,
)
from onyx.db.agent_workflow import (
    advance_workflow_next_run,
    claim_due_agent_workflows,
    create_workflow_run,
    find_new_documents_for_workflow,
    has_in_flight_workflow_run,
    list_new_doc_trigger_workflows,
)
from onyx.db.engine.sql_engine import get_session_with_current_tenant
from onyx.server.features.agent_workflows.executor import run_agent_workflow_logic

# Max workflows claimed per beat tick. The claim query uses
# `FOR UPDATE SKIP LOCKED`, so concurrent ticks do not double-claim.
DISPATCH_BATCH_SIZE = 50

# A run message older than this is dropped; the next tick dispatches again.
RUN_EXPIRES_SECONDS = 15 * 60


@shared_task(  # ty: ignore[invalid-argument-type]
    name=OnyxCeleryTask.AGENT_WORKFLOWS_DISPATCH_DUE,
    ignore_result=True,
    bind=True,
)
def dispatch_due_agent_workflows(self: Task, *, tenant_id: str) -> int:
    """Claim due ``AgentWorkflow`` rows and enqueue their execution."""
    now = datetime.now(tz=timezone.utc)
    to_enqueue: list[UUID] = []

    with get_session_with_current_tenant() as db_session:
        due_workflows = claim_due_agent_workflows(
            db_session=db_session,
            now=now,
            batch_size=DISPATCH_BATCH_SIZE,
        )
        if not due_workflows:
            return 0

        for workflow in due_workflows:
            try:
                if not has_in_flight_workflow_run(
                    db_session=db_session, workflow_id=workflow.id
                ):
                    run = create_workflow_run(
                        db_session=db_session,
                        workflow=workflow,
                        triggered_by_user_id=workflow.user_id,
                        trigger_source="scheduled",
                        status="queued",
                    )
                    to_enqueue.append(run.id)
                advance_workflow_next_run(
                    db_session=db_session, workflow=workflow, now=now
                )
            except Exception:
                task_logger.exception(
                    "Error dispatching due agent workflow %s", workflow.id
                )

        db_session.commit()

    for run_id in to_enqueue:
        try:
            self.app.send_task(
                OnyxCeleryTask.AGENT_WORKFLOW_RUN,
                kwargs={"run_id": str(run_id), "tenant_id": tenant_id},
                queue=OnyxCeleryQueues.SCHEDULED_TASKS,
                priority=OnyxCeleryPriority.MEDIUM,
                expires=RUN_EXPIRES_SECONDS,
            )
        except Exception:
            task_logger.exception(
                "Failed to enqueue agent workflow run %s", run_id
            )

    return len(to_enqueue)


@shared_task(  # ty: ignore[invalid-argument-type]
    name=OnyxCeleryTask.AGENT_WORKFLOWS_CHECK_NEW_DOCS,
    ignore_result=True,
    bind=True,
)
def check_new_docs_agent_workflows(self: Task, *, tenant_id: str) -> int:
    """Check for newly indexed documents and trigger matching agent workflows."""
    now = datetime.now(tz=timezone.utc)
    to_enqueue: list[tuple[UUID, str]] = []

    with get_session_with_current_tenant() as db_session:
        workflows = list_new_doc_trigger_workflows(db_session=db_session)
        if not workflows:
            return 0

        for workflow in workflows:
            try:
                if has_in_flight_workflow_run(
                    db_session=db_session, workflow_id=workflow.id
                ):
                    continue
                cfg = dict(workflow.new_docs_config or {})
                raw_last = cfg.get("last_checked_at")
                if isinstance(raw_last, str) and raw_last:
                    since = datetime.fromisoformat(raw_last)
                    if since.tzinfo is None:
                        since = since.replace(tzinfo=timezone.utc)
                else:
                    since = now - timedelta(minutes=5)

                new_docs = find_new_documents_for_workflow(
                    db_session=db_session,
                    workflow=workflow,
                    since=since,
                    limit=10,
                )
                cfg["last_checked_at"] = now.isoformat()
                workflow.new_docs_config = cfg

                if not new_docs:
                    continue

                doc_summary = ", ".join(
                    (d.semantic_id or d.id) for d in new_docs[:5]
                )
                run = create_workflow_run(
                    db_session=db_session,
                    workflow=workflow,
                    triggered_by_user_id=workflow.user_id,
                    trigger_source="new_documents",
                    status="queued",
                )
                to_enqueue.append((run.id, doc_summary))
            except Exception:
                task_logger.exception(
                    "Error checking new docs for agent workflow %s", workflow.id
                )

        db_session.commit()

    for run_id, doc_summary in to_enqueue:
        try:
            self.app.send_task(
                OnyxCeleryTask.AGENT_WORKFLOW_RUN,
                kwargs={
                    "run_id": str(run_id),
                    "tenant_id": tenant_id,
                    "new_documents_ctx": doc_summary,
                },
                queue=OnyxCeleryQueues.SCHEDULED_TASKS,
                priority=OnyxCeleryPriority.MEDIUM,
                expires=RUN_EXPIRES_SECONDS,
            )
        except Exception:
            task_logger.exception(
                "Failed to enqueue new-doc agent workflow run %s", run_id
            )

    return len(to_enqueue)


@shared_task(  # ty: ignore[invalid-argument-type]
    name=OnyxCeleryTask.AGENT_WORKFLOW_RUN,
    ignore_result=True,
    acks_late=False,
    bind=True,
    track_started=True,
)
def run_agent_workflow(
    self: Task,
    *,
    run_id: str,
    tenant_id: str,
    new_documents_ctx: str = "",
) -> None:
    """Execute one agent workflow run via :func:`run_agent_workflow_logic`."""
    _ = self
    _ = tenant_id
    try:
        run_agent_workflow_logic(
            UUID(run_id),
            new_documents_ctx=new_documents_ctx,
        )
    except Exception:
        task_logger.exception(
            "Unhandled exception in run_agent_workflow for run %s", run_id
        )
