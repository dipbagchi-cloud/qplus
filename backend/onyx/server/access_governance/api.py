from __future__ import annotations

from datetime import datetime
from datetime import timezone
from typing import cast
from typing import Literal

from fastapi import APIRouter
from fastapi import Depends
from fastapi import HTTPException
from sqlalchemy import case
from sqlalchemy import func
from sqlalchemy import select
from sqlalchemy.orm import Session

from onyx.auth.invited_users import get_invited_users
from onyx.auth.permissions import require_permission
from onyx.configs.constants import MessageType
from onyx.db.engine.sql_engine import get_session
from onyx.db.enums import Permission
from onyx.db.llm import fetch_existing_llm_providers
from onyx.db.models import ChatMessage
from onyx.db.models import ChatSession
from onyx.db.models import User
from onyx.db.models import UserRole
from onyx.server.access_governance.models import AddMemberRequest
from onyx.server.access_governance.models import DirectoryGroupChip
from onyx.server.access_governance.models import DirectorySnapshotResponse
from onyx.server.access_governance.models import DirectoryUserView
from onyx.server.access_governance.models import GovernanceGroup
from onyx.server.access_governance.models import GovernanceState
from onyx.server.access_governance.models import GroupCreateRequest
from onyx.server.access_governance.models import GroupUpdateRequest
from onyx.server.access_governance.models import ProviderAccessView
from onyx.server.access_governance.models import RoleKey
from onyx.server.access_governance.models import ToggleRolePermissionRequest
from onyx.server.access_governance.models import UpdateUserMembershipRequest
from onyx.server.access_governance.models import VALID_PERMISSION_KEYS
from onyx.server.access_governance.store import get_governance_state
from onyx.server.access_governance.store import save_governance_state
from onyx.server.access_governance.store import slugify_group_id

admin_router = APIRouter(prefix="/admin/access-governance")


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _summarize_error_reason(raw_error: str | None) -> str | None:
    if not raw_error:
        return None
    low = raw_error.lower()
    if "rate limit" in low or "429" in low:
        return "rate limit"
    if "timeout" in low or "timed out" in low:
        return "timeout"
    if "auth" in low or "api key" in low or "401" in low or "403" in low:
        return "authentication"
    return "provider error"


