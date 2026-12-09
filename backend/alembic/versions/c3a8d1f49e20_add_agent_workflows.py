"""add agent_workflow and agent_workflow_run tables

Revision ID: c3a8d1f49e20
Revises: b9f4e2a17c3d
Create Date: 2026-12-09 17:10:00.000000

"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = "c3a8d1f49e20"
down_revision = "b9f4e2a17c3d"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "agent_workflow",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("persona_id", sa.Integer(), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column(
            "mode",
            sa.String(length=32),
            server_default="simple",
            nullable=False,
        ),
        sa.Column(
            "task_prompt",
            sa.Text(),
            server_default="",
            nullable=False,
        ),
        sa.Column(
            "steps_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=True,
        ),
        sa.Column(
            "review_before_acting",
            sa.Boolean(),
            server_default="false",
            nullable=False,
        ),
        sa.Column(
            "schedule_enabled",
            sa.Boolean(),
            server_default="false",
            nullable=False,
        ),
        sa.Column(
            "schedule_frequency",
            sa.String(length=32),
            server_default="weekdays",
            nullable=False,
        ),
        sa.Column(
            "schedule_hour",
            sa.Integer(),
            server_default="8",
            nullable=False,
        ),
        sa.Column(
            "schedule_minute",
            sa.Integer(),
            server_default="0",
            nullable=False,
        ),
        sa.Column(
            "schedule_weekdays",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=True,
        ),
        sa.Column("schedule_day_of_month", sa.Integer(), nullable=True),
        sa.Column("schedule_interval_minutes", sa.Integer(), nullable=True),
        sa.Column("schedule_cron", sa.String(length=128), nullable=True),
        sa.Column(
            "schedule_timezone",
            sa.String(length=64),
            server_default="UTC",
            nullable=False,
        ),
        sa.Column("next_run_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "trigger_on_new_docs",
            sa.Boolean(),
            server_default="false",
            nullable=False,
        ),
        sa.Column(
            "new_docs_config",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=True,
        ),
        sa.Column("catalog_template_id", sa.String(length=128), nullable=True),
        sa.Column("last_run_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["persona_id"], ["persona.id"], ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(["user_id"], ["user.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("persona_id", name="uq_agent_workflow_persona_id"),
    )
    op.create_index(
        "ix_agent_workflow_due",
        "agent_workflow",
        ["schedule_enabled", "next_run_at"],
    )

    op.create_table(
        "agent_workflow_run",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("workflow_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("persona_id", sa.Integer(), nullable=False),
        sa.Column(
            "triggered_by_user_id",
            postgresql.UUID(as_uuid=True),
            nullable=True,
        ),
        sa.Column(
            "chat_session_id",
            postgresql.UUID(as_uuid=True),
            nullable=True,
        ),
        sa.Column(
            "trigger_source",
            sa.String(length=32),
            server_default="manual",
            nullable=False,
        ),
        sa.Column(
            "status",
            sa.String(length=32),
            server_default="queued",
            nullable=False,
        ),
        sa.Column("resolved_prompt", sa.Text(), nullable=True),
        sa.Column("draft_output", sa.Text(), nullable=True),
        sa.Column(
            "step_trace",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=True,
        ),
        sa.Column("summary", sa.Text(), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column(
            "started_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(
            ["chat_session_id"], ["chat_session.id"], ondelete="SET NULL"
        ),
        sa.ForeignKeyConstraint(
            ["persona_id"], ["persona.id"], ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["triggered_by_user_id"], ["user.id"], ondelete="SET NULL"
        ),
        sa.ForeignKeyConstraint(
            ["workflow_id"], ["agent_workflow.id"], ondelete="CASCADE"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_agent_workflow_run_persona_started",
        "agent_workflow_run",
        ["persona_id", sa.text("started_at DESC")],
    )
    op.create_index(
        "ix_agent_workflow_run_workflow_started",
        "agent_workflow_run",
        ["workflow_id", sa.text("started_at DESC")],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_agent_workflow_run_workflow_started", table_name="agent_workflow_run"
    )
    op.drop_index(
        "ix_agent_workflow_run_persona_started", table_name="agent_workflow_run"
    )
    op.drop_table("agent_workflow_run")
    op.drop_index("ix_agent_workflow_due", table_name="agent_workflow")
    op.drop_table("agent_workflow")
