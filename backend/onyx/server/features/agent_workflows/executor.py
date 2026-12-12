"""Headless executor for Agent Workflows (simple tasks, multi-step DAGs, and human review)."""

from __future__ import annotations

import time
from datetime import datetime
from datetime import timedelta
from datetime import timezone
from typing import Any
from uuid import UUID

from onyx.chat.process_message import run_chat_turn
from onyx.configs.constants import NotificationType
from onyx.db.agent_workflow import get_run_by_id
from onyx.db.agent_workflow import get_workflow_by_persona_id
from onyx.db.agent_workflow import update_workflow_run
from onyx.db.engine.sql_engine import get_session_with_current_tenant
from onyx.db.models import AgentWorkflow
from onyx.db.models import AgentWorkflowRun
from onyx.db.models import Persona
from onyx.db.models import User
from onyx.db.notification import create_notification
from onyx.integrations.models import ApprovalMode
from onyx.server.features.agent_workflows.schedule import resolve_zoneinfo
from onyx.server.query_and_chat.models import ChatSessionCreationRequest
from onyx.server.query_and_chat.models import SendMessageRequest
from onyx.utils.logger import setup_logger
from shared_configs.contextvars import CURRENT_USER_ID_CONTEXTVAR

logger = setup_logger()

MAX_STEPS_PER_RUN = 30
SUMMARY_MAX_CHARS = 240


def _display_name(user: User | None) -> str:
    if user is None:
        return "Team"
    if user.personal_name and user.personal_name.strip():
        return user.personal_name.strip()
    local = (user.email or "").split("@")[0]
    return local or "Team"


def render_workflow_variables(
    template: str,
    *,
    persona_name: str,
    user: User | None,
    tz_name: str,
    new_documents: str = "",
) -> str:
    """Interpolate supported {{variable}} placeholders in workflow instructions."""
    tz = resolve_zoneinfo(tz_name)
    now_local = datetime.now(tz=timezone.utc).astimezone(tz)
    yesterday_local = now_local - timedelta(days=1)

    replacements = {
        "{{date}}": now_local.strftime("%Y-%m-%d"),
        "{{yesterday}}": yesterday_local.strftime("%Y-%m-%d"),
        "{{day_of_week}}": now_local.strftime("%A"),
        "{{user_name}}": _display_name(user),
        "{{workflow_name}}": persona_name,
        "{{new_documents}}": new_documents or "newly indexed documents",
    }
    out = template or ""
    for token, value in replacements.items():
        out = out.replace(token, value)
    return out


def _emit_workflow_notification(
    *,
    db_session: Any,
    user_id: UUID | None,
    persona: Persona,
    run_id: UUID,
    chat_session_id: UUID | None,
    notif_type: NotificationType,
    title: str,
    description: str | None = None,
) -> None:
    if user_id is None:
        return
    link = (
        f"/app?chatId={chat_session_id}"
        if chat_session_id is not None and notif_type == NotificationType.AGENT_WORKFLOW_COMPLETED
        else f"/app/agents/edit/{persona.id}?step=workflow&subtab=runs"
    )
    try:
        create_notification(
            user_id=user_id,
            notif_type=notif_type,
            db_session=db_session,
            title=title,
            description=description,
            additional_data={
                "persona_id": persona.id,
                "run_id": str(run_id),
                "chat_session_id": str(chat_session_id) if chat_session_id else None,
                "link": link,
            },
            autocommit=True,
        )
    except Exception:
        logger.exception(
            "Failed to emit agent workflow notification for run %s", run_id
        )