def _build_snapshot(
    db_session: Session,
    state: GovernanceState,
) -> DirectorySnapshotResponse:
    db_users = list(db_session.scalars(select(User)).unique().all())
    invited_users = get_invited_users()

    # Aggregate message activity & failures per user_id from chat_session + chat_message
    msg_stats_rows = db_session.execute(
        select(
            ChatSession.user_id,
            func.max(ChatMessage.time_sent),
            func.count(ChatMessage.id),
            func.sum(case((ChatMessage.error.is_not(None), 1), else_=0)),
        )
        .join(ChatMessage, ChatMessage.chat_session_id == ChatSession.id)
        .where(
            ChatSession.user_id.is_not(None),
            ChatMessage.message_type == MessageType.ASSISTANT,
        )
        .group_by(ChatSession.user_id)
    ).all()

    last_err_rows = db_session.execute(
        select(ChatSession.user_id, ChatMessage.error, ChatMessage.time_sent)
        .join(ChatMessage, ChatMessage.chat_session_id == ChatSession.id)
        .where(
            ChatSession.user_id.is_not(None),
            ChatMessage.error.is_not(None),
        )
        .order_by(ChatMessage.time_sent.desc())
    ).all()

    latest_err_by_user: dict[str, str] = {}
    for uid, err_text, _ in last_err_rows:
        uid_str = str(uid)
        if uid_str not in latest_err_by_user and err_text:
            latest_err_by_user[uid_str] = err_text

    stats_by_user: dict[str, tuple[datetime | None, int, int]] = {}
    for uid, max_ts, total_cnt, fail_cnt in msg_stats_rows:
        stats_by_user[str(uid)] = (max_ts, int(total_cnt or 0), int(fail_cnt or 0))

    disabled_chat_set = {e.lower() for e in state.disabled_chat_emails}

    # Build quick lookup from email -> groups
    groups_by_email: dict[str, list[DirectoryGroupChip]] = {}
    for grp in state.groups:
        chip = DirectoryGroupChip(id=grp.id, name=grp.name, role_key=grp.role_key)
        for email in grp.member_emails:
            groups_by_email.setdefault(email.lower(), []).append(chip)

    # Ensure system role:admin reflects database ADMIN users if not manually assigned yet
    role_member_emails: dict[RoleKey, set[str]] = {
        "member": set(),
        "editor": set(),
        "admin": set(),
    }
    for grp in state.groups:
        if grp.role_key in role_member_emails:
            role_member_emails[grp.role_key].update(
                e.lower() for e in grp.member_emails
            )

    users_out: list[DirectoryUserView] = []
    seen_emails: set[str] = set()

    for user in db_users:
        email_low = user.email.lower()
        seen_emails.add(email_low)
        uid_str = str(user.id)
        max_ts, total_tries, failed_tries = stats_by_user.get(uid_str, (None, 0, 0))
        activity_dt = max_ts or user.updated_at or user.created_at
        user_groups = list(groups_by_email.get(email_low, []))
        is_admin = user.role == UserRole.ADMIN
        if is_admin:
            role_member_emails["admin"].add(email_low)
            if not any(g.id == "role:admin" for g in user_groups):
                user_groups.append(
                    DirectoryGroupChip(
                        id="role:admin", name="role:admin", role_key="admin"
                    )
                )

        source: str = "SSO" if len(user.oauth_accounts) > 0 else "Local"
        status: str = "active" if user.is_active else "disabled"
        can_chat = email_low not in disabled_chat_set and user.is_active

        users_out.append(
            DirectoryUserView(
                id=uid_str,
                email=user.email,
                display_name=user.personal_name or user.email.split("@")[0],
                source=cast(Literal["SSO", "Local"], source),
                role=user.role.value,
                status=cast(
                    Literal["active", "inactive", "invited", "disabled"], status
                ),
                can_chat=can_chat,
                groups=user_groups,
                last_activity_at=activity_dt.isoformat() if activity_dt else None,
                failed_tries=failed_tries,
                total_tries=total_tries,
                last_error_reason=_summarize_error_reason(
                    latest_err_by_user.get(uid_str)
                ),
            )
        )

    for inv in invited_users:
        email_low = inv.email.lower()
        if email_low in seen_emails:
            continue
        seen_emails.add(email_low)
        users_out.append(
            DirectoryUserView(
                id=None,
                email=inv.email,
                display_name=inv.email.split("@")[0],
                source="Local",
                role=None,
                status="invited",
                can_chat=False,
                groups=list(groups_by_email.get(email_low, [])),
                last_activity_at=None,
                failed_tries=0,
                total_tries=0,
                last_error_reason=None,
            )
        )

    # Sort most recently active first, then alphabetically
    users_out.sort(
        key=lambda u: (u.last_activity_at or "", u.email.lower()),
        reverse=True,
    )

    llm_providers = fetch_existing_llm_providers(db_session, flow_type_filter=[])
    providers_out: list[ProviderAccessView] = []
    for prov in llm_providers:
        visible = [
            m.display_name or m.name for m in prov.model_configurations if m.is_visible
        ]
        assigned_ids = [
            grp.id for grp in state.groups if prov.id in grp.allowed_provider_ids
        ]
        providers_out.append(
            ProviderAccessView(
                id=prov.id,
                name=prov.name or prov.provider or f"Provider #{prov.id}",
                provider=prov.provider or "custom",
                is_public=prov.is_public,
                visible_models=visible,
                assigned_group_ids=assigned_ids,
            )
        )

    return DirectorySnapshotResponse(
        users=users_out,
        groups=state.groups,
        role_permissions=state.role_permissions,
        role_member_counts={
            "member": len(role_member_emails["member"]),
            "editor": len(role_member_emails["editor"]),
            "admin": len(role_member_emails["admin"]),
        },
        providers=providers_out,
        last_directory_sync_at=state.last_directory_sync_at,
        directory_only_hidden_count=0,
    )


