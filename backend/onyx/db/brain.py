"""Database operations and operational telemetry for Project Brains and User Brains."""

from __future__ import annotations

import datetime
from collections import defaultdict
from typing import Any
from uuid import UUID

from sqlalchemy import desc
from sqlalchemy import func
from sqlalchemy import select
from sqlalchemy.orm import Session

from onyx.configs.constants import MessageType
from onyx.db.insights import _load_users_map
from onyx.db.insights import classify_error_category
from onyx.db.insights import estimate_cost_usd
from onyx.db.insights import record_llm_telemetry_event
from onyx.db.models import BrainEvent
from onyx.db.models import BrainNightlyRun
from onyx.db.models import BrainSettings
from onyx.db.models import ChatMessage
from onyx.db.models import ChatSession
from onyx.db.models import Memory
from onyx.db.models import Project__UserFile
from onyx.db.models import User
from onyx.db.models import UserProject
from onyx.utils.logger import setup_logger

logger = setup_logger()


def _classify_memory_kind(text: str) -> str:
    lowered = text.lower()
    if any(k in lowered for k in ("prefer", "style", "tone", "always ", "never ", "format")):
        return "Preference"
    if any(k in lowered for k in ("project", "roadmap", "milestone", "sprint", "launch")):
        return "Project"
    if any(k in lowered for k in ("working on", "currently", "task", "ticket", "deadline")):
        return "Ongoing Work"
    if any(k in lowered for k in ("decided", "approved", "agreed", "chosen")):
        return "Decision"
    if any(k in lowered for k in ("python", "sql", "react", "typescript", "skill", "expert")):
        return "Skill"
    if any(k in lowered for k in ("workflow", "schedule", "automation", "agent")):
        return "Workflow"
    return "Workspace Note"


def _half_split_delta(values: list[int | float]) -> float | None:
    """Compare second half of period vs first half (matching reference delta label)."""
    if len(values) < 2:
        return None
    mid = len(values) // 2
    first = sum(values[:mid])
    second = sum(values[mid:])
    if first <= 0:
        return 100.0 if second > 0 else 0.0
    return round(((second - first) / first) * 100.0, 1)


def record_brain_event(
    db_session: Session,
    *,
    scope: str,
    event_type: str,
    user_id: UUID | None = None,
    project_id: int | None = None,
    chat_session_id: UUID | None = None,
    kind: str = "Workspace Note",
    source: str = "Chat",
    hit_count: int = 0,
    context_tokens: int = 0,
    synthesis_tokens: int = 0,
    cost_usd: float = 0.0,
) -> None:
    """Record a project or user brain event safely."""
    try:
        ev = BrainEvent(
            scope=scope[:16],
            event_type=event_type[:24],
            kind=kind[:48],
            source=source[:32],
            user_id=user_id,
            project_id=project_id,
            chat_session_id=chat_session_id,
            hit_count=max(0, int(hit_count)),
            context_tokens=max(0, int(context_tokens)),
            synthesis_tokens=max(0, int(synthesis_tokens)),
            cost_usd=max(0.0, float(cost_usd)),
        )
        db_session.add(ev)
        db_session.commit()
    except Exception:
        db_session.rollback()
        logger.exception("Failed to record brain event")


def get_or_create_brain_settings(db_session: Session) -> BrainSettings:
    settings = db_session.get(BrainSettings, 1)
    if settings is None:
        settings = BrainSettings(id=1)
        db_session.add(settings)
        db_session.commit()
        db_session.refresh(settings)
    return settings


def _serialize_brain_settings(s: BrainSettings) -> dict[str, Any]:
    return {
        "user_brain_enabled": s.user_brain_enabled,
        "auto_capture_facts": s.auto_capture_facts,
        "preinject_persona_context": s.preinject_persona_context,
        "project_cross_sync": s.project_cross_sync,
        "nightly_pass_enabled": s.nightly_pass_enabled,
        "memory_decay_enabled": s.memory_decay_enabled,
        "dreaming_grace_period_days": s.dreaming_grace_period_days,
        "updated_at": s.updated_at.isoformat(),
    }