def _run_persona_turn(
    *,
    user: User,
    persona_id: int,
    message: str,
    chat_session_id: UUID | None,
    session_description: str,
    additional_context: str | None = None,
) -> tuple[str, UUID | None, str | None]:
    """Execute one headless turn against ``persona_id`` inside a real ChatSession."""
    req = SendMessageRequest(
        message=message,
        chat_session_id=chat_session_id,
        chat_session_info=(
            None
            if chat_session_id is not None
            else ChatSessionCreationRequest(
                persona_id=persona_id,
                description=session_description[:180],
            )
        ),
        additional_context=additional_context,
    )
    token = CURRENT_USER_ID_CONTEXTVAR.set(str(user.id))
    try:
        # Workflow runs are headless: no person can answer an approval request.
        full = run_chat_turn(
            new_msg_req=req,
            user=user,
            additional_context=additional_context,
            approval_mode=ApprovalMode.NO_APPROVER,
        )
    finally:
        CURRENT_USER_ID_CONTEXTVAR.reset(token)
    resolved_chat_id = full.chat_session_id or chat_session_id
    return full.answer or "", resolved_chat_id, full.error_msg


def _resolve_run_user(db_session: Any, run: AgentWorkflowRun, workflow: AgentWorkflow, persona: Persona) -> User | None:
    candidate_ids = [
        run.triggered_by_user_id,
        workflow.user_id,
        persona.user_id,
    ]
    for uid in candidate_ids:
        if uid is not None:
            u = db_session.get(User, uid)
            if u is not None and u.is_active:
                return u
    # Fallback to first active user in single-user local dev
    return db_session.query(User).filter(User.is_active.is_(True)).first()


def _find_next_edges(
    edges: list[dict[str, Any]],
    source_id: str,
    preferred_handle: str | None = None,
) -> list[dict[str, Any]]:
    matching = [e for e in edges if e.get("source") == source_id]
    if preferred_handle is not None:
        handle_filtered = [
            e
            for e in matching
            if (e.get("sourceHandle") or "").lower() == preferred_handle.lower()
        ]
        if handle_filtered:
            return handle_filtered
    return matching


