from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from onyx.auth.permissions import require_permission
from onyx.configs.constants import DEFAULT_PERSONA_ID, PUBLIC_API_TAGS
from onyx.db.engine.sql_engine import get_session
from onyx.db.enums import AccountType, ChatSessionSharedStatus, Permission
from onyx.db.models import (
    ChatMessage,
    ChatSession,
    SharedWorkspace,
    SharedWorkspaceChat,
    SharedWorkspaceMember,
    SharedWorkspaceProject,
    User,
    UserProject,
)
from onyx.server.features.workspaces.models import (
    WorkspaceBrainEdge,
    WorkspaceBrainNode,
    WorkspaceChatSnapshot,
    WorkspaceCreateChatRequest,
    WorkspaceCreateProjectRequest,
    WorkspaceCreateRequest,
    WorkspaceDetailSnapshot,
    WorkspaceMemberInput,
    WorkspaceMemberRole,
    WorkspaceMemberSnapshot,
    WorkspaceProjectSnapshot,
    WorkspaceSummarySnapshot,
    WorkspaceUpdateRequest,
    WorkspaceUserSearchResult,
)

router = APIRouter(prefix="/workspaces", tags=PUBLIC_API_TAGS)


def _display_name_for_user(user: User | None) -> str:
    if user is None:
        return "Workspace User"
    if user.personal_name and user.personal_name.strip():
        return user.personal_name.strip()
    local = (user.email or "").split("@")[0]
    if not local:
        return "Workspace User"
    return " ".join(
        part.capitalize()
        for part in local.replace(".", " ").replace("_", " ").replace("-", " ").split()
    )


def _require_workspace_membership(
    db_session: Session,
    workspace_id: UUID,
    user: User,
    require_admin: bool = False,
) -> tuple[SharedWorkspace, SharedWorkspaceMember]:
    workspace = (
        db_session.query(SharedWorkspace)
        .filter(SharedWorkspace.id == workspace_id)
        .one_or_none()
    )
    if workspace is None:
        raise HTTPException(status_code=404, detail="Workspace not found")

    membership = (
        db_session.query(SharedWorkspaceMember)
        .filter(
            SharedWorkspaceMember.workspace_id == workspace_id,
            SharedWorkspaceMember.user_id == user.id,
        )
        .one_or_none()
    )
    if membership is None:
        raise HTTPException(
            status_code=403, detail="You do not have access to this workspace"
        )

    if require_admin and membership.role != "Admin":
        raise HTTPException(
            status_code=403, detail="Workspace Admin permission required"
        )

    return workspace, membership


