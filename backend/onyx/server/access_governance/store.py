from __future__ import annotations

from datetime import datetime
from datetime import timezone
import re
import threading
import time
from typing import cast

from cachetools import TTLCache

from onyx.key_value_store.factory import get_kv_store
from onyx.key_value_store.interface import KvKeyNotFoundError
from onyx.server.access_governance.models import default_role_permissions
from onyx.server.access_governance.models import GovernanceGroup
from onyx.server.access_governance.models import GovernanceState
from onyx.server.access_governance.models import RoleKey
from onyx.server.access_governance.models import VALID_PERMISSION_KEYS
from onyx.utils.logger import setup_logger
from onyx.utils.special_types import JSON_ro
from shared_configs.configs import POSTGRES_DEFAULT_SCHEMA
from shared_configs.contextvars import CURRENT_TENANT_ID_CONTEXTVAR

logger = setup_logger()

_KV_KEY = "admin_access_governance_state"
_CACHE_TTL_SECONDS = 5.0
_CACHE_LOCK = threading.RLock()
_STATE_CACHE: TTLCache[str, GovernanceState] = TTLCache(
    maxsize=2048, ttl=_CACHE_TTL_SECONDS, timer=time.monotonic
)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _tenant_cache_key() -> str:
    return CURRENT_TENANT_ID_CONTEXTVAR.get() or POSTGRES_DEFAULT_SCHEMA


def slugify_group_id(name: str, existing_ids: set[str]) -> str:
    base = re.sub(r"[^a-z0-9]+", "-", name.strip().lower()).strip("-") or "group"
    candidate = base
    suffix = 2
    while candidate in existing_ids:
        candidate = f"{base}-{suffix}"
        suffix += 1
    return candidate


def default_governance_state() -> GovernanceState:
    now = _now_iso()
    return GovernanceState(
        groups=[
            GovernanceGroup(
                id="role:member",
                name="role:member",
                description="Admin panel Member role group",
                is_system_role=True,
                role_key="member",
                member_emails=[],
                allowed_provider_ids=[],
                created_at=now,
                updated_at=now,
            ),
            GovernanceGroup(
                id="role:editor",
                name="role:editor",
                description="Admin panel Editor role group",
                is_system_role=True,
                role_key="editor",
                member_emails=[],
                allowed_provider_ids=[],
                created_at=now,
                updated_at=now,
            ),
            GovernanceGroup(
                id="role:admin",
                name="role:admin",
                description="Admin panel Admin role group",
                is_system_role=True,
                role_key="admin",
                member_emails=[],
                allowed_provider_ids=[],
                created_at=now,
                updated_at=now,
            ),
        ],
        role_permissions=default_role_permissions(),
        disabled_chat_emails=[],
        last_directory_sync_at=None,
    )


def _normalize_state(state: GovernanceState) -> GovernanceState:
    defaults = default_governance_state()
    default_perms = default_role_permissions()

    existing_by_id = {g.id: g for g in state.groups}
    merged_groups: list[GovernanceGroup] = []
    seen_ids: set[str] = set()

    # Keep built-in role:* groups always present cleanly
    for sys_group in defaults.groups:
        seen_ids.add(sys_group.id)
        existing = existing_by_id.get(sys_group.id)
        if existing is not None:
            merged_groups.append(
                existing.model_copy(
                    update={
                        "is_system_role": True,
                        "role_key": sys_group.role_key,
                    }
                )
            )
        else:
            merged_groups.append(sys_group)

    for grp in state.groups:
        if grp.id not in seen_ids:
            seen_ids.add(grp.id)
            merged_groups.append(grp)

    normalized_perms: dict[RoleKey, dict[str, bool]] = {}
    for role_key in ("member", "editor", "admin"):
        typed_role = cast(RoleKey, role_key)
        saved_map = state.role_permissions.get(typed_role, {})
        base_map = default_perms[typed_role]
        normalized_perms[typed_role] = {
            perm: bool(saved_map.get(perm, base_map[perm]))
            for perm in VALID_PERMISSION_KEYS
        }

    return GovernanceState(
        groups=merged_groups,
        role_permissions=normalized_perms,
        disabled_chat_emails=sorted(
            {e.strip().lower() for e in state.disabled_chat_emails if e.strip()}
        ),
        last_directory_sync_at=state.last_directory_sync_at,
    )


def get_governance_state() -> GovernanceState:
    cache_key = _tenant_cache_key()
    with _CACHE_LOCK:
        cached = _STATE_CACHE.get(cache_key)
        if cached is not None:
            return cached

    try:
        raw = get_kv_store().load(_KV_KEY)
        if isinstance(raw, dict):
            parsed = _normalize_state(GovernanceState.model_validate(raw))
            with _CACHE_LOCK:
                _STATE_CACHE[cache_key] = parsed
            return parsed
    except KvKeyNotFoundError:
        pass
    except Exception:
        logger.warning("Failed to load access governance state; using default")

    fallback = default_governance_state()
    with _CACHE_LOCK:
        _STATE_CACHE[cache_key] = fallback
    return fallback


def save_governance_state(state: GovernanceState) -> GovernanceState:
    normalized = _normalize_state(state)
    payload = cast(JSON_ro, normalized.model_dump(mode="json"))
    get_kv_store().store(_KV_KEY, payload, encrypt=False)

    cache_key = _tenant_cache_key()
    with _CACHE_LOCK:
        _STATE_CACHE[cache_key] = normalized
    return normalized