def _execute_steps_graph(
    *,
    workflow: AgentWorkflow,
    persona: Persona,
    user: User,
    run: AgentWorkflowRun,
    db_session: Any,
    start_node_ids: list[str] | None = None,
    initial_context: str = "",
    initial_trace: list[dict[str, Any]] | None = None,
    new_documents_ctx: str = "",
) -> None:
    steps_json = workflow.steps_json or {}
    nodes_list: list[dict[str, Any]] = list(steps_json.get("nodes") or [])
    edges_list: list[dict[str, Any]] = list(steps_json.get("edges") or [])
    node_map: dict[str, dict[str, Any]] = {
        str(n["id"]): n for n in nodes_list if isinstance(n, dict) and n.get("id")
    }

    if not node_map:
        update_workflow_run(
            db_session=db_session,
            run_id=run.id,
            status="failed",
            error_message="Workflow has no configured steps.",
            finished_at=datetime.now(tz=timezone.utc),
        )
        return

    queue_ids: list[str]
    if start_node_ids is not None:
        queue_ids = list(start_node_ids)
    else:
        start_nodes = [n["id"] for n in nodes_list if n.get("type") == "start"]
        if start_nodes:
            queue_ids = []
            for sid in start_nodes:
                for edge in _find_next_edges(edges_list, str(sid)):
                    if edge.get("target"):
                        queue_ids.append(str(edge["target"]))
        else:
            queue_ids = [str(nodes_list[0]["id"])]

    trace: list[dict[str, Any]] = list(initial_trace or [])
    chat_session_id = run.chat_session_id
    latest_output = initial_context
    trigger_label = run.trigger_source.replace("_", " ").title()
    session_desc = f"{persona.name} · {trigger_label}"
    executed_count = 0

    while queue_ids and executed_count < MAX_STEPS_PER_RUN:
        node_id = queue_ids.pop(0)
        node = node_map.get(node_id)
        if node is None:
            continue

        executed_count += 1
        node_type = str(node.get("type") or "agent_step")
        node_title = str(node.get("title") or node_type)
        cfg: dict[str, Any] = dict(node.get("config") or {})
        step_started = datetime.now(tz=timezone.utc).isoformat()

        if node_type == "start":
            for edge in _find_next_edges(edges_list, node_id):
                if edge.get("target"):
                    queue_ids.append(str(edge["target"]))
            continue

        if node_type == "wait":
            seconds = min(15, max(0, int(cfg.get("seconds") or 1)))
            if seconds > 0:
                time.sleep(seconds)
            trace.append(
                {
                    "node_id": node_id,
                    "title": node_title,
                    "type": node_type,
                    "status": "succeeded",
                    "output": f"Waited {seconds}s",
                    "started_at": step_started,
                    "finished_at": datetime.now(tz=timezone.utc).isoformat(),
                }
            )
            update_workflow_run(db_session=db_session, run_id=run.id, step_trace=trace)
            for edge in _find_next_edges(edges_list, node_id):
                if edge.get("target"):
                    queue_ids.append(str(edge["target"]))
            continue

        if node_type == "review":
            downstream = [
                str(e["target"])
                for e in _find_next_edges(edges_list, node_id, "approve")
                if e.get("target")
            ]
            if not downstream:
                downstream = [
                    str(e["target"])
                    for e in _find_next_edges(edges_list, node_id)
                    if e.get("target")
                ]
            trace.append(
                {
                    "node_id": node_id,
                    "title": node_title,
                    "type": node_type,
                    "status": "awaiting_approval",
                    "output": latest_output[:1000],
                    "next_node_ids": downstream,
                    "started_at": step_started,
                    "finished_at": datetime.now(tz=timezone.utc).isoformat(),
                }
            )
            update_workflow_run(
                db_session=db_session,
                run_id=run.id,
                status="awaiting_approval",
                chat_session_id=chat_session_id,
                draft_output=latest_output,
                step_trace=trace,
                summary=(latest_output or "Awaiting human review")[:SUMMARY_MAX_CHARS],
            )
            _emit_workflow_notification(
                db_session=db_session,
                user_id=user.id,
                persona=persona,
                run_id=run.id,
                chat_session_id=chat_session_id,
                notif_type=NotificationType.AGENT_WORKFLOW_AWAITING_APPROVAL,
                title=f"{persona.name}: Review required before continuing",
                description=(latest_output or "")[:140],
            )
            return

        if node_type == "notify":
            raw_msg = str(cfg.get("message") or "{{workflow_name}} finished")
            rendered_msg = render_workflow_variables(
                raw_msg,
                persona_name=persona.name,
                user=user,
                tz_name=workflow.schedule_timezone,
                new_documents=new_documents_ctx,
            )
            trace.append(
                {
                    "node_id": node_id,
                    "title": node_title,
                    "type": node_type,
                    "status": "succeeded",
                    "output": rendered_msg,
                    "started_at": step_started,
                    "finished_at": datetime.now(tz=timezone.utc).isoformat(),
                }
            )
            _emit_workflow_notification(
                db_session=db_session,
                user_id=user.id,
                persona=persona,
                run_id=run.id,
                chat_session_id=chat_session_id,
                notif_type=NotificationType.AGENT_WORKFLOW_COMPLETED,
                title=rendered_msg,
                description=(latest_output or "")[:160] or None,
            )
            update_workflow_run(
                db_session=db_session,
                run_id=run.id,
                chat_session_id=chat_session_id,
                step_trace=trace,
            )
            for edge in _find_next_edges(edges_list, node_id):
                if edge.get("target"):
                    queue_ids.append(str(edge["target"]))
            continue

        # AI / Logic / Data & Action steps executed via the Persona LLM + Tools
        raw_instruction = str(
            cfg.get("instructions")
            or cfg.get("query")
            or cfg.get("expression")
            or cfg.get("prompt")
            or cfg.get("code")
            or workflow.task_prompt
            or f"Execute step: {node_title}"
        )
        rendered_instruction = render_workflow_variables(
            raw_instruction,
            persona_name=persona.name,
            user=user,
            tz_name=workflow.schedule_timezone,
            new_documents=new_documents_ctx,
        )

        if node_type in ("condition", "check"):
            prompt_msg = (
                f"Evaluate this workflow check/condition strictly based on the prior context:\n"
                f"Condition: {rendered_instruction}\n\n"
                f"Prior step output:\n{latest_output[:4000]}\n\n"
                f"Start your response with YES or NO on the first line, followed by a brief reason."
            )
        elif node_type == "classify":
            cats = cfg.get("categories") or ["High Priority", "Standard"]
            prompt_msg = (
                f"Classify the following context into one of these categories: {', '.join(map(str, cats))}.\n"
                f"Instructions: {rendered_instruction}\n\n"
                f"Context:\n{latest_output[:4000]}"
            )
        elif node_type == "search_knowledge":
            prompt_msg = (
                f"Search internal knowledge and summarize findings relevant to:\n"
                f"{rendered_instruction}"
            )
        elif node_type == "for_each":
            prompt_msg = (
                f"Iterate over each item in the previous output and apply these instructions:\n"
                f"{rendered_instruction}\n\n"
                f"Input items:\n{latest_output[:4000]}"
            )
        else:
            prompt_msg = rendered_instruction
            if latest_output:
                prompt_msg = f"{rendered_instruction}\n\nContext from previous step:\n{latest_output[:4000]}"

        answer, chat_session_id, err = _run_persona_turn(
            user=user,
            persona_id=persona.id,
            message=prompt_msg,
            chat_session_id=chat_session_id,
            session_description=session_desc,
        )
        if err:
            trace.append(
                {
                    "node_id": node_id,
                    "title": node_title,
                    "type": node_type,
                    "status": "failed",
                    "output": err,
                    "started_at": step_started,
                    "finished_at": datetime.now(tz=timezone.utc).isoformat(),
                }
            )
            update_workflow_run(
                db_session=db_session,
                run_id=run.id,
                status="failed",
                chat_session_id=chat_session_id,
                step_trace=trace,
                error_message=err,
                finished_at=datetime.now(tz=timezone.utc),
            )
            _emit_workflow_notification(
                db_session=db_session,
                user_id=user.id,
                persona=persona,
                run_id=run.id,
                chat_session_id=chat_session_id,
                notif_type=NotificationType.AGENT_WORKFLOW_FAILED,
                title=f"{persona.name}: Workflow step '{node_title}' failed",
                description=err[:160],
            )
            return

        latest_output = answer
        trace.append(
            {
                "node_id": node_id,
                "title": node_title,
                "type": node_type,
                "status": "succeeded",
                "output": answer[:1500],
                "started_at": step_started,
                "finished_at": datetime.now(tz=timezone.utc).isoformat(),
            }
        )
        update_workflow_run(
            db_session=db_session,
            run_id=run.id,
            chat_session_id=chat_session_id,
            step_trace=trace,
        )

        preferred: str | None = None
        if node_type in ("condition", "check"):
            first_line = (answer or "").strip().splitlines()[0].upper() if answer else ""
            preferred = "yes" if first_line.startswith("YES") or "TRUE" in first_line else "no"

        for edge in _find_next_edges(edges_list, node_id, preferred):
            if edge.get("target"):
                queue_ids.append(str(edge["target"]))

    update_workflow_run(
        db_session=db_session,
        run_id=run.id,
        status="succeeded",
        chat_session_id=chat_session_id,
        summary=(latest_output or "Workflow completed")[:SUMMARY_MAX_CHARS],
        step_trace=trace,
        finished_at=datetime.now(tz=timezone.utc),
    )