def _build_detail_snapshot(
    db_session: Session,
    workspace: SharedWorkspace,
    my_role: WorkspaceMemberRole,
) -> WorkspaceDetailSnapshot:
    members_rows = (
        db_session.query(SharedWorkspaceMember, User)
        .join(User, User.id == SharedWorkspaceMember.user_id)
        .filter(SharedWorkspaceMember.workspace_id == workspace.id)
        .order_by(SharedWorkspaceMember.added_at.asc())
        .all()
    )

    members = [
        WorkspaceMemberSnapshot(
            user_id=user.id,
            email=user.email,
            display_name=_display_name_for_user(user),
            role=(
                member.role
                if member.role in ("Admin", "Collaborator", "Viewer")
                else "Collaborator"
            ),
            added_at=member.added_at,
        )
        for member, user in members_rows
    ]

    project_links = (
        db_session.query(SharedWorkspaceProject, UserProject)
        .join(UserProject, UserProject.id == SharedWorkspaceProject.project_id)
        .filter(SharedWorkspaceProject.workspace_id == workspace.id)
        .order_by(UserProject.created_at.desc())
        .all()
    )

    project_name_map: dict[int, str] = {}
    projects: list[WorkspaceProjectSnapshot] = []
    for _, proj in project_links:
        project_name_map[proj.id] = proj.name
        active_chats = [c for c in proj.chat_sessions if not c.deleted]
        projects.append(
            WorkspaceProjectSnapshot(
                id=proj.id,
                name=proj.name,
                description=proj.description,
                created_at=proj.created_at,
                chat_count=len(active_chats),
                file_count=len(proj.user_files),
            )
        )

    chat_links = (
        db_session.query(SharedWorkspaceChat, ChatSession, User)
        .join(ChatSession, ChatSession.id == SharedWorkspaceChat.chat_session_id)
        .outerjoin(User, User.id == ChatSession.user_id)
        .filter(
            SharedWorkspaceChat.workspace_id == workspace.id,
            ChatSession.deleted.is_(False),
        )
        .order_by(ChatSession.time_updated.desc())
        .all()
    )

    chat_ids = [chat.id for _, chat, _ in chat_links]
    msg_counts: dict[UUID, int] = {}
    if chat_ids:
        rows = (
            db_session.query(ChatMessage.chat_session_id, func.count(ChatMessage.id))
            .filter(
                ChatMessage.chat_session_id.in_(chat_ids),
                ChatMessage.message != "",
            )
            .group_by(ChatMessage.chat_session_id)
            .all()
        )
        msg_counts = {cid: int(cnt) for cid, cnt in rows}

    chats: list[WorkspaceChatSnapshot] = []
    for _, chat, creator in chat_links:
        p_name = project_name_map.get(chat.project_id) if chat.project_id else None
        if p_name is None and chat.project_id is not None and chat.project is not None:
            p_name = chat.project.name
        chats.append(
            WorkspaceChatSnapshot(
                id=chat.id,
                name=chat.description or "New Chat",
                creator_name=_display_name_for_user(creator),
                creator_email=creator.email if creator else None,
                project_id=chat.project_id,
                project_name=p_name,
                message_count=msg_counts.get(chat.id, 0),
                time_created=chat.time_created,
                time_updated=chat.time_updated,
            )
        )

    # Workspace Brain Graph (hub -> members, projects, chats)
    brain_nodes: list[WorkspaceBrainNode] = [
        WorkspaceBrainNode(
            id="ws-root",
            label=workspace.name,
            category="workspace",
            subtitle=workspace.description or f"{len(members)} member(s)",
        )
    ]
    brain_edges: list[WorkspaceBrainEdge] = []

    for m in members:
        nid = f"member-{m.user_id}"
        brain_nodes.append(
            WorkspaceBrainNode(
                id=nid,
                label=m.display_name,
                category="member",
                subtitle=m.role,
            )
        )
        brain_edges.append(
            WorkspaceBrainEdge(source="ws-root", target=nid, relation=m.role.lower())
        )

    for p in projects:
        pid = f"project-{p.id}"
        brain_nodes.append(
            WorkspaceBrainNode(
                id=pid,
                label=p.name,
                category="project",
                subtitle=f"{p.file_count} files · {p.chat_count} chats",
            )
        )
        brain_edges.append(
            WorkspaceBrainEdge(source="ws-root", target=pid, relation="project")
        )

    for c in chats[:12]:
        cid = f"chat-{c.id}"
        brain_nodes.append(
            WorkspaceBrainNode(
                id=cid,
                label=c.name,
                category="chat",
                subtitle=f"{c.creator_name} · {c.message_count} messages",
            )
        )
        target_parent = (
            f"project-{c.project_id}"
            if c.project_id and any(p.id == c.project_id for p in projects)
            else "ws-root"
        )
        brain_edges.append(
            WorkspaceBrainEdge(source=target_parent, target=cid, relation="thread")
        )

    return WorkspaceDetailSnapshot(
        id=workspace.id,
        name=workspace.name,
        description=workspace.description,
        my_role=my_role,
        member_count=len(members),
        project_count=len(projects),
        chat_count=len(chats),
        created_at=workspace.created_at,
        updated_at=workspace.updated_at,
        members=members,
        projects=projects,
        chats=chats,
        brain_nodes=brain_nodes,
        brain_edges=brain_edges,
    )


@router.get("/users/search")
def search_workspace_users(
    q: str = Query(default="", max_length=120),
    user: User = Depends(require_permission(Permission.BASIC_ACCESS)),
    db_session: Session = Depends(get_session),
) -> list[WorkspaceUserSearchResult]:
    query = db_session.query(User).filter(
        User.is_active.is_(True),
        User.account_type == AccountType.STANDARD,
        User.id != user.id,
    )
    term = q.strip()
    if term:
        pattern = f"%{term}%"
        query = query.filter(
            or_(
                User.email.ilike(pattern),
                User.personal_name.ilike(pattern),
            )
        )

    users = query.order_by(User.email.asc()).limit(15).all()
    return [
        WorkspaceUserSearchResult(
            id=u.id,
            email=u.email,
            display_name=_display_name_for_user(u),
            role=u.role.value,
        )
        for u in users
    ]