@admin_router.get("")
def get_access_governance_snapshot(
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
    db_session: Session = Depends(get_session),
) -> DirectorySnapshotResponse:
    state = get_governance_state()
    return _build_snapshot(db_session, state)


@admin_router.post("/groups")
def create_governance_group(
    req: GroupCreateRequest,
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
) -> GovernanceGroup:
    clean_name = req.name.strip()
    if not clean_name:
        raise HTTPException(status_code=400, detail="Group name is required")

    state = get_governance_state()
    if any(g.name.lower() == clean_name.lower() for g in state.groups):
        raise HTTPException(
            status_code=400, detail=f"Group '{clean_name}' already exists"
        )

    now = _now_iso()
    existing_ids = {g.id for g in state.groups}
    new_group = GovernanceGroup(
        id=slugify_group_id(clean_name, existing_ids),
        name=clean_name,
        description=req.description.strip(),
        is_system_role=False,
        role_key=req.role_key,
        member_emails=sorted({e.strip().lower() for e in req.member_emails if e.strip()}),
        allowed_provider_ids=sorted(set(req.allowed_provider_ids)),
        created_at=now,
        updated_at=now,
    )
    state.groups.append(new_group)
    save_governance_state(state)
    return new_group


@admin_router.patch("/groups/{group_id}")
def update_governance_group(
    group_id: str,
    req: GroupUpdateRequest,
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
) -> GovernanceGroup:
    state = get_governance_state()
    target_idx = next((i for i, g in enumerate(state.groups) if g.id == group_id), None)
    if target_idx is None:
        raise HTTPException(status_code=404, detail="Group not found")

    target = state.groups[target_idx]
    updates: dict[str, object] = {"updated_at": _now_iso()}

    if req.name is not None:
        clean_name = req.name.strip()
        if not clean_name:
            raise HTTPException(status_code=400, detail="Group name cannot be empty")
        if target.is_system_role and clean_name != target.name:
            raise HTTPException(
                status_code=400, detail="Built-in role group names cannot be changed"
            )
        if any(
            g.id != group_id and g.name.lower() == clean_name.lower()
            for g in state.groups
        ):
            raise HTTPException(
                status_code=400, detail=f"Group '{clean_name}' already exists"
            )
        updates["name"] = clean_name

    if req.description is not None:
        updates["description"] = req.description.strip()
    if req.role_key is not None and not target.is_system_role:
        updates["role_key"] = req.role_key
    if req.member_emails is not None:
        updates["member_emails"] = sorted(
            {e.strip().lower() for e in req.member_emails if e.strip()}
        )
    if req.allowed_provider_ids is not None:
        updates["allowed_provider_ids"] = sorted(set(req.allowed_provider_ids))

    updated = target.model_copy(update=updates)
    state.groups[target_idx] = updated
    save_governance_state(state)
    return updated


@admin_router.delete("/groups/{group_id}")
def delete_governance_group(
    group_id: str,
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
) -> dict[str, str]:
    state = get_governance_state()
    target = next((g for g in state.groups if g.id == group_id), None)
    if target is None:
        raise HTTPException(status_code=404, detail="Group not found")
    if target.is_system_role:
        raise HTTPException(
            status_code=400, detail="Built-in role groups cannot be deleted"
        )
    state.groups = [g for g in state.groups if g.id != group_id]
    save_governance_state(state)
    return {"status": "deleted", "id": group_id}


