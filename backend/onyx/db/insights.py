"""Database queries, cost estimation, and telemetry helpers for Insights."""

from __future__ import annotations

import datetime
import math
import os
from collections import defaultdict
from dataclasses import dataclass
from typing import Any
from uuid import UUID

from sqlalchemy import and_
from sqlalchemy import case
from sqlalchemy import desc
from sqlalchemy import func
from sqlalchemy import select
from sqlalchemy.orm import Session

from onyx.configs.constants import MessageType
from onyx.db.models import AgentWorkflow
from onyx.db.models import AgentWorkflowRun
from onyx.db.models import ChatMessage
from onyx.db.models import ChatMessageFeedback
from onyx.db.models import ChatSession
from onyx.db.models import Connector
from onyx.db.models import ConnectorCredentialPair
from onyx.db.models import InsightsAlertRule
from onyx.db.models import InsightsBudgetCap
from onyx.db.models import LLMTelemetryEvent
from onyx.db.models import Persona
from onyx.db.models import TokenRateLimit
from onyx.db.models import User
from onyx.db.models import User__UserGroup
from onyx.db.models import UserGroup
from onyx.db.models import UserProject
from onyx.utils.logger import setup_logger

logger = setup_logger()


# USD cost per 1M tokens (input, output, cached_input)
_MODEL_PRICING_PER_1M: list[tuple[str, tuple[float, float, float]]] = [
    ("claude-opus-4", (15.0, 75.0, 1.5)),
    ("claude-3-opus", (15.0, 75.0, 1.5)),
    ("claude-sonnet-4", (3.0, 15.0, 0.3)),
    ("claude-3-5-sonnet", (3.0, 15.0, 0.3)),
    ("claude-3-7-sonnet", (3.0, 15.0, 0.3)),
    ("claude-3-5-haiku", (0.8, 4.0, 0.08)),
    ("claude-haiku", (0.8, 4.0, 0.08)),
    ("gpt-5-mini", (0.25, 2.0, 0.025)),
    ("gpt-5", (1.25, 10.0, 0.125)),
    ("gpt-4.1-mini", (0.4, 1.6, 0.1)),
    ("gpt-4.1-nano", (0.1, 0.4, 0.025)),
    ("gpt-4.1", (2.0, 8.0, 0.5)),
    ("gpt-4o-mini", (0.15, 0.6, 0.075)),
    ("gpt-4o", (2.5, 10.0, 1.25)),
    ("o3-mini", (1.1, 4.4, 0.55)),
    ("o3", (2.0, 8.0, 0.5)),
    ("gemini-2.5-pro", (1.25, 10.0, 0.31)),
    ("gemini-2.5-flash", (0.15, 0.6, 0.0375)),
    ("gemini-2.0-flash", (0.1, 0.4, 0.025)),
    ("deepseek-r1", (0.55, 2.19, 0.14)),
    ("deepseek", (0.27, 1.1, 0.07)),
    ("kimi-k", (0.6, 2.4, 0.15)),
    ("qwen", (0.35, 1.2, 0.1)),
    ("llama", (0.2, 0.6, 0.05)),
    ("ollama", (0.0, 0.0, 0.0)),
    ("free", (0.0, 0.0, 0.0)),
]

_DEFAULT_PRICING = (1.0, 4.0, 0.25)


def estimate_cost_usd(
    model_name: str | None,
    input_tokens: int,
    output_tokens: int,
    cached_tokens: int = 0,
) -> float:
    """Estimate request cost in USD from model name and token breakdown."""
    normalized = (model_name or "").lower()
    in_rate, out_rate, cache_rate = _DEFAULT_PRICING
    for pattern, rates in _MODEL_PRICING_PER_1M:
        if pattern in normalized:
            in_rate, out_rate, cache_rate = rates
            break

    billable_input = max(0, input_tokens - cached_tokens)
    cost = (
        (billable_input / 1_000_000.0) * in_rate
        + (max(0, output_tokens) / 1_000_000.0) * out_rate
        + (max(0, cached_tokens) / 1_000_000.0) * cache_rate
    )
    return round(cost, 6)


def classify_error_category(
    error_text: str | None, error_code: str | None = None
) -> str:
    """Classify an LLM or tool failure into an actionable operational bucket."""
    combined = f"{error_code or ''} {error_text or ''}".lower()
    if any(k in combined for k in ("auth", "401", "403", "api key", "invalid_api_key", "permission", "unauthorized")):
        return "auth"
    if any(k in combined for k in ("quota", "rate limit", "429", "insufficient_quota", "billing", "limit exceeded")):
        return "quota"
    if any(k in combined for k in ("timeout", "timed out", "deadline", "504", "readtimeout")):
        return "timeout"
    if any(k in combined for k in ("tool", "mcp", "connector", "sandbox")):
        return "tool"
    if combined.strip():
        return "provider"
    return "unknown"