@router.get("")
def list_workspaces(
    user: User = Depends(require_permission(Permission.BASIC_ACCESS)),
    db_session: Session = Depends(get_session),
) -> list[WorkspaceSummarySnapshot]:
    rows = (
        db_session.query(SharedWorkspace, SharedWorkspaceMember)
        .join(
            SharedWorkspaceMember,
            SharedWorkspaceMember.workspace_id == SharedWorkspace.id,
        )
        .filter(SharedWorkspaceMember.user_id == user.id)
        .order_by(SharedWorkspace.updated_at.desc())
        .all()
    )

    summaries: list[WorkspaceSummarySnapshot] = []
    for ws, my_member in rows:
        member_count = (
            db_session.query(func.count(SharedWorkspaceMember.id))
            .filter(SharedWorkspaceMember.workspace_id == ws.id)
            .scalar()
            or 0
        )
        project_count = (
            db_session.query(func.count(SharedWorkspaceProject.id))
            .filter(SharedWorkspaceProject.workspace_id == ws.id)
            .scalar()
            or 0
        )
        chat_count = (
            db_session.query(func.count(SharedWorkspaceChat.id))
            .join(ChatSession, ChatSession.id == SharedWorkspaceChat.chat_session_id)
            .filter(
                SharedWorkspaceChat.workspace_id == ws.id,
                ChatSession.deleted.is_(False),
            )
            .scalar()
            or 0
        )
        summaries.append(
            WorkspaceSummarySnapshot(
                id=ws.id,
                name=ws.name,
                description=ws.description,
                my_role=(
                    my_member.role
                    if my_member.role in ("Admin", "Collaborator", "Viewer")
                    else "Collaborator"
                ),
                member_count=int(member_count),
                project_count=int(project_count),
                chat_count=int(chat_count),
                created_at=ws.created_at,
                updated_at=ws.updated_at,
            )
        )
    return summaries


@router.post("")
def create_workspace(
    payload: WorkspaceCreateRequest,
    user: User = Depends(require_permission(Permission.BASIC_ACCESS)),
    db_session: Session = Depends(get_session),
) -> WorkspaceDetailSnapshot:
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Workspace name cannot be empty")

    ws = SharedWorkspace(
        name=name,
        description=payload.description.strip() if payload.description else None,
        created_by_user_id=user.id,
    )
    db_session.add(ws)
    db_session.flush()

    # Creator is always the first Admin
    db_session.add(
        SharedWorkspaceMember(
            workspace_id=ws.id,
            user_id=user.id,
            role="Admin",
        )
    )

    seen_users = {user.id}
    if payload.members:
        target_ids = [m.user_id for m in payload.members if m.user_id not in seen_users]
        if target_ids:
            valid_users = (
                db_session.query(User.id)
                .filter(User.id.in_(target_ids), User.is_active.is_(True))
                .all()
            )
            valid_id_set = {row[0] for row in valid_users}
            for member_req in payload.members:
                if (
                    member_req.user_id in valid_id_set
                    and member_req.user_id not in seen_users
                ):
                    seen_users.add(member_req.user_id)
                    db_session.add(
                        SharedWorkspaceMember(
                            workspace_id=ws.id,
                            user_id=member_req.user_id,
                            role=member_req.role,
                        )
                    )

    db_session.commit()
    db_session.refresh(ws)
    return _build_detail_snapshot(db_session, ws, "Admin")


@router.get("/{workspace_id}")
def get_workspace_detail(
    workspace_id: UUID,
    user: User = Depends(require_permission(Permission.BASIC_ACCESS)),
    db_session: Session = Depends(get_session),
) -> WorkspaceDetailSnapshot:
    ws, membership = _require_workspace_membership(db_session, workspace_id, user)
    role: WorkspaceMemberRole = (
        membership.role
        if membership.role in ("Admin", "Collaborator", "Viewer")
        else "Collaborator"
    )
    return _build_detail_snapshot(db_session, ws, role)


