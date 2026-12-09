"""add brain_event, brain_settings, and brain_nightly_run tables

Revision ID: e5c3a9b2f841
Revises: d4b2f8a1e730
Create Date: 2026-12-09 19:10:00.000000

"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = "e5c3a9b2f841"
down_revision = "d4b2f8a1e730"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "brain_event",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column(
            "timestamp",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("scope", sa.String(length=16), nullable=False),
        sa.Column("event_type", sa.String(length=24), nullable=False),
        sa.Column(
            "kind",
            sa.String(length=48),
            server_default="Workspace Note",
            nullable=False,
        ),
        sa.Column(
            "source", sa.String(length=32), server_default="Chat", nullable=False
        ),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("project_id", sa.Integer(), nullable=True),
        sa.Column("chat_session_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("hit_count", sa.Integer(), server_default="0", nullable=False),
        sa.Column("context_tokens", sa.Integer(), server_default="0", nullable=False),
        sa.Column(
            "synthesis_tokens", sa.Integer(), server_default="0", nullable=False
        ),
        sa.Column("cost_usd", sa.Float(), server_default="0.0", nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["user.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(
            ["project_id"], ["user_project.id"], ondelete="SET NULL"
        ),
        sa.ForeignKeyConstraint(
            ["chat_session_id"], ["chat_session.id"], ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_brain_event_scope_ts",
        "brain_event",
        ["scope", sa.desc("timestamp")],
        unique=False,
    )
    op.create_index(
        "ix_brain_event_project_ts",
        "brain_event",
        ["project_id", sa.desc("timestamp")],
        unique=False,
    )
    op.create_index(
        "ix_brain_event_user_ts",
        "brain_event",
        ["user_id", sa.desc("timestamp")],
        unique=False,
    )

    op.create_table(
        "brain_settings",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column(
            "user_brain_enabled",
            sa.Boolean(),
            server_default="true",
            nullable=False,
        ),
        sa.Column(
            "auto_capture_facts",
            sa.Boolean(),
            server_default="true",
            nullable=False,
        ),
        sa.Column(
            "preinject_persona_context",
            sa.Boolean(),
            server_default="true",
            nullable=False,
        ),
        sa.Column(
            "project_cross_sync",
            sa.Boolean(),
            server_default="true",
            nullable=False,
        ),
        sa.Column(
            "nightly_pass_enabled",
            sa.Boolean(),
            server_default="true",
            nullable=False,
        ),
        sa.Column(
            "memory_decay_enabled",
            sa.Boolean(),
            server_default="false",
            nullable=False,
        ),
        sa.Column(
            "dreaming_grace_period_days",
            sa.Integer(),
            server_default="3",
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "brain_nightly_run",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column(
            "started_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "mode", sa.String(length=16), server_default="nightly", nullable=False
        ),
        sa.Column(
            "status", sa.String(length=16), server_default="done", nullable=False
        ),
        sa.Column(
            "users_processed", sa.Integer(), server_default="0", nullable=False
        ),
        sa.Column(
            "pages_rewritten", sa.Integer(), server_default="0", nullable=False
        ),
        sa.Column("pages_merged", sa.Integer(), server_default="0", nullable=False),
        sa.Column("pages_added", sa.Integer(), server_default="0", nullable=False),
        sa.Column("pages_archived", sa.Integer(), server_default="0", nullable=False),
        sa.Column("tokens_used", sa.Integer(), server_default="0", nullable=False),
        sa.Column("cost_usd", sa.Float(), server_default="0.0", nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )


def downgrade() -> None:
    op.drop_table("brain_nightly_run")
    op.drop_table("brain_settings")
    op.drop_index("ix_brain_event_user_ts", table_name="brain_event")
    op.drop_index("ix_brain_event_project_ts", table_name="brain_event")
    op.drop_index("ix_brain_event_scope_ts", table_name="brain_event")
    op.drop_table("brain_event")