def record_llm_telemetry_event(
    db_session: Session,
    *,
    user_id: UUID | None,
    chat_session_id: UUID | None = None,
    workflow_run_id: UUID | None = None,
    persona_id: int | None = None,
    provider: str = "unknown",
    model_name: str = "unknown",
    input_tokens: int = 0,
    output_tokens: int = 0,
    cached_tokens: int = 0,
    cost_usd: float | None = None,
    ttft_ms: int | None = None,
    latency_ms: int | None = None,
    status: str = "ok",
    error_category: str | None = None,
    error_message: str | None = None,
    citation_count: int = 0,
) -> None:
    """Persist one telemetry row safely without ever breaking caller execution."""
    try:
        resolved_cost = (
            cost_usd
            if cost_usd is not None
            else estimate_cost_usd(
                model_name, input_tokens, output_tokens, cached_tokens
            )
        )
        event = LLMTelemetryEvent(
            user_id=user_id,
            chat_session_id=chat_session_id,
            workflow_run_id=workflow_run_id,
            persona_id=persona_id,
            provider=provider[:64] if provider else "unknown",
            model_name=model_name[:160] if model_name else "unknown",
            input_tokens=max(0, int(input_tokens)),
            output_tokens=max(0, int(output_tokens)),
            cached_tokens=max(0, int(cached_tokens)),
            cost_usd=resolved_cost,
            ttft_ms=ttft_ms,
            latency_ms=latency_ms,
            status=status[:16],
            error_category=error_category[:32] if error_category else None,
            error_message=error_message[:2000] if error_message else None,
            citation_count=max(0, int(citation_count)),
        )
        db_session.add(event)
        db_session.commit()
    except Exception:
        db_session.rollback()
        logger.exception("Failed to record LLM telemetry event")


def _compute_delta_pct(current: float, previous: float) -> float | None:
    if previous <= 0:
        return None if current <= 0 else 100.0
    return round(((current - previous) / previous) * 100.0, 1)


def _percentile(sorted_vals: list[int], pct: float) -> int | None:
    if not sorted_vals:
        return None
    idx = min(
        len(sorted_vals) - 1,
        max(0, math.ceil((pct / 100.0) * len(sorted_vals)) - 1),
    )
    return sorted_vals[idx]


@dataclass
class InsightsFilter:
    start: datetime.datetime
    end: datetime.datetime
    group_id: int | None = None
    user_id: UUID | None = None
    model_name: str | None = None


def _allowed_user_ids_for_group(
    db_session: Session, group_id: int | None
) -> set[UUID] | None:
    if group_id is None:
        return None
    rows = db_session.scalars(
        select(User__UserGroup.user_id).where(
            User__UserGroup.user_group_id == group_id,
            User__UserGroup.user_id.is_not(None),
        )
    ).all()
    return {uid for uid in rows if uid is not None}


def _fetch_message_rows(
    db_session: Session,
    flt: InsightsFilter,
    group_user_ids: set[UUID] | None,
) -> list[Any]:
    stmt = (
        select(
            ChatMessage.id,
            ChatMessage.time_sent,
            ChatMessage.token_count,
            ChatMessage.model_display_name,
            ChatMessage.error,
            ChatMessage.citations,
            ChatSession.user_id,
            ChatSession.id.label("chat_session_id"),
            ChatSession.persona_id,
            ChatSession.project_id,
            ChatMessageFeedback.is_positive,
            ChatMessageFeedback.predefined_feedback,
            ChatMessageFeedback.feedback_text,
        )
        .join(ChatSession, ChatSession.id == ChatMessage.chat_session_id)
        .join(
            ChatMessageFeedback,
            ChatMessageFeedback.chat_message_id == ChatMessage.id,
            isouter=True,
        )
        .where(
            ChatMessage.message_type == MessageType.ASSISTANT,
            ChatMessage.time_sent >= flt.start,
            ChatMessage.time_sent <= flt.end,
        )
    )
    if flt.user_id is not None:
        stmt = stmt.where(ChatSession.user_id == flt.user_id)
    if flt.model_name:
        stmt = stmt.where(ChatMessage.model_display_name == flt.model_name)
    if group_user_ids is not None:
        if not group_user_ids:
            return []
        stmt = stmt.where(ChatSession.user_id.in_(group_user_ids))

    return list(db_session.execute(stmt).all())


def _fetch_telemetry_rows(
    db_session: Session,
    flt: InsightsFilter,
    group_user_ids: set[UUID] | None,
) -> list[LLMTelemetryEvent]:
    stmt = select(LLMTelemetryEvent).where(
        LLMTelemetryEvent.timestamp >= flt.start,
        LLMTelemetryEvent.timestamp <= flt.end,
    )
    if flt.user_id is not None:
        stmt = stmt.where(LLMTelemetryEvent.user_id == flt.user_id)
    if flt.model_name:
        stmt = stmt.where(LLMTelemetryEvent.model_name == flt.model_name)
    if group_user_ids is not None:
        if not group_user_ids:
            return []
        stmt = stmt.where(LLMTelemetryEvent.user_id.in_(group_user_ids))

    return list(db_session.scalars(stmt.order_by(desc(LLMTelemetryEvent.timestamp))).all())


