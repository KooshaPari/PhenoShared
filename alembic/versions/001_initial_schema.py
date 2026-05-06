"""Initial schema - Event, Workflow, PolicyBundle, Ledger

Revision ID: 001
Revises:
Create Date: 2026-05-05

"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = "001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create events table
    op.create_table(
        "events",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column(
            "event_id", postgresql.UUID(as_uuid=True), unique=True, nullable=False
        ),
        sa.Column("event_type", sa.String(100), nullable=False, index=True),
        sa.Column(
            "trace_id", postgresql.UUID(as_uuid=True), nullable=False, index=True
        ),
        sa.Column(
            "workflow_id", postgresql.UUID(as_uuid=True), nullable=True, index=True
        ),
        sa.Column("task_id", postgresql.UUID(as_uuid=True), nullable=True, index=True),
        sa.Column("policy_bundle_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("payload", postgresql.JSONB(), nullable=False, default={}),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )
    op.create_index(
        "ix_events_workflow_created", "events", ["workflow_id", "created_at"]
    )

    # Create audit_checkpoints table
    op.create_table(
        "audit_checkpoints",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("batch_id", sa.String(50), nullable=False),
        sa.Column("event_id_start", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("event_id_end", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("checksum", sa.String(64), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )

    # Create money_intents table
    op.create_table(
        "money_intents",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "workflow_id", postgresql.UUID(as_uuid=True), nullable=False, index=True
        ),
        sa.Column("amount_cents", sa.BigInteger(), nullable=False),
        sa.Column("currency", sa.String(3), default="USD"),
        sa.Column("merchant_scope", sa.String(200), nullable=True),
        sa.Column("category", sa.String(50), nullable=True),
        sa.Column("ttl_seconds", sa.Integer(), default=3600),
        sa.Column("status", sa.String(20), nullable=False, default="CREATED"),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
    )

    # Create authorization_decisions table
    op.create_table(
        "authorization_decisions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "money_intent_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("money_intents.id"),
            nullable=False,
        ),
        sa.Column("decision", sa.String(10), nullable=False),
        sa.Column("reason_code", sa.String(50), nullable=True),
        sa.Column("approved_by", sa.String(50), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )

    # Create ledger_entries table
    op.create_table(
        "ledger_entries",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "workflow_id", postgresql.UUID(as_uuid=True), nullable=True, index=True
        ),
        sa.Column("entry_type", sa.String(20), nullable=False),
        sa.Column("amount_cents", sa.BigInteger(), nullable=False),
        sa.Column("currency", sa.String(3), default="USD"),
        sa.Column("account_from", sa.String(100), nullable=True),
        sa.Column("account_to", sa.String(100), nullable=True),
        sa.Column("external_ref", sa.String(200), nullable=True),
        sa.Column("policy_bundle_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )
    op.create_index(
        "ix_ledger_workflow", "ledger_entries", ["workflow_id", "created_at"]
    )

    # Create policy_bundles table
    op.create_table(
        "policy_bundles",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("version", sa.String(20), nullable=False),
        sa.Column("rules", postgresql.JSONB(), nullable=False, default=[]),
        sa.Column("tool_allowlists", postgresql.JSONB(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.UniqueConstraint("version", name="uq_policy_version"),
    )

    # Create workflows table
    op.create_table(
        "workflows",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("objective", sa.Text(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False, default="PENDING"),
        sa.Column("budget_allocated", sa.BigInteger(), default=0),
        sa.Column("budget_spent", sa.BigInteger(), default=0),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
            onupdate=sa.func.now(),
        ),
    )


def downgrade() -> None:
    op.drop_table("workflows")
    op.drop_table("policy_bundles")
    op.drop_table("ledger_entries")
    op.drop_table("authorization_decisions")
    op.drop_table("money_intents")
    op.drop_table("audit_checkpoints")
    op.drop_table("events")
