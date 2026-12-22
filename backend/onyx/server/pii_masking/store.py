from __future__ import annotations

import threading
import time
from typing import cast

from cachetools import TTLCache

from onyx.key_value_store.factory import get_kv_store
from onyx.key_value_store.interface import KvKeyNotFoundError
from onyx.server.pii_masking.models import PiiMaskingPolicy
from onyx.server.pii_masking.models import default_pii_policy
from onyx.utils.logger import setup_logger
from onyx.utils.special_types import JSON_ro
from shared_configs.configs import POSTGRES_DEFAULT_SCHEMA
from shared_configs.contextvars import CURRENT_TENANT_ID_CONTEXTVAR

logger = setup_logger()

_KV_KEY = "admin_pii_masking_policy"
_CACHE_TTL_SECONDS = 5.0
_CACHE_LOCK = threading.RLock()
_POLICY_CACHE: TTLCache[str, PiiMaskingPolicy] = TTLCache(
    maxsize=2048, ttl=_CACHE_TTL_SECONDS, timer=time.monotonic
)


def _tenant_cache_key() -> str:
    return CURRENT_TENANT_ID_CONTEXTVAR.get() or POSTGRES_DEFAULT_SCHEMA


def _merge_with_builtin_defaults(stored: PiiMaskingPolicy) -> PiiMaskingPolicy:
    """Keep new built-in entities visible even for older saved policies."""
    defaults = default_pii_policy()
    by_key = {e.key: e for e in stored.entities}
    merged_entities = []
    seen: set[str] = set()
    for base in defaults.entities:
        seen.add(base.key)
        existing = by_key.get(base.key)
        if existing is not None:
            merged_entities.append(existing)
        else:
            merged_entities.append(base)
    for extra in stored.entities:
        if extra.key not in seen:
            merged_entities.append(extra)
            seen.add(extra.key)
    return stored.model_copy(update={"entities": merged_entities})


def get_pii_policy() -> PiiMaskingPolicy:
    cache_key = _tenant_cache_key()
    with _CACHE_LOCK:
        cached = _POLICY_CACHE.get(cache_key)
        if cached is not None:
            return cached

    try:
        raw = get_kv_store().load(_KV_KEY)
        if isinstance(raw, dict):
            parsed = _merge_with_builtin_defaults(
                PiiMaskingPolicy.model_validate(raw)
            )
            with _CACHE_LOCK:
                _POLICY_CACHE[cache_key] = parsed
            return parsed
    except KvKeyNotFoundError:
        pass
    except Exception:
        logger.warning("Failed to load PII masking policy; falling back to default")

    fallback = default_pii_policy()
    with _CACHE_LOCK:
        _POLICY_CACHE[cache_key] = fallback
    return fallback


def save_pii_policy(policy: PiiMaskingPolicy) -> PiiMaskingPolicy:
    normalized = _merge_with_builtin_defaults(policy)
    payload = cast(JSON_ro, normalized.model_dump(mode="json"))
    get_kv_store().store(_KV_KEY, payload, encrypt=False)

    cache_key = _tenant_cache_key()
    with _CACHE_LOCK:
        _POLICY_CACHE[cache_key] = normalized
    return normalized


def reset_pii_policy() -> PiiMaskingPolicy:
    return save_pii_policy(default_pii_policy())