def _build_period_summary(
    db_session: Session,
    flt: InsightsFilter,
    group_user_ids: set[UUID] | None,
) -> dict[str, Any]:
    msg_rows = _fetch_message_rows(db_session, flt, group_user_ids)
    tel_rows = _fetch_telemetry_rows(db_session, flt, group_user_ids)

    # Prefer exact metered telemetry per chat session/timestamp when recorded,
    # and supplement with ChatMessage historical rows for sessions without telemetry.
    tel_session_ids = {
        row.chat_session_id for row in tel_rows if row.chat_session_id is not None
    }

    total_requests = 0
    failed_requests = 0
    input_tokens = 0
    output_tokens = 0
    cached_tokens = 0
    total_cost = 0.0
    grounded_count = 0
    active_users: set[UUID] = set()
    latencies: list[int] = []
    ttfts: list[int] = []

    for ev in tel_rows:
        total_requests += 1
        if ev.status != "ok":
            failed_requests += 1
        input_tokens += ev.input_tokens
        output_tokens += ev.output_tokens
        cached_tokens += ev.cached_tokens
        total_cost += ev.cost_usd
        if ev.citation_count > 0:
            grounded_count += 1
        if ev.user_id:
            active_users.add(ev.user_id)
        if ev.latency_ms is not None and ev.latency_ms > 0:
            latencies.append(ev.latency_ms)
        if ev.ttft_ms is not None and ev.ttft_ms > 0:
            ttfts.append(ev.ttft_ms)

    likes = 0
    dislikes = 0
    sessions_seen: set[UUID] = set(tel_session_ids)
    project_sessions: set[UUID] = set()
    project_replies = 0

    for r in msg_rows:
        if r.is_positive is True:
            likes += 1
        elif r.is_positive is False:
            dislikes += 1
        if r.project_id is not None:
            project_sessions.add(r.chat_session_id)
            project_replies += 1
        sessions_seen.add(r.chat_session_id)
        if r.user_id:
            active_users.add(r.user_id)

        if r.chat_session_id not in tel_session_ids:
            total_requests += 1
            if r.error:
                failed_requests += 1
            out_tok = max(0, int(r.token_count or 0))
            est_in = out_tok * 3  # standard RAG prompt context estimate
            input_tokens += est_in
            output_tokens += out_tok
            total_cost += estimate_cost_usd(r.model_display_name, est_in, out_tok, 0)
            if r.citations and len(r.citations) > 0:
                grounded_count += 1

    latencies.sort()
    ttfts.sort()
    rated = likes + dislikes
    satisfaction_pct = round((likes / rated) * 100.0, 1) if rated > 0 else 100.0
    grounded_pct = (
        round((grounded_count / total_requests) * 100.0, 1) if total_requests > 0 else 0.0
    )
    success_pct = (
        round(((total_requests - failed_requests) / total_requests) * 100.0, 1)
        if total_requests > 0
        else 100.0
    )

    return {
        "total_tokens": input_tokens + output_tokens,
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "cached_tokens": cached_tokens,
        "total_cost_usd": round(total_cost, 4),
        "total_requests": total_requests,
        "failed_requests": failed_requests,
        "success_rate_pct": success_pct,
        "active_users": len(active_users),
        "sessions_count": len(sessions_seen),
        "satisfaction_pct": satisfaction_pct,
        "likes": likes,
        "dislikes": dislikes,
        "grounded_rate_pct": grounded_pct,
        "avg_latency_ms": round(sum(latencies) / len(latencies)) if latencies else None,
        "p95_latency_ms": _percentile(latencies, 95),
        "avg_ttft_ms": round(sum(ttfts) / len(ttfts)) if ttfts else None,
        "project_replies": project_replies,
        "project_sessions": len(project_sessions),
        "msg_rows": msg_rows,
        "tel_rows": tel_rows,
        "tel_session_ids": tel_session_ids,
    }


def _load_users_map(db_session: Session) -> dict[UUID, tuple[str, str]]:
    rows = db_session.execute(
        select(User.id, User.personal_name, User.email)
    ).all()
    return {
        uid: (pname or email.split("@")[0], email)
        for uid, pname, email in rows
    }


