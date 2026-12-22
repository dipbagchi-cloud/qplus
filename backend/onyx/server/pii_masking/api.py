from fastapi import APIRouter
from fastapi import Depends
from fastapi.concurrency import run_in_threadpool

from onyx.auth.permissions import require_permission
from onyx.db.enums import Permission
from onyx.db.models import User
from onyx.server.pii_masking.detector import PiiMaskSession
from onyx.server.pii_masking.detector import restore_text
from onyx.server.pii_masking.models import PiiMaskingPolicy
from onyx.server.pii_masking.models import PiiTryRequest
from onyx.server.pii_masking.models import PiiTryResponse
from onyx.server.pii_masking.store import get_pii_policy
from onyx.server.pii_masking.store import reset_pii_policy
from onyx.server.pii_masking.store import save_pii_policy

admin_router = APIRouter(prefix="/admin/pii-masking")


@admin_router.get("")
async def get_pii_masking_policy(
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
) -> PiiMaskingPolicy:
    return await run_in_threadpool(get_pii_policy)


@admin_router.put("")
async def update_pii_masking_policy(
    policy: PiiMaskingPolicy,
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
) -> PiiMaskingPolicy:
    return await run_in_threadpool(save_pii_policy, policy)


@admin_router.post("/reset")
async def reset_pii_masking_policy(
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
) -> PiiMaskingPolicy:
    return await run_in_threadpool(reset_pii_policy)


@admin_router.post("/try")
async def try_pii_masking(
    request: PiiTryRequest,
    _: User = Depends(require_permission(Permission.FULL_ADMIN_PANEL_ACCESS)),
) -> PiiTryResponse:
    policy = request.policy_override or await run_in_threadpool(get_pii_policy)
    session = PiiMaskSession(policy)
    masked_text, matches = session.mask_text(request.text)
    restored_text = restore_text(masked_text, session.placeholder_map)
    return PiiTryResponse(
        masked_text=masked_text,
        restored_text=restored_text,
        matches=matches,
        placeholder_map=session.placeholder_map,
    )