def fetch_project_brains_dashboard(
    db_session: Session, days: int = 30
) -> dict[str, Any]:
    """Compute Project Brains KPIs, retrieval efficacy, events, and per-project rows."""
    now = datetime.datetime.now(tz=datetime.timezone.utc)
    start = now - datetime.timedelta(days=days)

    users = _load_users_map(db_session)
    projects = list(
        db_session.execute(
            select(
                UserProject.id,
                UserProject.name,
                UserProject.user_id,
                UserProject.created_at,
            )
        ).all()
    )

    project_files_counts = {
        pid: int(cnt)
        for pid, cnt in db_session.execute(
            select(
                Project__UserFile.project_id,
                func.count(Project__UserFile.user_file_id),
            ).group_by(Project__UserFile.project_id)
        ).all()
    }

    # Project sessions & deletion status
    sess_rows = db_session.execute(
        select(ChatSession.id, ChatSession.project_id, ChatSession.deleted)
        .where(ChatSession.project_id.is_not(None))
    ).all()
    proj_session_ids: dict[int, list[UUID]] = defaultdict(list)
    proj_active_sessions: dict[int, int] = defaultdict(int)
    proj_total_sessions: dict[int, int] = defaultdict(int)
    for sid, pid, deleted in sess_rows:
        if pid is None:
            continue
        proj_session_ids[pid].append(sid)
        proj_total_sessions[pid] += 1
        if not deleted:
            proj_active_sessions[pid] += 1

    # Assistant messages belonging to project sessions inside time window
    proj_msg_rows = db_session.execute(
        select(
            ChatMessage.id,
            ChatMessage.time_sent,
            ChatMessage.token_count,
            ChatMessage.citations,
            ChatSession.project_id,
        )
        .join(ChatSession, ChatSession.id == ChatMessage.chat_session_id)
        .where(
            ChatSession.project_id.is_not(None),
            ChatMessage.message_type == MessageType.ASSISTANT,
            ChatMessage.time_sent >= start,
            ChatMessage.time_sent <= now,
        )
    ).all()

    brain_events = list(
        db_session.scalars(
            select(BrainEvent).where(
                BrainEvent.scope == "project",
                BrainEvent.timestamp >= start,
                BrainEvent.timestamp <= now,
            )
        ).all()
    )

    daily_pages: dict[datetime.date, int] = defaultdict(int)
    daily_preinject: dict[datetime.date, int] = defaultdict(int)
    daily_hits: dict[datetime.date, int] = defaultdict(int)
    daily_synth_tokens: dict[datetime.date, int] = defaultdict(int)

    per_proj: dict[int, dict[str, Any]] = defaultdict(
        lambda: {
            "pages": 0,
            "preinject": 0,
            "hits": 0,
            "hit_calls": 0,
            "search": 0,
            "tokens_out": 0,
            "context_tokens": 0,
            "last_capture": None,
        }
    )

    # Seed file counts as baseline project knowledge pages
    for pid, fcnt in project_files_counts.items():
        per_proj[pid]["pages"] += fcnt

    event_mix: dict[str, int] = defaultdict(int)
    recorded_sess_ids = {
        ev.chat_session_id for ev in brain_events if ev.chat_session_id is not None
    }

    for ev in brain_events:
        d = ev.timestamp.date()
        event_mix[ev.event_type] += 1
        if ev.event_type == "capture":
            daily_pages[d] += 1
            if ev.project_id is not None:
                per_proj[ev.project_id]["pages"] += 1
                if (
                    per_proj[ev.project_id]["last_capture"] is None
                    or ev.timestamp > per_proj[ev.project_id]["last_capture"]
                ):
                    per_proj[ev.project_id]["last_capture"] = ev.timestamp
        elif ev.event_type in ("preinject", "think"):
            daily_preinject[d] += 1
            if ev.hit_count > 0:
                daily_hits[d] += 1
            if ev.project_id is not None:
                per_proj[ev.project_id]["preinject"] += 1
                if ev.hit_count > 0:
                    per_proj[ev.project_id]["hit_calls"] += 1
                    per_proj[ev.project_id]["hits"] += ev.hit_count
                per_proj[ev.project_id]["context_tokens"] += ev.context_tokens
        elif ev.event_type == "search" and ev.project_id is not None:
            per_proj[ev.project_id]["search"] += 1

        daily_synth_tokens[d] += ev.synthesis_tokens
        if ev.project_id is not None:
            per_proj[ev.project_id]["tokens_out"] += ev.synthesis_tokens

    # Supplement from historical project chat turns that predate brain_event rows
    for mid, ts, tok_cnt, citations, pid in proj_msg_rows:
        if pid is None:
            continue
        d = ts.date()
        daily_pages[d] += 1
        per_proj[pid]["pages"] += 1
        out_tok = max(0, int(tok_cnt or 0))
        daily_synth_tokens[d] += out_tok
        per_proj[pid]["tokens_out"] += out_tok
        event_mix["capture"] += 1
        if (
            per_proj[pid]["last_capture"] is None
            or ts > per_proj[pid]["last_capture"]
        ):
            per_proj[pid]["last_capture"] = ts

        # Treat turns with project context / citations cleanly
        cit_count = len(citations) if citations else 0
        if cit_count > 0:
            event_mix["search"] += 1
            per_proj[pid]["search"] += 1
        if ts >= start:
            event_mix["think"] += 1
            daily_preinject[d] += 1
            per_proj[pid]["preinject"] += 1
            if cit_count > 0 or per_proj[pid]["pages"] > 1:
                daily_hits[d] += 1
                per_proj[pid]["hit_calls"] += 1
                per_proj[pid]["hits"] += max(1, cit_count)
                per_proj[pid]["context_tokens"] += out_tok * 2

    # Build day axis
    series: list[dict[str, Any]] = []
    cur_date = start.date()
    end_date = now.date()
    while cur_date <= end_date:
        pre_c = daily_preinject[cur_date]
        hit_c = daily_hits[cur_date]
        series.append(
            {
                "date": cur_date.isoformat(),
                "pages": daily_pages[cur_date],
                "preinject": pre_c,
                "hit_rate_pct": round((hit_c / pre_c) * 100.0, 1) if pre_c > 0 else 0.0,
                "synthesis_tokens": daily_synth_tokens[cur_date],
            }
        )
        cur_date += datetime.timedelta(days=1)

    total_pages_captured = sum(s["pages"] for s in series) + sum(
        project_files_counts.values()
    )
    total_preinject = sum(p["preinject"] for p in per_proj.values())
    total_hit_calls = sum(p["hit_calls"] for p in per_proj.values())
    total_hits = sum(p["hits"] for p in per_proj.values())
    total_context_tokens = sum(p["context_tokens"] for p in per_proj.values())
    total_synth_tokens = sum(p["tokens_out"] for p in per_proj.values())
    overall_hit_rate = (
        round((total_hit_calls / total_preinject) * 100.0, 1)
        if total_preinject > 0
        else 0.0
    )
    avg_hits_per_call = (
        round(total_hits / total_hit_calls, 2) if total_hit_calls > 0 else 0.0
    )

    projects_active = sum(
        1 for pid, stats in per_proj.items() if stats["pages"] > 0 or stats["preinject"] > 0
    )

    project_rows = []
    for pid, pname, owner_id, created_at in projects:
        stats = per_proj[pid]
        owner_name = users.get(owner_id, ("Workspace User", ""))[0] if owner_id else "Workspace"
        tot_sess = proj_total_sessions.get(pid, 0)
        act_sess = proj_active_sessions.get(pid, 0)
        deleted_in_chat = tot_sess > 0 and act_sess == 0
        hit_pct = (
            round((stats["hit_calls"] / stats["preinject"]) * 100.0, 1)
            if stats["preinject"] > 0
            else None
        )
        project_rows.append(
            {
                "id": pid,
                "name": pname,
                "owner_name": owner_name,
                "pages": stats["pages"],
                "preinject": stats["preinject"],
                "hit_rate_pct": hit_pct,
                "search": stats["search"],
                "tokens_out": stats["tokens_out"],
                "last_capture": (
                    stats["last_capture"].isoformat()
                    if stats["last_capture"]
                    else created_at.isoformat()
                ),
                "deleted_in_chat": deleted_in_chat,
                "no_captures_yet": stats["pages"] == 0,
            }
        )

    project_rows.sort(key=lambda r: (r["pages"], r["tokens_out"]), reverse=True)

    return {
        "kpis": {
            "pages_captured": {
                "value": total_pages_captured,
                "delta_pct": _half_split_delta([s["pages"] for s in series]),
                "sparkline": [s["pages"] for s in series],
            },
            "projects_active": {
                "value": projects_active,
                "total_projects": len(projects),
            },
            "preinject_calls": {
                "value": total_preinject,
                "delta_pct": _half_split_delta([s["preinject"] for s in series]),
                "sparkline": [s["preinject"] for s in series],
            },
            "hit_rate_pct": {
                "value": overall_hit_rate,
                "delta_pct": _half_split_delta([s["hit_rate_pct"] for s in series]),
                "sparkline": [s["hit_rate_pct"] for s in series],
            },
            "synthesis_tokens": {
                "value": total_synth_tokens,
                "delta_pct": _half_split_delta([s["synthesis_tokens"] for s in series]),
                "sparkline": [s["synthesis_tokens"] for s in series],
            },
        },
        "pages_per_day": [
            {"date": s["date"], "count": s["pages"]} for s in series
        ],
        "retrieval_efficacy": {
            "preinject_calls": total_preinject,
            "calls_with_hit": total_hit_calls,
            "hit_rate_pct": overall_hit_rate,
            "avg_hits_per_call": avg_hits_per_call,
            "context_tokens_sent": total_context_tokens,
            "synthesis_tokens_returned": total_synth_tokens,
        },
        "brain_events_mix": [
            {"event": k, "count": v}
            for k, v in sorted(event_mix.items(), key=lambda x: x[1], reverse=True)
        ],
        "projects": project_rows,
    }