def fetch_insights_overview(db_session: Session, flt: InsightsFilter) -> dict[str, Any]:
    """Build complete Insights Overview & Summary KPIs payload."""
    group_user_ids = _allowed_user_ids_for_group(db_session, flt.group_id)
    period_delta = flt.end - flt.start
    prev_flt = InsightsFilter(
        start=flt.start - period_delta,
        end=flt.start,
        group_id=flt.group_id,
        user_id=flt.user_id,
        model_name=flt.model_name,
    )

    cur = _build_period_summary(db_session, flt, group_user_ids)
    prev = _build_period_summary(db_session, prev_flt, group_user_ids)

    total_seats = (
        db_session.scalar(select(func.count(User.id)).where(User.is_active.is_(True)))
        or 0
    )

    # User lookup for leaderboards & group mapping
    users = _load_users_map(db_session)
    group_names = {
        gid: gname
        for gid, gname in db_session.execute(
            select(UserGroup.id, UserGroup.name)
        ).all()
    }
    user_groups_map: dict[UUID, list[str]] = defaultdict(list)
    for uid, gid in db_session.execute(
        select(User__UserGroup.user_id, User__UserGroup.user_group_id)
    ).all():
        if uid and gid in group_names:
            user_groups_map[uid].append(group_names[gid])

    # Time series + breakdowns
    daily: dict[datetime.date, dict[str, Any]] = defaultdict(
        lambda: {
            "tokens": 0,
            "input_tokens": 0,
            "output_tokens": 0,
            "cost_usd": 0.0,
            "requests": 0,
            "errors": 0,
            "likes": 0,
            "dislikes": 0,
        }
    )
    by_model: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"requests": 0, "tokens": 0, "cost_usd": 0.0, "errors": 0, "latencies": []}
    )
    by_user: dict[UUID, dict[str, Any]] = defaultdict(
        lambda: {"requests": 0, "tokens": 0, "cost_usd": 0.0}
    )
    by_dept: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"requests": 0, "tokens": 0, "cost_usd": 0.0}
    )
    negative_reasons: dict[str, int] = defaultdict(int)
    recent_feedbacks: list[dict[str, Any]] = []

    tel_session_ids = cur["tel_session_ids"]
    for ev in cur["tel_rows"]:
        day = ev.timestamp.date()
        tot_tok = ev.input_tokens + ev.output_tokens
        daily[day]["tokens"] += tot_tok
        daily[day]["input_tokens"] += ev.input_tokens
        daily[day]["output_tokens"] += ev.output_tokens
        daily[day]["cost_usd"] += ev.cost_usd
        daily[day]["requests"] += 1
        if ev.status != "ok":
            daily[day]["errors"] += 1

        m_key = ev.model_name or "Default Model"
        by_model[m_key]["requests"] += 1
        by_model[m_key]["tokens"] += tot_tok
        by_model[m_key]["cost_usd"] += ev.cost_usd
        if ev.status != "ok":
            by_model[m_key]["errors"] += 1
        if ev.latency_ms is not None and ev.latency_ms > 0:
            by_model[m_key]["latencies"].append(ev.latency_ms)

        if ev.user_id:
            by_user[ev.user_id]["requests"] += 1
            by_user[ev.user_id]["tokens"] += tot_tok
            by_user[ev.user_id]["cost_usd"] += ev.cost_usd
            depts = user_groups_map.get(ev.user_id) or ["General Workspace"]
            for d in depts:
                by_dept[d]["requests"] += 1
                by_dept[d]["tokens"] += tot_tok
                by_dept[d]["cost_usd"] += ev.cost_usd

    for r in cur["msg_rows"]:
        day = r.time_sent.date()
        if r.is_positive is True:
            daily[day]["likes"] += 1
        elif r.is_positive is False:
            daily[day]["dislikes"] += 1
            reason = r.predefined_feedback or "Unspecified negative feedback"
            negative_reasons[reason] += 1
            if r.feedback_text and len(recent_feedbacks) < 6:
                recent_feedbacks.append(
                    {
                        "reason": reason,
                        "comment": r.feedback_text[:200],
                        "model": r.model_display_name or "Default",
                        "timestamp": r.time_sent.isoformat(),
                    }
                )

        if r.chat_session_id not in tel_session_ids:
            out_tok = max(0, int(r.token_count or 0))
            in_tok = out_tok * 3
            tot_tok = in_tok + out_tok
            c_usd = estimate_cost_usd(r.model_display_name, in_tok, out_tok, 0)
            daily[day]["tokens"] += tot_tok
            daily[day]["input_tokens"] += in_tok
            daily[day]["output_tokens"] += out_tok
            daily[day]["cost_usd"] += c_usd
            daily[day]["requests"] += 1
            if r.error:
                daily[day]["errors"] += 1

            m_key = r.model_display_name or "Default Model"
            by_model[m_key]["requests"] += 1
            by_model[m_key]["tokens"] += tot_tok
            by_model[m_key]["cost_usd"] += c_usd
            if r.error:
                by_model[m_key]["errors"] += 1

            if r.user_id:
                by_user[r.user_id]["requests"] += 1
                by_user[r.user_id]["tokens"] += tot_tok
                by_user[r.user_id]["cost_usd"] += c_usd
                depts = user_groups_map.get(r.user_id) or ["General Workspace"]
                for d in depts:
                    by_dept[d]["requests"] += 1
                    by_dept[d]["tokens"] += tot_tok
                    by_dept[d]["cost_usd"] += c_usd

    # Build continuous day axis
    series: list[dict[str, Any]] = []
    cursor = flt.start.date()
    end_date = flt.end.date()
    while cursor <= end_date:
        bucket = daily[cursor]
        series.append(
            {
                "date": cursor.isoformat(),
                "tokens": bucket["tokens"],
                "input_tokens": bucket["input_tokens"],
                "output_tokens": bucket["output_tokens"],
                "cost_usd": round(bucket["cost_usd"], 4),
                "requests": bucket["requests"],
                "errors": bucket["errors"],
                "likes": bucket["likes"],
                "dislikes": bucket["dislikes"],
            }
        )
        cursor += datetime.timedelta(days=1)

    # Agent workflows summary
    wf_runs = list(
        db_session.scalars(
            select(AgentWorkflowRun).where(
                AgentWorkflowRun.started_at >= flt.start,
                AgentWorkflowRun.started_at <= flt.end,
            )
        ).all()
    )
    active_workflows = (
        db_session.scalar(
            select(func.count(AgentWorkflow.id)).where(
                AgentWorkflow.schedule_enabled.is_(True)
            )
        )
        or 0
    )
    wf_succeeded = sum(1 for run in wf_runs if run.status == "completed")
    wf_failed = sum(1 for run in wf_runs if run.status == "failed")
    wf_pending_review = sum(
        1 for run in wf_runs if run.status == "awaiting_review"
    )

    # Active Projects summary
    active_projects = (
        db_session.scalar(select(func.count(UserProject.id))) or 0
    )

    # Recent Audit Activity (telemetry + workflow runs + chat messages)
    audit_events: list[dict[str, Any]] = []
    for ev in cur["tel_rows"][:8]:
        u_label = users.get(ev.user_id, ("System", ""))[0] if ev.user_id else "System"
        audit_events.append(
            {
                "type": "model_error" if ev.status != "ok" else "model_call",
                "actor": u_label,
                "subject": ev.model_name,
                "status": ev.status,
                "detail": ev.error_category or f"{ev.input_tokens + ev.output_tokens} tok",
                "timestamp": ev.timestamp.isoformat(),
            }
        )
    if len(audit_events) < 8:
        for run in wf_runs[: 8 - len(audit_events)]:
            audit_events.append(
                {
                    "type": "workflow_run",
                    "actor": "Scheduler" if run.trigger_source == "schedule" else "User",
                    "subject": f"Agent #{run.persona_id}",
                    "status": run.status,
                    "detail": run.trigger_source,
                    "timestamp": run.started_at.isoformat(),
                }
            )
    audit_events.sort(key=lambda x: x["timestamp"], reverse=True)

    # 365-day activity calendar & 7x24 heatmap
    heat_start = flt.end - datetime.timedelta(days=364)
    cal_rows = db_session.execute(
        select(
            func.date_trunc("day", ChatMessage.time_sent).label("day"),
            func.count(ChatMessage.id),
        )
        .where(
            ChatMessage.message_type == MessageType.ASSISTANT,
            ChatMessage.time_sent >= heat_start,
            ChatMessage.time_sent <= flt.end,
        )
        .group_by("day")
    ).all()
    activity_calendar = [
        {"date": d.date().isoformat(), "count": int(cnt)}
        for d, cnt in cal_rows
        if d is not None
    ]

    # 7 (Mon=0 .. Sun=6) x 24h matrix from active window messages
    work_matrix = [[0 for _ in range(24)] for _ in range(7)]
    for r in cur["msg_rows"]:
        dow = r.time_sent.weekday()
        hr = r.time_sent.hour
        work_matrix[dow][hr] += 1

    model_breakdown = sorted(
        [
            {
                "model": m,
                "requests": v["requests"],
                "tokens": v["tokens"],
                "cost_usd": round(v["cost_usd"], 4),
                "errors": v["errors"],
                "avg_latency_ms": (
                    round(sum(v["latencies"]) / len(v["latencies"]))
                    if v["latencies"]
                    else None
                ),
            }
            for m, v in by_model.items()
        ],
        key=lambda x: x["tokens"],
        reverse=True,
    )

    top_users = sorted(
        [
            {
                "user_id": str(uid),
                "name": users.get(uid, ("Unknown", ""))[0],
                "email": users.get(uid, ("", ""))[1],
                "requests": v["requests"],
                "tokens": v["tokens"],
                "cost_usd": round(v["cost_usd"], 4),
            }
            for uid, v in by_user.items()
        ],
        key=lambda x: x["tokens"],
        reverse=True,
    )[:15]

    departments = sorted(
        [
            {
                "department": dept,
                "requests": v["requests"],
                "tokens": v["tokens"],
                "cost_usd": round(v["cost_usd"], 4),
            }
            for dept, v in by_dept.items()
        ],
        key=lambda x: x["requests"],
        reverse=True,
    )

    return {
        "kpis": {
            "active_users": {
                "value": cur["active_users"],
                "previous": prev["active_users"],
                "delta_pct": _compute_delta_pct(cur["active_users"], prev["active_users"]),
                "total_seats": total_seats,
                "adoption_pct": (
                    round((cur["active_users"] / total_seats) * 100.0, 1)
                    if total_seats > 0
                    else 0.0
                ),
            },
            "total_requests": {
                "value": cur["total_requests"],
                "previous": prev["total_requests"],
                "delta_pct": _compute_delta_pct(cur["total_requests"], prev["total_requests"]),
                "sessions": cur["sessions_count"],
            },
            "total_tokens": {
                "value": cur["total_tokens"],
                "previous": prev["total_tokens"],
                "delta_pct": _compute_delta_pct(cur["total_tokens"], prev["total_tokens"]),
                "input_tokens": cur["input_tokens"],
                "output_tokens": cur["output_tokens"],
                "cached_tokens": cur["cached_tokens"],
            },
            "total_cost_usd": {
                "value": cur["total_cost_usd"],
                "previous": prev["total_cost_usd"],
                "delta_pct": _compute_delta_pct(cur["total_cost_usd"], prev["total_cost_usd"]),
            },
            "satisfaction": {
                "value": cur["satisfaction_pct"],
                "previous": prev["satisfaction_pct"],
                "delta_pct": _compute_delta_pct(
                    cur["satisfaction_pct"], prev["satisfaction_pct"]
                ),
                "likes": cur["likes"],
                "dislikes": cur["dislikes"],
                "grounded_rate_pct": cur["grounded_rate_pct"],
            },
            "reliability": {
                "value": cur["success_rate_pct"],
                "previous": prev["success_rate_pct"],
                "delta_pct": _compute_delta_pct(
                    cur["success_rate_pct"], prev["success_rate_pct"]
                ),
                "failed_requests": cur["failed_requests"],
                "avg_latency_ms": cur["avg_latency_ms"],
                "p95_latency_ms": cur["p95_latency_ms"],
            },
        },
        "time_series": series,
        "models": model_breakdown,
        "top_users": top_users,
        "departments": departments,
        "negative_reasons": [
            {"reason": k, "count": v}
            for k, v in sorted(
                negative_reasons.items(), key=lambda item: item[1], reverse=True
            )
        ],
        "recent_negative_feedback": recent_feedbacks,
        "project_activity": {
            "active_projects": active_projects,
            "project_sessions": cur["project_sessions"],
            "project_replies": cur["project_replies"],
            "grounded_rate_pct": cur["grounded_rate_pct"],
        },
        "agent_activity": {
            "scheduled_workflows": active_workflows,
            "total_runs": len(wf_runs),
            "succeeded_runs": wf_succeeded,
            "failed_runs": wf_failed,
            "pending_reviews": wf_pending_review,
        },
        "activity_calendar": activity_calendar,
        "work_hours_matrix": work_matrix,
        "recent_audit_activity": audit_events[:12],
        "filter_options": {
            "groups": [{"id": gid, "name": gname} for gid, gname in sorted(group_names.items(), key=lambda x: x[1])],
            "users": [
                {"id": str(uid), "name": info[0], "email": info[1]}
                for uid, info in sorted(users.items(), key=lambda x: x[1][0])
            ],
            "models": sorted(list(by_model.keys())),
        },
    }


