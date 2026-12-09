"""add llm_telemetry_event, insights_budget_cap, and insights_alert_rule

Revision ID: d4b2f8a1e730
Revises: c3a8d1f49e20
Create Date: 2026-12-09 18:45:00.000000

"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision = "d4b2f8a1e730"
down_revision = "c3a8d1f49e20"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "llm_telemetry_event",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column(
            "timestamp",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("chat_session_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("workflow_run_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("persona_id", sa.Integer(), nullable=True),
        sa.Column(
            "provider",
            sa.String(length=64),
            server_default="unknown",
            nullable=False,
        ),
        sa.Column(
            "model_name",
            sa.String(length=160),
            server_default="unknown",
            nullable=False,
        ),
        sa.Column("input_tokens", sa.Integer(), server_default="0", nullable=False),
        sa.Column("output_tokens", sa.Integer(), server_default="0", nullable=False),
        sa.Column("cached_tokens", sa.Integer(), server_default="0", nullable=False),
        sa.Column("cost_usd", sa.Float(), server_default="0.0", nullable=False),
        sa.Column("ttft_ms", sa.Integer(), nullable=True),
        sa.Column("latency_ms", sa.Integer(), nullable=True),
        sa.Column(
            "status", sa.String(length=16), server_default="ok", nullable=False
        ),
        sa.Column("error_category", sa.String(length=32), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column("citation_count", sa.Integer(), server_default="0", nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["user.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(
            ["chat_session_id"], ["chat_session.id"], ondelete="SET NULL"
        ),
        sa.ForeignKeyConstraint(
            ["workflow_run_id"], ["agent_workflow_run.id"], ondelete="SET NULL"
        ),
        sa.ForeignKeyConstraint(
            ["persona_id"], ["persona.id"], ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_llm_telemetry_timestamp",
        "llm_telemetry_event",
        [sa.desc("timestamp")],
        unique=False,
    )
    op.create_index(
        "ix_llm_telemetry_user_time",
        "llm_telemetry_event",
        ["user_id", sa.desc("timestamp")],
        unique=False,
    )
    op.create_index(
        "ix_llm_telemetry_model_status",
        "llm_telemetry_event",
        ["model_name", "status"],
        unique=False,
    )

    op.create_table(
        "insights_budget_cap",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("scope_type", sa.String(length=24), nullable=False),
        sa.Column("scope_key", sa.String(length=160), nullable=False),
        sa.Column("scope_label", sa.String(length=160), nullable=False),
        sa.Column("monthly_limit_usd", sa.Float(), nullable=False),
        sa.Column("monthly_token_limit", sa.Integer(), nullable=True),
        sa.Column(
            "soft_threshold_pct", sa.Integer(), server_default="80", nullable=False
        ),
        sa.Column(
            "hard_stop", sa.Boolean(), server_default="false", nullable=False
        ),
        sa.Column("enabled", sa.Boolean(), server_default="true", nullable=False),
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
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "insights_alert_rule",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("metric", sa.String(length=48), nullable=False),
        sa.Column(
            "operator", sa.String(length=16), server_default="gte", nullable=False
        ),
        sa.Column("threshold", sa.Float(), nullable=False),
        sa.Column(
            "window_minutes", sa.Integer(), server_default="60", nullable=False
        ),
        sa.Column(
            "channel", sa.String(length=24), server_default="in_app", nullable=False
        ),
        sa.Column("target", sa.String(length=256), server_default="", nullable=False),
        sa.Column("enabled", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("last_triggered_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )


def downgrade() -> None:
    op.drop_table("insights_alert_rule")
    op.drop_table("insights_budget_cap")
    op.drop_index("ix_llm_telemetry_model_status", table_name="llm_telemetry_event")
    op.drop_index("ix_llm_telemetry_user_time", table_name="llm_telemetry_event")
    op.drop_index("ix_llm_telemetry_timestamp", table_name="llm_telemetry_event")
    op.drop_table("llm_telemetry_event")