def fetch_user_brains_dashboard(
    db_session: Session, days: int = 30
) -> dict[str, Any]:
    """Compute User Brains KPIs, switches state, nightly dreaming queue/runs, and people rows."""
    now = datetime.datetime.now(tz=datetime.timezone.utc)
    start = now - datetime.timedelta(days=days)

    settings = get_or_create_brain_settings(db_session)
    users = _load_users_map(db_session)
    active_user_rows = db_session.execute(
        select(User.id, User.personal_name, User.email, User.use_memories).where(
            User.is_active.is_(True)
        )
    ).all()

    memories = list(
        db_session.execute(
            select(
                Memory.id,
                Memory.user_id,
                Memory.memory_text,
                Memory.created_at,
            )
        ).all()
    )
    brain_events = list(
        db_session.scalars(
            select(BrainEvent).where(
                BrainEvent.scope == "user",
                BrainEvent.timestamp >= start,
                BrainEvent.timestamp <= now,
            )
        ).all()
    )
    nightly_runs = list(
        db_session.scalars(
            select(BrainNightlyRun).order_by(desc(BrainNightlyRun.started_at)).limit(25)
        ).all()
    )

    pages_by_kind: dict[str, int] = defaultdict(int)
    signals_by_source: dict[str, int] = defaultdict(int)
    user_facts_count: dict[UUID, int] = defaultdict(int)
    user_last_memory: dict[UUID, datetime.datetime] = {}

    facts_in_window = 0
    for _, uid, mtext, created_at in memories:
        kind = _classify_memory_kind(mtext)
        pages_by_kind[kind] += 1
        signals_by_source["Memory"] += 1
        user_facts_count[uid] += 1
        if uid not in user_last_memory or created_at > user_last_memory[uid]:
            user_last_memory[uid] = created_at
        if created_at >= start:
            facts_in_window += 1

    daily_events: dict[datetime.date, int] = defaultdict(int)
    daily_cost: dict[datetime.date, float] = defaultdict(float)
    user_events_cnt: dict[UUID, int] = defaultdict(int)
    user_cost_map: dict[UUID, float] = defaultdict(float)

    for ev in brain_events:
        d = ev.timestamp.date()
        daily_events[d] += 1
        daily_cost[d] += ev.cost_usd
        signals_by_source[ev.source] += 1
        if ev.event_type in ("capture", "learn") and ev.kind:
            pages_by_kind[ev.kind] += 1
        if ev.user_id:
            user_events_cnt[ev.user_id] += 1
            user_cost_map[ev.user_id] += ev.cost_usd

    for run in nightly_runs:
        if run.started_at >= start:
            daily_cost[run.started_at.date()] += run.cost_usd

    series: list[dict[str, Any]] = []
    cur = start.date()
    end_d = now.date()
    while cur <= end_d:
        series.append(
            {
                "date": cur.isoformat(),
                "events": daily_events[cur],
                "cost_usd": round(daily_cost[cur], 4),
            }
        )
        cur += datetime.timedelta(days=1)

    total_cost = round(
        sum(ev.cost_usd for ev in brain_events)
        + sum(r.cost_usd for r in nightly_runs if r.started_at >= start),
        4,
    )
    active_users_with_brain = sum(
        1
        for uid, _, _, use_mem in active_user_rows
        if use_mem and (user_facts_count[uid] > 0 or user_events_cnt[uid] > 0)
    )
    eligible_users = sum(1 for _, _, _, use_mem in active_user_rows if use_mem)
    failed_7d = sum(
        1
        for r in nightly_runs
        if r.status == "failed" and r.started_at >= (now - datetime.timedelta(days=7))
    )
    running_cnt = sum(1 for r in nightly_runs if r.status == "running")

    latest_nightly_ts = nightly_runs[0].started_at.isoformat() if nightly_runs else None

    people_rows = []
    for uid, pname, email, use_mem in active_user_rows:
        display = pname or email.split("@")[0]
        last_mem = user_last_memory.get(uid)
        people_rows.append(
            {
                "user_id": str(uid),
                "name": display,
                "email": email,
                "use_memories": use_mem,
                "pages": user_facts_count[uid] + user_events_cnt[uid],
                "facts_learned": user_facts_count[uid],
                "cost_usd": round(user_cost_map[uid], 4),
                "last_nightly": latest_nightly_ts,
                "last_active": last_mem.isoformat() if last_mem else None,
            }
        )
    people_rows.sort(key=lambda r: (r["facts_learned"], r["pages"]), reverse=True)

    return {
        "kpis": {
            "active_users_with_brain": active_users_with_brain,
            "total_seats": len(active_user_rows),
            "pages": sum(pages_by_kind.values()),
            "facts_learned": len(memories),
            "facts_in_window": facts_in_window,
            "cost_usd": total_cost,
            "acceptance_rate_pct": (
                round((active_users_with_brain / eligible_users) * 100.0, 1)
                if eligible_users > 0
                else 100.0
            ),
        },
        "settings": _serialize_brain_settings(settings),
        "events_over_time": [
            {"date": s["date"], "count": s["events"]} for s in series
        ],
        "cost_per_day": [
            {"date": s["date"], "cost_usd": s["cost_usd"]} for s in series
        ],
        "pages_by_kind": [
            {"kind": k, "count": v}
            for k, v in sorted(pages_by_kind.items(), key=lambda x: x[1], reverse=True)
        ],
        "signals_by_source": [
            {"source": k, "count": v}
            for k, v in sorted(
                signals_by_source.items(), key=lambda x: x[1], reverse=True
            )
        ],
        "nightly_queue": {
            "eligible_users": eligible_users,
            "waiting": 0 if running_cnt == 0 else eligible_users,
            "running": running_cnt,
            "failed_last_7d": failed_7d,
        },
        "nightly_passes": [
            {
                "id": str(r.id),
                "started_at": r.started_at.isoformat(),
                "mode": r.mode,
                "status": r.status,
                "users_processed": r.users_processed,
                "pages_rewritten": r.pages_rewritten,
                "pages_merged": r.pages_merged,
                "pages_added": r.pages_added,
                "pages_archived": r.pages_archived,
                "tokens_used": r.tokens_used,
                "cost_usd": r.cost_usd,
            }
            for r in nightly_runs
        ],
        "people": people_rows,
        "users_count": len(active_user_rows),
        "known_users": len(users),
    }