def fetch_insights_analytics(db_session: Session, flt: InsightsFilter) -> dict[str, Any]:
    """Deep analytics drilldown: errors by model, connector health, workflows, people."""
    group_user_ids = _allowed_user_ids_for_group(db_session, flt.group_id)
    summary = _build_period_summary(db_session, flt, group_user_ids)

    users = _load_users_map(db_session)

    # Failed calls by (model, category)
    failures: dict[tuple[str, str], dict[str, Any]] = defaultdict(
        lambda: {"count": 0, "users": set(), "last_seen": None, "last_message": ""}
    )
    for ev in summary["tel_rows"]:
        if ev.status == "ok":
            continue
        cat = ev.error_category or classify_error_category(ev.error_message)
        key = (ev.model_name or "unknown", cat)
        bucket = failures[key]
        bucket["count"] += 1
        if ev.user_id:
            bucket["users"].add(ev.user_id)
        if bucket["last_seen"] is None or ev.timestamp > bucket["last_seen"]:
            bucket["last_seen"] = ev.timestamp
            bucket["last_message"] = ev.error_message or "Execution failed"

    for r in summary["msg_rows"]:
        if not r.error or r.chat_session_id in summary["tel_session_ids"]:
            continue
        cat = classify_error_category(r.error)
        key = (r.model_display_name or "Default Model", cat)
        bucket = failures[key]
        bucket["count"] += 1
        if r.user_id:
            bucket["users"].add(r.user_id)
        if bucket["last_seen"] is None or r.time_sent > bucket["last_seen"]:
            bucket["last_seen"] = r.time_sent
            bucket["last_message"] = r.error

    failed_calls_by_model = sorted(
        [
            {
                "model": m,
                "reason": cat,
                "count": v["count"],
                "users": len(v["users"]),
                "last_seen": v["last_seen"].isoformat() if v["last_seen"] else None,
                "last_message": v["last_message"][:180],
            }
            for (m, cat), v in failures.items()
        ],
        key=lambda x: x["count"],
        reverse=True,
    )

    # Connector health
    connector_rows = db_session.execute(
        select(
            ConnectorCredentialPair.id,
            ConnectorCredentialPair.name,
            ConnectorCredentialPair.status,
            ConnectorCredentialPair.in_repeated_error_state,
            ConnectorCredentialPair.total_docs_indexed,
            ConnectorCredentialPair.last_successful_index_time,
            Connector.source,
        ).join(Connector, Connector.id == ConnectorCredentialPair.connector_id)
    ).all()

    connectors = [
        {
            "id": row.id,
            "name": row.name,
            "source": str(row.source.value if hasattr(row.source, "value") else row.source),
            "status": str(row.status.value if hasattr(row.status, "value") else row.status),
            "in_error": bool(row.in_repeated_error_state),
            "docs_indexed": int(row.total_docs_indexed or 0),
            "last_synced": (
                row.last_successful_index_time.isoformat()
                if row.last_successful_index_time
                else None
            ),
        }
        for row in connector_rows
    ]

    # Top Agents / Personas
    persona_names = {
        pid: pname
        for pid, pname in db_session.execute(
            select(Persona.id, Persona.name)
        ).all()
    }
    agent_stats: dict[int, dict[str, Any]] = defaultdict(
        lambda: {"messages": 0, "tokens": 0, "cost_usd": 0.0, "users": set()}
    )
    for r in summary["msg_rows"]:
        if r.persona_id is None:
            continue
        tok = max(0, int(r.token_count or 0)) * 4
        agent_stats[r.persona_id]["messages"] += 1
        agent_stats[r.persona_id]["tokens"] += tok
        agent_stats[r.persona_id]["cost_usd"] += estimate_cost_usd(
            r.model_display_name, int(tok * 0.75), int(tok * 0.25), 0
        )
        if r.user_id:
            agent_stats[r.persona_id]["users"].add(r.user_id)

    top_agents = sorted(
        [
            {
                "persona_id": pid,
                "name": persona_names.get(pid, f"Agent #{pid}"),
                "messages": v["messages"],
                "tokens": v["tokens"],
                "cost_usd": round(v["cost_usd"], 4),
                "unique_users": len(v["users"]),
            }
            for pid, v in agent_stats.items()
        ],
        key=lambda x: x["messages"],
        reverse=True,
    )

    # People full table
    people_stats: dict[UUID, dict[str, Any]] = defaultdict(
        lambda: {
            "requests": 0,
            "tokens": 0,
            "cost_usd": 0.0,
            "likes": 0,
            "dislikes": 0,
            "last_active": None,
            "models": defaultdict(int),
        }
    )
    for r in summary["msg_rows"]:
        if not r.user_id:
            continue
        p = people_stats[r.user_id]
        p["requests"] += 1
        tok = max(0, int(r.token_count or 0)) * 4
        p["tokens"] += tok
        p["cost_usd"] += estimate_cost_usd(
            r.model_display_name, int(tok * 0.75), int(tok * 0.25), 0
        )
        p["models"][r.model_display_name or "Default"] += 1
        if r.is_positive is True:
            p["likes"] += 1
        elif r.is_positive is False:
            p["dislikes"] += 1
        if p["last_active"] is None or r.time_sent > p["last_active"]:
            p["last_active"] = r.time_sent

    people = sorted(
        [
            {
                "user_id": str(uid),
                "name": users.get(uid, ("Unknown", ""))[0],
                "email": users.get(uid, ("", ""))[1],
                "requests": v["requests"],
                "tokens": v["tokens"],
                "cost_usd": round(v["cost_usd"], 4),
                "favorite_model": (
                    max(v["models"].items(), key=lambda kv: kv[1])[0]
                    if v["models"]
                    else "—"
                ),
                "satisfaction_pct": (
                    round((v["likes"] / (v["likes"] + v["dislikes"])) * 100.0, 1)
                    if (v["likes"] + v["dislikes"]) > 0
                    else None
                ),
                "last_active": (
                    v["last_active"].isoformat() if v["last_active"] else None
                ),
            }
            for uid, v in people_stats.items()
        ],
        key=lambda x: x["tokens"],
        reverse=True,
    )

    langfuse_configured = bool(
        os.environ.get("LANGFUSE_PUBLIC_KEY") and os.environ.get("LANGFUSE_SECRET_KEY")
    )

    return {
        "summary": {
            "total_calls": summary["total_requests"],
            "failed_calls": summary["failed_requests"],
            "failure_rate_pct": round(100.0 - summary["success_rate_pct"], 1),
            "total_cost_usd": summary["total_cost_usd"],
            "affected_users": len(
                {u for f in failed_calls_by_model for u in [f["users"]] if u > 0}
            ),
            "avg_tokens_per_request": (
                round(summary["total_tokens"] / summary["total_requests"])
                if summary["total_requests"] > 0
                else 0
            ),
            "avg_latency_ms": summary["avg_latency_ms"],
            "p95_latency_ms": summary["p95_latency_ms"],
            "avg_ttft_ms": summary["avg_ttft_ms"],
            "grounded_rate_pct": summary["grounded_rate_pct"],
        },
        "failed_calls_by_model": failed_calls_by_model,
        "connectors": connectors,
        "top_agents": top_agents,
        "people": people,
        "observability": {
            "langfuse_configured": langfuse_configured,
            "langfuse_host": os.environ.get("LANGFUSE_HOST", "Not configured"),
            "braintrust_configured": bool(os.environ.get("BRAINTRUST_API_KEY")),
        },
    }