@admin_router.put("/roles/{role_key}/permissions")
def toggle_role_permission(
    role_key: RoleKey,
    req: ToggleRolePermissionRequest,
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
) -> dict[str, object]:
    if req.permission not in VALID_PERMISSION_KEYS:
        raise HTTPException(
            status_code=400, detail=f"Unknown permission '{req.permission}'"
        )
    if role_key == "admin" and req.permission == "iam.manage" and not req.enabled:
        raise HTTPException(
            status_code=400,
            detail="Admin must retain iam.manage to prevent panel lockout",
        )

    state = get_governance_state()
    role_map = dict(state.role_permissions.get(role_key, {}))
    role_map[req.permission] = req.enabled
    state.role_permissions[role_key] = role_map
    save_governance_state(state)
    return {
        "role": role_key,
        "permission": req.permission,
        "enabled": req.enabled,
    }


@admin_router.post("/users/{email}/membership")
def update_user_membership(
    email: str,
    req: UpdateUserMembershipRequest,
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
) -> dict[str, str]:
    email_low = email.strip().lower()
    state = get_governance_state()
    now = _now_iso()

    if req.group_ids is not None:
        desired = set(req.group_ids)
        valid_ids = {g.id for g in state.groups}
        unknown = desired - valid_ids
        if unknown:
            raise HTTPException(
                status_code=404, detail=f"Unknown group(s): {', '.join(sorted(unknown))}"
            )
        new_groups: list[GovernanceGroup] = []
        for grp in state.groups:
            members = {m.lower() for m in grp.member_emails}
            if grp.id in desired:
                members.add(email_low)
            else:
                members.discard(email_low)
            new_groups.append(
                grp.model_copy(
                    update={"member_emails": sorted(members), "updated_at": now}
                )
            )
        state.groups = new_groups

    if req.can_chat is not None:
        disabled = {e.lower() for e in state.disabled_chat_emails}
        if req.can_chat:
            disabled.discard(email_low)
        else:
            disabled.add(email_low)
        state.disabled_chat_emails = sorted(disabled)

    save_governance_state(state)
    return {"status": "ok", "email": email_low}


@admin_router.post("/members")
def add_member_to_groups(
    req: AddMemberRequest,
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
    db_session: Session = Depends(get_session),
) -> dict[str, str]:
    email_low = req.email.strip().lower()
    if not email_low or "@" not in email_low:
        raise HTTPException(status_code=400, detail="Valid e-mail address required")

    user_exists = db_session.scalar(
        select(User.id).where(func.lower(User.email) == email_low)
    )
    invited_exists = any(u.email.lower() == email_low for u in get_invited_users())
    if not user_exists and not invited_exists:
        raise HTTPException(
            status_code=404,
            detail="User not found in workspace. Use 'Invite local user' first.",
        )

    state = get_governance_state()
    desired = set(req.group_ids) if req.group_ids else {"role:member"}
    now = _now_iso()
    new_groups: list[GovernanceGroup] = []
    for grp in state.groups:
        if grp.id in desired:
            members = set(m.lower() for m in grp.member_emails)
            members.add(email_low)
            new_groups.append(
                grp.model_copy(
                    update={"member_emails": sorted(members), "updated_at": now}
                )
            )
        else:
            new_groups.append(grp)
    state.groups = new_groups
    save_governance_state(state)
    return {"status": "ok", "email": email_low}


@admin_router.post("/sync-directory")
def sync_directory(
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
    db_session: Session = Depends(get_session),
) -> DirectorySnapshotResponse:
    state = get_governance_state()
    now = _now_iso()
    admin_emails = {
        u.email.lower()
        for u in db_session.scalars(select(User).where(User.role == UserRole.ADMIN))
        .unique()
        .all()
    }
    new_groups: list[GovernanceGroup] = []
    for grp in state.groups:
        if grp.id == "role:admin":
            members = set(m.lower() for m in grp.member_emails) | admin_emails
            new_groups.append(
                grp.model_copy(
                    update={"member_emails": sorted(members), "updated_at": now}
                )
            )
        else:
            new_groups.append(grp)
    state.groups = new_groups
    state.last_directory_sync_at = now
    save_governance_state(state)
    return _build_snapshot(db_session, state)
