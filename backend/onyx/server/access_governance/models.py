from __future__ import annotations

from typing import Literal
from pydantic import BaseModel
from pydantic import Field


RoleKey = Literal["member", "editor", "admin"]

PERMISSION_CATALOG: list[dict[str, str]] = [
    {
        "key": "model.manage",
        "section": "CHAT & MODELS",
        "title": "Configure models, model groups and ceilings",
        "detail": "opens Spending & limits, Models, Model access",
    },
    {
        "key": "platform.manage",
        "section": "CHAT & MODELS",
        "title": "Manage platform-wide notices and the changelog shown in chat",
        "detail": (
            "opens Chat settings, Answers & suggestions, Standard answers, "
            "Image generation, Speech, Banners, Release notes, Featured agents, "
            "Featured prompts, Workflows, Workflow settings, My Day, "
            "Appearance & branding, q.core, System info"
        ),
    },
    {
        "key": "mcp.manage",
        "section": "AGENTS & ACTIONS",
        "title": "Manage MCP connectors (enable/disable at platform level, view usage)",
        "detail": "opens MCP connectors",
    },
    {
        "key": "connector.manage",
        "section": "DOCUMENTS & KNOWLEDGE",
        "title": "Configure connectors and trigger syncs",
        "detail": (
            "opens Connectors, Uploaded files, Web sites, Document sets, "
            "Document explorer"
        ),
    },
    {
        "key": "brain.manage",
        "section": "DOCUMENTS & KNOWLEDGE",
        "title": (
            "Manage project brains — view stats, toggle capture/consolidate per project"
        ),
        "detail": "opens Project brains, User brains",
    },
    {
        "key": "iam.manage",
        "section": "PEOPLE & PRIVACY",
        "title": "Create/modify users, groups, roles",
        "detail": "opens Members & groups, Roles, Admin sign-in, Service accounts",
    },
    {
        "key": "pii.manage",
        "section": "PEOPLE & PRIVACY",
        "title": "Choose which PII types are masked before text goes to external models",
        "detail": "opens PII masking",
    },
    {
        "key": "guardrails.manage",
        "section": "PEOPLE & PRIVACY",
        "title": (
            "Switch LLM guardrails (moderation, jailbreak, injection, groundedness) "
            "on and off and see their hits"
        ),
        "detail": "opens Guardrails",
    },
    {
        "key": "dpia.manage",
        "section": "PEOPLE & PRIVACY",
        "title": "Run DPIA / data-subject erasure",
        "detail": "opens DPIA & erasure",
    },
    {
        "key": "usage.view",
        "section": "USAGE & AUDIT",
        "title": "View usage and spend dashboards",
        "detail": "opens Overview, Alerts, Projects",
    },
    {
        "key": "usage.view_users",
        "section": "USAGE & AUDIT",
        "title": (
            "See per-person model-suggestion use (needs per-user recording; "
            "every view is audited)"
        ),
        "detail": "",
    },
    {
        "key": "accuracy.view",
        "section": "USAGE & AUDIT",
        "title": "View response-accuracy monitoring",
        "detail": "opens Analytics",
    },
    {
        "key": "audit.view",
        "section": "USAGE & AUDIT",
        "title": "View audit and compliance reports",
        "detail": "opens Audit log",
    },
]

VALID_PERMISSION_KEYS: set[str] = {item["key"] for item in PERMISSION_CATALOG}


def default_role_permissions() -> dict[RoleKey, dict[str, bool]]:
    member_enabled = {"usage.view"}
    editor_enabled = {
        "model.manage",
        "platform.manage",
        "mcp.manage",
        "connector.manage",
        "brain.manage",
        "usage.view",
        "accuracy.view",
    }
    return {
        "member": {key: (key in member_enabled) for key in VALID_PERMISSION_KEYS},
        "editor": {key: (key in editor_enabled) for key in VALID_PERMISSION_KEYS},
        "admin": {key: True for key in VALID_PERMISSION_KEYS},
    }


class GovernanceGroup(BaseModel):
    id: str
    name: str
    description: str = ""
    is_system_role: bool = False
    role_key: RoleKey | None = None
    member_emails: list[str] = Field(default_factory=list)
    allowed_provider_ids: list[int] = Field(default_factory=list)
    created_at: str
    updated_at: str


class GovernanceState(BaseModel):
    groups: list[GovernanceGroup] = Field(default_factory=list)
    role_permissions: dict[RoleKey, dict[str, bool]] = Field(
        default_factory=default_role_permissions
    )
    disabled_chat_emails: list[str] = Field(default_factory=list)
    last_directory_sync_at: str | None = None


class DirectoryGroupChip(BaseModel):
    id: str
    name: str
    role_key: RoleKey | None = None


class DirectoryUserView(BaseModel):
    id: str | None = None
    email: str
    display_name: str
    source: Literal["SSO", "Local"] = "Local"
    role: str | None = None
    status: Literal["active", "inactive", "invited", "disabled"] = "active"
    can_chat: bool = True
    groups: list[DirectoryGroupChip] = Field(default_factory=list)
    last_activity_at: str | None = None
    failed_tries: int = 0
    total_tries: int = 0
    last_error_reason: str | None = None
    directory_only: bool = False


class ProviderAccessView(BaseModel):
    id: int
    name: str
    provider: str
    is_public: bool
    visible_models: list[str] = Field(default_factory=list)
    assigned_group_ids: list[str] = Field(default_factory=list)


class DirectorySnapshotResponse(BaseModel):
    users: list[DirectoryUserView]
    groups: list[GovernanceGroup]
    role_permissions: dict[RoleKey, dict[str, bool]]
    role_member_counts: dict[RoleKey, int]
    providers: list[ProviderAccessView]
    last_directory_sync_at: str | None = None
    directory_only_hidden_count: int = 0


class GroupCreateRequest(BaseModel):
    name: str
    description: str = ""
    role_key: RoleKey | None = None
    member_emails: list[str] = Field(default_factory=list)
    allowed_provider_ids: list[int] = Field(default_factory=list)


class GroupUpdateRequest(BaseModel):
    name: str | None = None
    description: str | None = None
    role_key: RoleKey | None = None
    member_emails: list[str] | None = None
    allowed_provider_ids: list[int] | None = None


class ToggleRolePermissionRequest(BaseModel):
    permission: str
    enabled: bool


class UpdateUserMembershipRequest(BaseModel):
    group_ids: list[str] | None = None
    can_chat: bool | None = None


class AddMemberRequest(BaseModel):
    email: str
    group_ids: list[str] = Field(default_factory=list)