def fetch_spending_summary(db_session: Session) -> dict[str, Any]:
    """Compute MTD spend, monthly projections, budget cap utilization, and token rate limits."""
    now = datetime.datetime.now(tz=datetime.timezone.utc)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    days_elapsed = max(1.0, (now - month_start).total_seconds() / 86400.0)
    days_in_month = 30.0

    mtd_summary = _build_period_summary(
        db_session,
        InsightsFilter(start=month_start, end=now),
        None,
    )
    mtd_cost = mtd_summary["total_cost_usd"]
    projected_cost = round((mtd_cost / days_elapsed) * days_in_month, 2)

    caps = list(db_session.scalars(select(InsightsBudgetCap)).all())
    rate_limits = list(db_session.scalars(select(TokenRateLimit)).all())

    global_caps = [c for c in caps if c.scope_type == "global" and c.enabled]
    monthly_cap_usd = sum(c.monthly_limit_usd for c in global_caps) if global_caps else None

    cap_rows = []
    for c in caps:
        # Match actual MTD spend for scope
        if c.scope_type == "global":
            spent = mtd_cost
            tokens_used = mtd_summary["total_tokens"]
        elif c.scope_type == "model":
            sub = _build_period_summary(
                db_session,
                InsightsFilter(start=month_start, end=now, model_name=c.scope_key),
                None,
            )
            spent = sub["total_cost_usd"]
            tokens_used = sub["total_tokens"]
        else:
            spent = 0.0
            tokens_used = 0
        pct = round((spent / c.monthly_limit_usd) * 100.0, 1) if c.monthly_limit_usd > 0 else 0.0
        cap_rows.append(
            {
                "id": str(c.id),
                "scope_type": c.scope_type,
                "scope_key": c.scope_key,
                "scope_label": c.scope_label,
                "monthly_limit_usd": c.monthly_limit_usd,
                "monthly_token_limit": c.monthly_token_limit,
                "soft_threshold_pct": c.soft_threshold_pct,
                "hard_stop": c.hard_stop,
                "enabled": c.enabled,
                "mtd_spend_usd": round(spent, 4),
                "mtd_tokens": tokens_used,
                "utilization_pct": pct,
            }
        )

    return {
        "mtd_spend_usd": mtd_cost,
        "mtd_tokens": mtd_summary["total_tokens"],
        "monthly_cap_usd": monthly_cap_usd,
        "projected_month_end_usd": projected_cost,
        "budget_caps": cap_rows,
        "token_rate_limits": [
            {
                "id": rl.id,
                "scope": str(rl.scope.value if hasattr(rl.scope, "value") else rl.scope),
                "token_budget": rl.token_budget,
                "period_hours": rl.period_hours,
                "enabled": rl.enabled,
            }
            for rl in rate_limits
        ],
    }