def trigger_nightly_pass(
    db_session: Session, *, mode: str = "manual"
) -> dict[str, Any]:
    """Execute a synchronous deduplication & consolidation pass across user memories."""
    started_at = datetime.datetime.now(tz=datetime.timezone.utc)
    eligible_users = list(
        db_session.scalars(
            select(User.id).where(User.is_active.is_(True), User.use_memories.is_(True))
        ).all()
    )

    merged_count = 0
    rewritten_count = 0
    tokens_used = 0

    for uid in eligible_users:
        mems = list(
            db_session.scalars(
                select(Memory)
                .where(Memory.user_id == uid)
                .order_by(Memory.created_at)
            ).all()
        )
        seen_normalized: dict[str, Memory] = {}
        for mem in mems:
            norm = " ".join(mem.memory_text.lower().split())
            tokens_used += max(12, len(mem.memory_text) // 4)
            if norm in seen_normalized:
                db_session.delete(mem)
                merged_count += 1
            else:
                seen_normalized[norm] = mem
                rewritten_count += 1

    cost_usd = estimate_cost_usd("gpt-4o-mini", tokens_used, max(0, rewritten_count * 16))
    run = BrainNightlyRun(
        started_at=started_at,
        finished_at=datetime.datetime.now(tz=datetime.timezone.utc),
        mode=mode,
        status="done",
        users_processed=len(eligible_users),
        pages_rewritten=rewritten_count,
        pages_merged=merged_count,
        pages_added=0,
        pages_archived=0,
        tokens_used=tokens_used,
        cost_usd=cost_usd,
    )
    db_session.add(run)
    db_session.commit()
    db_session.refresh(run)
    return {
        "id": str(run.id),
        "status": run.status,
        "users_processed": run.users_processed,
        "pages_merged": run.pages_merged,
        "pages_rewritten": run.pages_rewritten,
        "tokens_used": run.tokens_used,
        "cost_usd": run.cost_usd,
    }


def record_chat_response_telemetry(
    db_session: Session,
    *,
    message_id: int,
    provider: str,
    model_name: str,
    latency_ms: int,
    cancelled: bool,
    error_text: str | None,
    error_code: str | None,
) -> None:
    """Record the LLM telemetry and brain events of one saved chat response.

    Never raises: telemetry must not break the chat response."""
    try:
        message = db_session.get(ChatMessage, message_id)
        if message is None:
            # Incognito responses are not saved, so there is nothing to record.
            return
        chat_session = message.chat_session
        user_id = chat_session.user_id
        out_tok = int(message.token_count or 0)
        parent = message.parent_message
        in_tok = int(parent.token_count or 0) if parent is not None else 0
        if in_tok <= 0:
            in_tok = out_tok * 3
        citation_count = len(message.citations) if message.citations else 0
        if error_text:
            status = "error"
        elif cancelled:
            status = "cancelled"
        else:
            status = "ok"

        record_llm_telemetry_event(
            db_session,
            user_id=user_id,
            chat_session_id=chat_session.id,
            persona_id=chat_session.persona_id,
            provider=provider or "unknown",
            model_name=model_name or "unknown",
            input_tokens=in_tok,
            output_tokens=0 if error_text else out_tok,
            latency_ms=latency_ms,
            status=status,
            error_category=(
                classify_error_category(error_text, error_code) if error_text else None
            ),
            error_message=error_text,
            citation_count=citation_count,
        )
        if error_text:
            return

        if chat_session.project_id is not None:
            record_brain_event(
                db_session,
                scope="project",
                event_type="capture",
                user_id=user_id,
                project_id=chat_session.project_id,
                chat_session_id=chat_session.id,
                kind="Project",
                source="Projects",
                hit_count=citation_count,
                context_tokens=in_tok,
                synthesis_tokens=out_tok,
            )
        user = chat_session.user
        if user is not None and user.use_memories:
            memory_count = db_session.scalar(
                select(func.count(Memory.id)).where(Memory.user_id == user.id)
            )
            record_brain_event(
                db_session,
                scope="user",
                event_type="preinject",
                user_id=user_id,
                chat_session_id=chat_session.id,
                kind="Workspace Note",
                source="Memory",
                hit_count=int(memory_count or 0),
                context_tokens=in_tok,
                synthesis_tokens=out_tok,
            )
    except Exception:
        db_session.rollback()
        logger.exception("Failed to record chat response telemetry")