@router.patch("/{workspace_id}")
def update_workspace(
    workspace_id: UUID,
    payload: WorkspaceUpdateRequest,
    user: User = Depends(require_permission(Permission.BASIC_ACCESS)),
    db_session: Session = Depends(get_session),
) -> WorkspaceDetailSnapshot:
    ws, membership = _require_workspace_membership(
        db_session, workspace_id, user, require_admin=True
    )
    if payload.name is not None:
        trimmed = payload.name.strip()
        if not trimmed:
            raise HTTPException(
                status_code=400, detail="Workspace name cannot be empty"
            )
        ws.name = trimmed
    if payload.description is not None:
        ws.description = payload.description.strip() or None

    db_session.commit()
    db_session.refresh(ws)
    return _build_detail_snapshot(db_session, ws, "Admin")


@router.delete("/{workspace_id}")
def delete_workspace(
    workspace_id: UUID,
    user: User = Depends(require_permission(Permission.BASIC_ACCESS)),
    db_session: Session = Depends(get_session),
) -> dict[str, str]:
    ws, _ = _require_workspace_membership(
        db_session, workspace_id, user, require_admin=True
    )
    db_session.delete(ws)
    db_session.commit()
    return {"status": "deleted"}


@router.post("/{workspace_id}/members")
def upsert_workspace_member(
    workspace_id: UUID,
    payload: WorkspaceMemberInput,
    user: User = Depends(require_permission(Permission.BASIC_ACCESS)),
    db_session: Session = Depends(get_session),
) -> WorkspaceDetailSnapshot:
    ws, _ = _require_workspace_membership(
        db_session, workspace_id, user, require_admin=True
    )

    target_user = (
        db_session.query(User)
        .filter(User.id == payload.user_id, User.is_active.is_(True))
        .one_or_none()
    )
    if target_user is None:
        raise HTTPException(status_code=404, detail="User not found")

    existing = (
        db_session.query(SharedWorkspaceMember)
        .filter(
            SharedWorkspaceMember.workspace_id == ws.id,
            SharedWorkspaceMember.user_id == payload.user_id,
        )
        .one_or_none()
    )
    if existing:
        if (
            existing.user_id == user.id
            and existing.role == "Admin"
            and payload.role != "Admin"
        ):
            admin_count = (
                db_session.query(func.count(SharedWorkspaceMember.id))
                .filter(
                    SharedWorkspaceMember.workspace_id == ws.id,
                    SharedWorkspaceMember.role == "Admin",
                )
                .scalar()
                or 0
            )
            if admin_count <= 1:
                raise HTTPException(
                    status_code=400, detail="Workspace must retain at least one Admin"
                )
        existing.role = payload.role
    else:
        db_session.add(
            SharedWorkspaceMember(
                workspace_id=ws.id,
                user_id=payload.user_id,
                role=payload.role,
            )
        )

    db_session.commit()
    db_session.refresh(ws)
    return _build_detail_snapshot(db_session, ws, "Admin")


@router.delete("/{workspace_id}/members/{member_user_id}")
def remove_workspace_member(
    workspace_id: UUID,
    member_user_id: UUID,
    user: User = Depends(require_permission(Permission.BASIC_ACCESS)),
    db_session: Session = Depends(get_session),
) -> WorkspaceDetailSnapshot:
    ws, _ = _require_workspace_membership(
        db_session, workspace_id, user, require_admin=True
    )

    target = (
        db_session.query(SharedWorkspaceMember)
        .filter(
            SharedWorkspaceMember.workspace_id == ws.id,
            SharedWorkspaceMember.user_id == member_user_id,
        )
        .one_or_none()
    )
    if target is None:
        raise HTTPException(status_code=404, detail="Member not found")

    if target.role == "Admin":
        admin_count = (
            db_session.query(func.count(SharedWorkspaceMember.id))
            .filter(
                SharedWorkspaceMember.workspace_id == ws.id,
                SharedWorkspaceMember.role == "Admin",
            )
            .scalar()
            or 0
        )
        if admin_count <= 1:
            raise HTTPException(
                status_code=400, detail="Cannot remove the only workspace Admin"
            )

    db_session.delete(target)
    db_session.commit()
    db_session.refresh(ws)
    return _build_detail_snapshot(db_session, ws, "Admin")