def evaluate_alerts(db_session: Session) -> dict[str, Any]:
    """List alert rules and evaluate current system conditions against live metrics."""
    now = datetime.datetime.now(tz=datetime.timezone.utc)
    rules = list(db_session.scalars(select(InsightsAlertRule)).all())
    spending = fetch_spending_summary(db_session)

    day_start = now - datetime.timedelta(hours=24)
    day_summary = _build_period_summary(
        db_session, InsightsFilter(start=day_start, end=now), None
    )
    errored_connectors = (
        db_session.scalar(
            select(func.count(ConnectorCredentialPair.id)).where(
                ConnectorCredentialPair.in_repeated_error_state.is_(True)
            )
        )
        or 0
    )

    err_rate_pct = round(100.0 - day_summary["success_rate_pct"], 1)
    p95_ms = day_summary["p95_latency_ms"] or 0
    max_budget_pct = max(
        [c["utilization_pct"] for c in spending["budget_caps"]] or [0.0]
    )

    triggered_events: list[dict[str, Any]] = []
    for r in rules:
        if not r.enabled:
            continue
        observed = 0.0
        if r.metric == "budget_pct":
            observed = max_budget_pct
        elif r.metric == "error_rate_pct":
            observed = err_rate_pct
        elif r.metric == "p95_latency_ms":
            observed = float(p95_ms)
        elif r.metric == "connector_error":
            observed = float(errored_connectors)

        fired = observed >= r.threshold if r.operator == "gte" else observed > r.threshold
        if fired:
            triggered_events.append(
                {
                    "rule_id": str(r.id),
                    "rule_name": r.name,
                    "metric": r.metric,
                    "observed": observed,
                    "threshold": r.threshold,
                    "channel": r.channel,
                    "severity": "critical" if observed >= r.threshold * 1.15 else "warning",
                }
            )

    return {
        "live_signals": {
            "error_rate_24h_pct": err_rate_pct,
            "p95_latency_24h_ms": p95_ms,
            "max_budget_utilization_pct": max_budget_pct,
            "errored_connectors": int(errored_connectors),
        },
        "triggered_alerts": triggered_events,
        "rules": [
            {
                "id": str(r.id),
                "name": r.name,
                "metric": r.metric,
                "operator": r.operator,
                "threshold": r.threshold,
                "window_minutes": r.window_minutes,
                "channel": r.channel,
                "target": r.target,
                "enabled": r.enabled,
                "last_triggered_at": (
                    r.last_triggered_at.isoformat() if r.last_triggered_at else None
                ),
            }
            for r in rules
        ],
    }