def run_agent_workflow_logic(
    run_id: UUID,
    new_documents_ctx: str = "",
) -> None:
    """Execute an ``AgentWorkflowRun`` end-to-end inside a Celery worker or manual thread."""
    with get_session_with_current_tenant() as db_session:
        run = get_run_by_id(db_session=db_session, run_id=run_id)
        if run is None:
            logger.warning("AgentWorkflowRun %s not found", run_id)
            return
        if run.status not in ("queued", "running"):
            logger.info("AgentWorkflowRun %s already in state %s", run_id, run.status)
            return

        workflow = get_workflow_by_persona_id(
            db_session=db_session, persona_id=run.persona_id
        )
        persona = db_session.get(Persona, run.persona_id)
        if workflow is None or persona is None or persona.deleted:
            update_workflow_run(
                db_session=db_session,
                run_id=run_id,
                status="failed",
                error_message="Agent or workflow configuration not found.",
                finished_at=datetime.now(tz=timezone.utc),
            )
            return

        user = _resolve_run_user(db_session, run, workflow, persona)
        if user is None:
            update_workflow_run(
                db_session=db_session,
                run_id=run_id,
                status="failed",
                error_message="No active user available to run workflow.",
                finished_at=datetime.now(tz=timezone.utc),
            )
            return

        update_workflow_run(db_session=db_session, run_id=run_id, status="running")

        try:
            if workflow.mode == "steps" and (workflow.steps_json or {}).get("nodes"):
                _execute_steps_graph(
                    workflow=workflow,
                    persona=persona,
                    user=user,
                    run=run,
                    db_session=db_session,
                    new_documents_ctx=new_documents_ctx,
                )
                return

            # Simple task mode
            raw_task = (
                run.resolved_prompt
                or workflow.task_prompt
                or persona.task_prompt
                or persona.description
                or f"Execute {persona.name} briefing for {{{{date}}}}."
            )
            rendered_prompt = render_workflow_variables(
                raw_task,
                persona_name=persona.name,
                user=user,
                tz_name=workflow.schedule_timezone,
                new_documents=new_documents_ctx,
            )
            update_workflow_run(
                db_session=db_session,
                run_id=run_id,
                resolved_prompt=rendered_prompt,
            )

            trigger_label = run.trigger_source.replace("_", " ").title()
            session_desc = f"{persona.name} · {trigger_label}"
            step_started = datetime.now(tz=timezone.utc).isoformat()

            if workflow.review_before_acting:
                draft_prompt = (
                    f"{rendered_prompt}\n\n"
                    f"[WORKFLOW GUARDRAIL — REVIEW BEFORE ACTING]: Draft the full result using "
                    f"read-only lookups only. Present the proposed output and any outbound actions "
                    f"for human approval without sending, posting, or modifying external systems yet."
                )
                answer, chat_id, err = _run_persona_turn(
                    user=user,
                    persona_id=persona.id,
                    message=draft_prompt,
                    chat_session_id=None,
                    session_description=session_desc,
                )
                if err:
                    update_workflow_run(
                        db_session=db_session,
                        run_id=run_id,
                        status="failed",
                        chat_session_id=chat_id,
                        error_message=err,
                        finished_at=datetime.now(tz=timezone.utc),
                    )
                    _emit_workflow_notification(
                        db_session=db_session,
                        user_id=user.id,
                        persona=persona,
                        run_id=run_id,
                        chat_session_id=chat_id,
                        notif_type=NotificationType.AGENT_WORKFLOW_FAILED,
                        title=f"{persona.name} draft failed",
                        description=err[:160],
                    )
                    return

                trace = [
                    {
                        "node_id": "task_draft",
                        "title": "Draft response (read-only)",
                        "type": "agent_step",
                        "status": "succeeded",
                        "output": answer[:1500],
                        "started_at": step_started,
                        "finished_at": datetime.now(tz=timezone.utc).isoformat(),
                    },
                    {
                        "node_id": "review_gate",
                        "title": "Review before acting",
                        "type": "review",
                        "status": "awaiting_approval",
                        "output": "Waiting for Accept, Revise, or Reject.",
                        "started_at": datetime.now(tz=timezone.utc).isoformat(),
                        "finished_at": datetime.now(tz=timezone.utc).isoformat(),
                    },
                ]
                update_workflow_run(
                    db_session=db_session,
                    run_id=run_id,
                    status="awaiting_approval",
                    chat_session_id=chat_id,
                    draft_output=answer,
                    summary=answer[:SUMMARY_MAX_CHARS],
                    step_trace=trace,
                )
                _emit_workflow_notification(
                    db_session=db_session,
                    user_id=user.id,
                    persona=persona,
                    run_id=run_id,
                    chat_session_id=chat_id,
                    notif_type=NotificationType.AGENT_WORKFLOW_AWAITING_APPROVAL,
                    title=f"{persona.name} draft ready for review",
                    description=answer[:140],
                )
                return

            answer, chat_id, err = _run_persona_turn(
                user=user,
                persona_id=persona.id,
                message=rendered_prompt,
                chat_session_id=None,
                session_description=session_desc,
            )
            if err:
                update_workflow_run(
                    db_session=db_session,
                    run_id=run_id,
                    status="failed",
                    chat_session_id=chat_id,
                    error_message=err,
                    finished_at=datetime.now(tz=timezone.utc),
                )
                _emit_workflow_notification(
                    db_session=db_session,
                    user_id=user.id,
                    persona=persona,
                    run_id=run_id,
                    chat_session_id=chat_id,
                    notif_type=NotificationType.AGENT_WORKFLOW_FAILED,
                    title=f"{persona.name} run failed",
                    description=err[:160],
                )
                return

            trace = [
                {
                    "node_id": "task_1",
                    "title": "Task execution",
                    "type": "agent_step",
                    "status": "succeeded",
                    "output": answer[:1500],
                    "started_at": step_started,
                    "finished_at": datetime.now(tz=timezone.utc).isoformat(),
                }
            ]
            update_workflow_run(
                db_session=db_session,
                run_id=run_id,
                status="succeeded",
                chat_session_id=chat_id,
                summary=answer[:SUMMARY_MAX_CHARS],
                step_trace=trace,
                finished_at=datetime.now(tz=timezone.utc),
            )
            _emit_workflow_notification(
                db_session=db_session,
                user_id=user.id,
                persona=persona,
                run_id=run_id,
                chat_session_id=chat_id,
                notif_type=NotificationType.AGENT_WORKFLOW_COMPLETED,
                title=f"{persona.name} completed",
                description=answer[:140],
            )
        except Exception as exc:
            logger.exception("Unhandled error running AgentWorkflowRun %s", run_id)
            update_workflow_run(
                db_session=db_session,
                run_id=run_id,
                status="failed",
                error_message=str(exc),
                finished_at=datetime.now(tz=timezone.utc),
            )
            _emit_workflow_notification(
                db_session=db_session,
                user_id=user.id,
                persona=persona,
                run_id=run_id,
                chat_session_id=run.chat_session_id,
                notif_type=NotificationType.AGENT_WORKFLOW_FAILED,
                title=f"{persona.name} run failed",
                description=str(exc)[:140],
            )


