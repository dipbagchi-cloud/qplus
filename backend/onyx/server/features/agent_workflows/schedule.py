"""Timezone-aware cron compilation and schedule formatting for Agent Workflows."""

from __future__ import annotations

from datetime import datetime
from datetime import timezone
from typing import Literal
from zoneinfo import ZoneInfo
from zoneinfo import ZoneInfoNotFoundError

from cron_descriptor import ExpressionDescriptor
from croniter import croniter

ScheduleFrequency = Literal[
    "daily",
    "weekdays",
    "weekly",
    "monthly",
    "hourly",
    "interval",
    "custom",
]

_WEEKDAY_NAMES = {
    0: "Sun",
    1: "Mon",
    2: "Tue",
    3: "Wed",
    4: "Thu",
    5: "Fri",
    6: "Sat",
}


def resolve_zoneinfo(tz_name: str | None) -> ZoneInfo:
    """Resolve an IANA timezone string, falling back cleanly to UTC."""
    candidate = (tz_name or "UTC").strip()
    if not candidate:
        return ZoneInfo("UTC")
    try:
        return ZoneInfo(candidate)
    except ZoneInfoNotFoundError:
        return ZoneInfo("UTC")


def compile_workflow_cron(
    *,
    frequency: ScheduleFrequency,
    hour: int = 8,
    minute: int = 0,
    weekdays: list[int] | None = None,
    day_of_month: int | None = None,
    interval_minutes: int | None = None,
    custom_cron: str | None = None,
) -> str:
    """Compile structured UI schedule fields into a 5-field cron expression."""
    clamped_hour = max(0, min(23, int(hour)))
    clamped_minute = max(0, min(59, int(minute)))

    if frequency == "custom":
        expr = (custom_cron or "").strip()
        if len(expr.split()) != 5 or not croniter.is_valid(expr):
            raise ValueError(f"Invalid custom cron expression: {expr!r}")
        return expr

    if frequency == "interval":
        mins = max(1, min(1440, int(interval_minutes or 30)))
        if mins < 60:
            return f"*/{mins} * * * *"
        hours = max(1, min(23, mins // 60))
        return f"{clamped_minute} */{hours} * * *"

    if frequency == "hourly":
        return f"{clamped_minute} * * * *"

    if frequency == "weekdays":
        return f"{clamped_minute} {clamped_hour} * * 1-5"

    if frequency == "weekly":
        days = sorted({d for d in (weekdays or [1]) if 0 <= d <= 6})
        if not days:
            days = [1]
        day_expr = ",".join(str(d) for d in days)
        return f"{clamped_minute} {clamped_hour} * * {day_expr}"

    if frequency == "monthly":
        dom = max(1, min(28, int(day_of_month or 1)))
        return f"{clamped_minute} {clamped_hour} {dom} * *"

    # daily
    return f"{clamped_minute} {clamped_hour} * * *"


def compute_next_run_at_tz(
    cron_expr: str,
    tz_name: str | None,
    after: datetime | None = None,
) -> datetime:
    """Return the next UTC datetime that ``cron_expr`` fires in ``tz_name``."""
    base_utc = after or datetime.now(tz=timezone.utc)
    if base_utc.tzinfo is None:
        base_utc = base_utc.replace(tzinfo=timezone.utc)
    tz = resolve_zoneinfo(tz_name)
    local_base = base_utc.astimezone(tz)
    it = croniter(cron_expr, local_base)
    next_local = it.get_next(datetime)
    if next_local.tzinfo is None:
        next_local = next_local.replace(tzinfo=tz)
    return next_local.astimezone(timezone.utc)


def next_n_fires_tz(
    cron_expr: str,
    tz_name: str | None,
    count: int = 3,
    after: datetime | None = None,
) -> list[datetime]:
    """Return the next ``count`` UTC fire timestamps for ``cron_expr`` in ``tz_name``."""
    fires: list[datetime] = []
    cursor = after or datetime.now(tz=timezone.utc)
    if cursor.tzinfo is None:
        cursor = cursor.replace(tzinfo=timezone.utc)
    tz = resolve_zoneinfo(tz_name)
    local_cursor = cursor.astimezone(tz)
    it = croniter(cron_expr, local_cursor)
    for _ in range(max(1, count)):
        nxt = it.get_next(datetime)
        if nxt.tzinfo is None:
            nxt = nxt.replace(tzinfo=tz)
        fires.append(nxt.astimezone(timezone.utc))
    return fires


def format_human_schedule(
    *,
    frequency: ScheduleFrequency,
    hour: int = 8,
    minute: int = 0,
    weekdays: list[int] | None = None,
    day_of_month: int | None = None,
    interval_minutes: int | None = None,
    cron_expr: str | None = None,
    tz_name: str | None = "UTC",
) -> str:
    """Format a concise human-readable schedule summary matching the UI card."""
    tz_label = (tz_name or "UTC").strip() or "UTC"
    hh_mm = f"{max(0, min(23, hour)):02d}:{max(0, min(59, minute)):02d}"

    if frequency == "weekdays":
        return f"Weekdays at {hh_mm} · {tz_label}"
    if frequency == "daily":
        return f"Every day at {hh_mm} · {tz_label}"
    if frequency == "weekly":
        days = sorted({d for d in (weekdays or [1]) if 0 <= d <= 6})
        names = ", ".join(_WEEKDAY_NAMES[d] for d in days) if days else "Mon"
        return f"Every {names} at {hh_mm} · {tz_label}"
    if frequency == "monthly":
        dom = max(1, min(28, int(day_of_month or 1)))
        return f"Monthly on day {dom} at {hh_mm} · {tz_label}"
    if frequency == "hourly":
        return f"Every hour at :{max(0, min(59, minute)):02d} · {tz_label}"
    if frequency == "interval":
        mins = max(1, int(interval_minutes or 30))
        return f"Every {mins} min · {tz_label}"

    if cron_expr:
        try:
            desc = ExpressionDescriptor(cron_expr, use_24hour_time_format=True).get_description()
            return f"{desc} · {tz_label}"
        except Exception:
            return f"{cron_expr} · {tz_label}"
    return f"Custom schedule · {tz_label}"
