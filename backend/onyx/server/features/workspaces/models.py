from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field

WorkspaceMemberRole = Literal["Admin", "Collaborator", "Viewer"]


class WorkspaceUserSearchResult(BaseModel):
    id: UUID
    email: str
    display_name: str
    role: str


class WorkspaceMemberInput(BaseModel):
    user_id: UUID
    role: WorkspaceMemberRole = "Collaborator"


class WorkspaceCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=1000)
    members: list[WorkspaceMemberInput] = Field(default_factory=list)


class WorkspaceUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=1000)


class WorkspaceCreateProjectRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=1000)


class WorkspaceCreateChatRequest(BaseModel):
    name: str | None = Field(default=None, max_length=200)
    project_id: int | None = None


class WorkspaceMemberSnapshot(BaseModel):
    user_id: UUID
    email: str
    display_name: str
    role: WorkspaceMemberRole
    added_at: datetime


class WorkspaceProjectSnapshot(BaseModel):
    id: int
    name: str
    description: str | None
    created_at: datetime
    chat_count: int
    file_count: int


class WorkspaceChatSnapshot(BaseModel):
    id: UUID
    name: str
    creator_name: str
    creator_email: str | None
    project_id: int | None
    project_name: str | None
    message_count: int
    time_created: datetime
    time_updated: datetime


class WorkspaceBrainNode(BaseModel):
    id: str
    label: str
    category: str
    subtitle: str | None = None


class WorkspaceBrainEdge(BaseModel):
    source: str
    target: str
    relation: str


class WorkspaceSummarySnapshot(BaseModel):
    id: UUID
    name: str
    description: str | None
    my_role: WorkspaceMemberRole
    member_count: int
    project_count: int
    chat_count: int
    created_at: datetime
    updated_at: datetime


class WorkspaceDetailSnapshot(WorkspaceSummarySnapshot):
    members: list[WorkspaceMemberSnapshot]
    projects: list[WorkspaceProjectSnapshot]
    chats: list[WorkspaceChatSnapshot]
    brain_nodes: list[WorkspaceBrainNode]
    brain_edges: list[WorkspaceBrainEdge]