def handle_review_decision(
    *,
    run_id: UUID,
    decision: str,
    instructions: str | None,
    user: User,
    db_session: Any,
) -> AgentWorkflowRun:
    """Handle Accept, Revise, or Reject on an ``awaiting_approval`` workflow run."""
    run = get_run_by_id(db_session=db_session, run_id=run_id)
    if run is None:
        raise ValueError("Workflow run not found")
    if run.status != "awaiting_approval":
        raise ValueError(f"Run is '{run.status}', not awaiting approval")

    workflow = get_workflow_by_persona_id(
        db_session=db_session, persona_id=run.persona_id
    )
    persona = db_session.get(Persona, run.persona_id)
    if workflow is None or persona is None:
        raise ValueError("Agent or workflow not found")

    if decision == "reject":
        updated = update_workflow_run(
            db_session=db_session,
            run_id=run.id,
            status="rejected",
            summary="Rejected by user during review.",
            finished_at=datetime.now(tz=timezone.utc),
        )
        assert updated is not None
        return updated

    if decision == "revise":
        revise_prompt = (
            f"Please revise the previous draft according to these instructions:\n"
            f"{(instructions or 'Refine and tighten the response.').strip()}\n\n"
            f"Remain in draft-only review mode until accepted."
        )
        answer, chat_id, err = _run_persona_turn(
            user=user,
            persona_id=persona.id,
            message=revise_prompt,
            chat_session_id=run.chat_session_id,
            session_description=f"{persona.name} · Revision",
        )
        if err:
            updated = update_workflow_run(
                db_session=db_session,
                run_id=run.id,
                status="failed",
                chat_session_id=chat_id,
                error_message=err,
                finished_at=datetime.now(tz=timezone.utc),
            )
            assert updated is not None
            return updated

        trace = list(run.step_trace or [])
        trace.append(
            {
                "node_id": f"revise_{len(trace)+1}",
                "title": "Revision",
                "type": "agent_step",
                "status": "awaiting_approval",
                "output": answer[:1500],
                "started_at": datetime.now(tz=timezone.utc).isoformat(),
                "finished_at": datetime.now(tz=timezone.utc).isoformat(),
            }
        )
        updated = update_workflow_run(
            db_session=db_session,
            run_id=run.id,
            status="awaiting_approval",
            chat_session_id=chat_id,
            draft_output=answer,
            summary=answer[:SUMMARY_MAX_CHARS],
            step_trace=trace,
        )
        assert updated is not None
        return updated

    # decision == "accept"
    trace = list(run.step_trace or [])
    review_entry = next(
        (item for item in reversed(trace) if item.get("type") == "review"),
        None,
    )
    next_node_ids = (
        list(review_entry.get("next_node_ids") or [])
        if review_entry and isinstance(review_entry, dict)
        else []
    )
    if workflow.mode == "steps" and next_node_ids:
        update_workflow_run(db_session=db_session, run_id=run.id, status="running")
        _execute_steps_graph(
            workflow=workflow,
            persona=persona,
            user=user,
            run=run,
            db_session=db_session,
            start_node_ids=next_node_ids,
            initial_context=run.draft_output or "",
            initial_trace=trace,
        )
        refreshed = get_run_by_id(db_session=db_session, run_id=run.id)
        assert refreshed is not None
        return refreshed

    # Simple mode acceptance -> finalize & allow action execution
    accept_prompt = (
        f"The draft has been APPROVED by { _display_name(user) }. "
        f"{f'Additional guidance: {instructions}' if instructions else ''} "
        f"Proceed with finalizing and executing any proposed actions cleanly."
    )
    answer, chat_id, err = _run_persona_turn(
        user=user,
        persona_id=persona.id,
        message=accept_prompt,
        chat_session_id=run.chat_session_id,
        session_description=f"{persona.name} · Approved",
    )
    if err:
        updated = update_workflow_run(
            db_session=db_session,
            run_id=run.id,
            status="failed",
            chat_session_id=chat_id,
            error_message=err,
            finished_at=datetime.now(tz=timezone.utc),
        )
        assert updated is not None
        return updated

    trace.append(
        {
            "node_id": f"execute_{len(trace)+1}",
            "title": "Approved & Executed",
            "type": "action",
            "status": "succeeded",
            "output": answer[:1500],
            "started_at": datetime.now(tz=timezone.utc).isoformat(),
            "finished_at": datetime.now(tz=timezone.utc).isoformat(),
        }
    )
    updated = update_workflow_run(
        db_session=db_session,
        run_id=run.id,
        status="succeeded",
        chat_session_id=chat_id,
        summary=(answer or run.draft_output or "Approved & executed")[:SUMMARY_MAX_CHARS],
        step_trace=trace,
        finished_at=datetime.now(tz=timezone.utc),
    )
    _emit_workflow_notification(
        db_session=db_session,
        user_id=user.id,
        persona=persona,
        run_id=run.id,
        chat_session_id=chat_id,
        notif_type=NotificationType.AGENT_WORKFLOW_COMPLETED,
        title=f"{persona.name} approved and completed",
        description=(answer or "")[:140],
    )
    assert updated is not None
    return updated
