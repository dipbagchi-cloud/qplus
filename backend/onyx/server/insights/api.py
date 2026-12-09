"""FastAPI endpoints for Admin Insights (Overview, Analytics, Spending & Alerts)."""

import datetime
from typing import Any
from uuid import UUID

from fastapi import APIRouter
from fastapi import Depends
from fastapi import HTTPException
from fastapi import Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from onyx.auth.permissions import require_permission
from onyx.db.engine.sql_engine import get_session
from onyx.db.enums import Permission
from onyx.db.insights import evaluate_alerts
from onyx.db.insights import fetch_insights_analytics
from onyx.db.insights import fetch_insights_overview
from onyx.db.insights import fetch_spending_summary
from onyx.db.insights import InsightsFilter
from onyx.db.models import InsightsAlertRule
from onyx.db.models import InsightsBudgetCap
from onyx.db.models import User

router = APIRouter(prefix="/admin/insights", tags=["Insights"])


def _parse_range(
    start: datetime.datetime | None,
    end: datetime.datetime | None,
    days: int = 30,
) -> tuple[datetime.datetime, datetime.datetime]:
    now = datetime.datetime.now(tz=datetime.timezone.utc)
    resolved_end = end or now
    resolved_start = start or (resolved_end - datetime.timedelta(days=days))
    if resolved_start.tzinfo is None:
        resolved_start = resolved_start.replace(tzinfo=datetime.timezone.utc)
    if resolved_end.tzinfo is None:
        resolved_end = resolved_end.replace(tzinfo=datetime.timezone.utc)
    return resolved_start, resolved_end


@router.get("/overview")
def get_insights_overview(
    start: datetime.datetime | None = None,
    end: datetime.datetime | None = None,
    days: int = 30,
    group_id: int | None = None,
    user_id: UUID | None = None,
    model_name: str | None = None,
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
    db_session: Session = Depends(get_session),
) -> dict[str, Any]:
    s, e = _parse_range(start, end, days=days)
    return fetch_insights_overview(
        db_session,
        InsightsFilter(
            start=s, end=e, group_id=group_id, user_id=user_id, model_name=model_name
        ),
    )


@router.get("/analytics")
def get_insights_analytics(
    start: datetime.datetime | None = None,
    end: datetime.datetime | None = None,
    days: int = 30,
    group_id: int | None = None,
    user_id: UUID | None = None,
    model_name: str | None = None,
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
    db_session: Session = Depends(get_session),
) -> dict[str, Any]:
    s, e = _parse_range(start, end, days=days)
    return fetch_insights_analytics(
        db_session,
        InsightsFilter(
            start=s, end=e, group_id=group_id, user_id=user_id, model_name=model_name
        ),
    )


@router.get("/spending")
def get_insights_spending(
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
    db_session: Session = Depends(get_session),
) -> dict[str, Any]:
    return fetch_spending_summary(db_session)


class BudgetCapUpsertRequest(BaseModel):
    scope_type: str
    scope_key: str
    scope_label: str
    monthly_limit_usd: float
    monthly_token_limit: int | None = None
    soft_threshold_pct: int = 80
    hard_stop: bool = False
    enabled: bool = True


@router.post("/budgets")
def create_budget_cap(
    payload: BudgetCapUpsertRequest,
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
    db_session: Session = Depends(get_session),
) -> dict[str, str]:
    cap = InsightsBudgetCap(
        scope_type=payload.scope_type,
        scope_key=payload.scope_key,
        scope_label=payload.scope_label,
        monthly_limit_usd=payload.monthly_limit_usd,
        monthly_token_limit=payload.monthly_token_limit,
        soft_threshold_pct=payload.soft_threshold_pct,
        hard_stop=payload.hard_stop,
        enabled=payload.enabled,
    )
    db_session.add(cap)
    db_session.commit()
    return {"id": str(cap.id)}


@router.delete("/budgets/{cap_id}")
def delete_budget_cap(
    cap_id: UUID,
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
    db_session: Session = Depends(get_session),
) -> dict[str, bool]:
    cap = db_session.get(InsightsBudgetCap, cap_id)
    if cap is None:
        raise HTTPException(status_code=404, detail="Budget cap not found")
    db_session.delete(cap)
    db_session.commit()
    return {"deleted": True}


@router.get("/alerts")
def get_insights_alerts(
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
    db_session: Session = Depends(get_session),
) -> dict[str, Any]:
    return evaluate_alerts(db_session)


class AlertRuleCreateRequest(BaseModel):
    name: str
    metric: str
    operator: str = "gte"
    threshold: float
    window_minutes: int = 60
    channel: str = "in_app"
    target: str = ""
    enabled: bool = True


@router.post("/alerts")
def create_alert_rule(
    payload: AlertRuleCreateRequest,
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
    db_session: Session = Depends(get_session),
) -> dict[str, str]:
    rule = InsightsAlertRule(
        name=payload.name,
        metric=payload.metric,
        operator=payload.operator,
        threshold=payload.threshold,
        window_minutes=payload.window_minutes,
        channel=payload.channel,
        target=payload.target,
        enabled=payload.enabled,
    )
    db_session.add(rule)
    db_session.commit()
    return {"id": str(rule.id)}


@router.patch("/alerts/{rule_id}/toggle")
def toggle_alert_rule(
    rule_id: UUID,
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
    db_session: Session = Depends(get_session),
) -> dict[str, Any]:
    rule = db_session.get(InsightsAlertRule, rule_id)
    if rule is None:
        raise HTTPException(status_code=404, detail="Alert rule not found")
    rule.enabled = not rule.enabled
    db_session.commit()
    return {"id": str(rule.id), "enabled": rule.enabled}


@router.delete("/alerts/{rule_id}")
def delete_alert_rule(
    rule_id: UUID,
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
    db_session: Session = Depends(get_session),
) -> dict[str, bool]:
    rule = db_session.get(InsightsAlertRule, rule_id)
    if rule is None:
        raise HTTPException(status_code=404, detail="Alert rule not found")
    db_session.delete(rule)
    db_session.commit()
    return {"deleted": True}


@router.get("/export.csv")
def export_insights_csv(
    days: int = 30,
    group_id: int | None = None,
    user_id: UUID | None = None,
    model_name: str | None = None,
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
    db_session: Session = Depends(get_session),
) -> Response:
    s, e = _parse_range(None, None, days=days)
    data = fetch_insights_overview(
        db_session,
        InsightsFilter(
            start=s, end=e, group_id=group_id, user_id=user_id, model_name=model_name
        ),
    )
    lines = ["date,requests,tokens,input_tokens,output_tokens,cost_usd,errors,likes,dislikes"]
    for row in data["time_series"]:
        lines.append(
            f"{row['date']},{row['requests']},{row['tokens']},{row['input_tokens']},"
            f"{row['output_tokens']},{row['cost_usd']},{row['errors']},{row['likes']},{row['dislikes']}"
        )
    csv_body = "\n".join(lines) + "\n"
    return Response(
        content=csv_body,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=qcore-usage-insights.csv"},
    )