@router.post("/{workspace_id}/projects")
def create_workspace_project(
    workspace_id: UUID,
    payload: WorkspaceCreateProjectRequest,
    user: User = Depends(require_permission(Permission.BASIC_ACCESS)),
    db_session: Session = Depends(get_session),
) -> WorkspaceDetailSnapshot:
    ws, membership = _require_workspace_membership(db_session, workspace_id, user)
    if membership.role == "Viewer":
        raise HTTPException(
            status_code=403, detail="Viewers cannot create workspace projects"
        )

    proj_name = payload.name.strip()
    if not proj_name:
        raise HTTPException(status_code=400, detail="Project name cannot be empty")

    project = UserProject(
        name=proj_name,
        description=payload.description.strip() if payload.description else None,
        user_id=user.id,
        instructions="",
    )
    db_session.add(project)
    db_session.flush()

    db_session.add(
        SharedWorkspaceProject(
            workspace_id=ws.id,
            project_id=project.id,
            added_by_user_id=user.id,
        )
    )
    db_session.commit()
    db_session.refresh(ws)
    role: WorkspaceMemberRole = (
        membership.role
        if membership.role in ("Admin", "Collaborator", "Viewer")
        else "Collaborator"
    )
    return _build_detail_snapshot(db_session, ws, role)


@router.post("/{workspace_id}/chats")
def create_workspace_chat(
    workspace_id: UUID,
    payload: WorkspaceCreateChatRequest,
    user: User = Depends(require_permission(Permission.WRITE_CHAT)),
    db_session: Session = Depends(get_session),
) -> WorkspaceChatSnapshot:
    ws, membership = _require_workspace_membership(db_session, workspace_id, user)
    if membership.role == "Viewer":
        raise HTTPException(
            status_code=403, detail="Viewers cannot create workspace chats"
        )

    project_name: str | None = None
    if payload.project_id is not None:
        link = (
            db_session.query(SharedWorkspaceProject, UserProject)
            .join(UserProject, UserProject.id == SharedWorkspaceProject.project_id)
            .filter(
                SharedWorkspaceProject.workspace_id == ws.id,
                UserProject.id == payload.project_id,
            )
            .one_or_none()
        )
        if link is None:
            raise HTTPException(
                status_code=404, detail="Project is not linked to this workspace"
            )
        project_name = link[1].name

    chat_name = (payload.name or "").strip() or "New Chat"
    chat_session = ChatSession(
        user_id=user.id,
        persona_id=DEFAULT_PERSONA_ID,
        description=chat_name,
        project_id=payload.project_id,
        shared_status=ChatSessionSharedStatus.PUBLIC,
    )
    db_session.add(chat_session)
    db_session.flush()

    db_session.add(
        SharedWorkspaceChat(
            workspace_id=ws.id,
            chat_session_id=chat_session.id,
            added_by_user_id=user.id,
        )
    )
    db_session.commit()
    db_session.refresh(chat_session)

    return WorkspaceChatSnapshot(
        id=chat_session.id,
        name=chat_session.description or "New Chat",
        creator_name=_display_name_for_user(user),
        creator_email=user.email,
        project_id=chat_session.project_id,
        project_name=project_name,
        message_count=0,
        time_created=chat_session.time_created,
        time_updated=chat_session.time_updated,
    )


@router.delete("/{workspace_id}/chats/{chat_session_id}")
def delete_workspace_chat(
    workspace_id: UUID,
    chat_session_id: UUID,
    user: User = Depends(require_permission(Permission.BASIC_ACCESS)),
    db_session: Session = Depends(get_session),
) -> WorkspaceDetailSnapshot:
    ws, membership = _require_workspace_membership(db_session, workspace_id, user)
    link = (
        db_session.query(SharedWorkspaceChat)
        .filter(
            SharedWorkspaceChat.workspace_id == ws.id,
            SharedWorkspaceChat.chat_session_id == chat_session_id,
        )
        .one_or_none()
    )
    if link is None:
        raise HTTPException(status_code=404, detail="Workspace chat not found")

    chat_session = (
        db_session.query(ChatSession)
        .filter(ChatSession.id == chat_session_id)
        .one_or_none()
    )
    if (
        membership.role != "Admin"
        and (chat_session is None or chat_session.user_id != user.id)
    ):
        raise HTTPException(
            status_code=403,
            detail="Only the chat creator or a Workspace Admin can remove this chat",
        )

    db_session.delete(link)
    if chat_session is not None:
        chat_session.deleted = True
    db_session.commit()
    db_session.refresh(ws)
    role: WorkspaceMemberRole = (
        membership.role
        if membership.role in ("Admin", "Collaborator", "Viewer")
        else "Collaborator"
    )
    return _build_detail_snapshot(db_session, ws, role)
