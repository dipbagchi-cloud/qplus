from onyx.server.access_governance.models import default_role_permissions
from onyx.server.access_governance.models import PERMISSION_CATALOG
from onyx.server.access_governance.models import VALID_PERMISSION_KEYS
from onyx.server.access_governance.store import default_governance_state
from onyx.server.access_governance.store import slugify_group_id


def test_access_governance_defaults_match_13_permissions() -> None:
    assert len(PERMISSION_CATALOG) == 13
    assert len(VALID_PERMISSION_KEYS) == 13

    perms = default_role_permissions()
    assert sum(1 for v in perms["member"].values() if v) == 1
    assert perms["member"]["usage.view"] is True
    assert sum(1 for v in perms["editor"].values() if v) == 7
    assert sum(1 for v in perms["admin"].values() if v) == 13

    state = default_governance_state()
    group_ids = [g.id for g in state.groups]
    assert group_ids == ["role:member", "role:editor", "role:admin"]
    assert all(g.is_system_role for g in state.groups)


def test_slugify_group_id_deduplicates() -> None:
    existing = {"qba-sales"}
    assert slugify_group_id("QBA - Sales", existing) == "qba-sales-2"
    assert slugify_group_id("Finance Team", existing) == "finance-team"
