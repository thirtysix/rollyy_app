"""init schema

Revision ID: 0001_init
Revises:
Create Date: 2026-05-18

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

from rollyy.db.models import _GenericUUID

revision: str = "0001_init"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", _GenericUUID(), primary_key=True),
        sa.Column("email", sa.String(320), nullable=False, unique=True, index=True),
        sa.Column("password_hash", sa.Text, nullable=False),
        sa.Column(
            "vehicle_type",
            sa.Enum(
                "SEDAN", "SUV", "TRUCK", "VAN", "MOTORCYCLE", "OTHER", name="vehicle_type"
            ),
            nullable=False,
        ),
        sa.Column("vehicle_notes", sa.Text, nullable=True),
        sa.Column("balance_cents", sa.BigInteger, nullable=False, server_default="0"),
        sa.Column("stripe_customer_id", sa.String(64), nullable=True),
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
        ),
    )

    op.create_table(
        "spots",
        sa.Column("id", sa.String(32), primary_key=True),
        sa.Column("label", sa.String(255), nullable=False),
        sa.Column("base_price_cents", sa.Integer, nullable=False),
        sa.Column("active", sa.Boolean, nullable=False, server_default=sa.true()),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )

    op.create_table(
        "orders",
        sa.Column("id", _GenericUUID(), primary_key=True),
        sa.Column(
            "user_id",
            _GenericUUID(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
        sa.Column(
            "spot_id",
            sa.String(32),
            sa.ForeignKey("spots.id"),
            nullable=False,
            index=True,
        ),
        sa.Column("price_cents", sa.Integer, nullable=False),
        sa.Column(
            "status",
            sa.Enum(
                "REQUESTED", "DISPATCHED", "COMPLETED", "CANCELLED", name="order_status"
            ),
            nullable=False,
            server_default="REQUESTED",
        ),
        sa.Column("vehicle_type", sa.String(32), nullable=False),
        sa.Column("vehicle_notes", sa.Text, nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
            index=True,
        ),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
    )

    op.create_table(
        "ledger_entries",
        sa.Column("id", _GenericUUID(), primary_key=True),
        sa.Column(
            "user_id",
            _GenericUUID(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
        sa.Column("amount_cents", sa.BigInteger, nullable=False),
        sa.Column(
            "kind",
            sa.Enum("TOPUP", "CALL_DEBIT", "REFUND", "ADJUSTMENT", name="ledger_kind"),
            nullable=False,
        ),
        sa.Column(
            "order_id",
            _GenericUUID(),
            sa.ForeignKey("orders.id"),
            nullable=True,
        ),
        sa.Column("stripe_payment_intent_id", sa.String(64), nullable=True, index=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
            index=True,
        ),
    )

    op.create_table(
        "processed_stripe_events",
        sa.Column("event_id", sa.String(128), primary_key=True),
        sa.Column(
            "received_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )


def downgrade() -> None:
    op.drop_table("processed_stripe_events")
    op.drop_table("ledger_entries")
    op.drop_table("orders")
    op.drop_table("spots")
    op.drop_table("users")
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        sa.Enum(name="ledger_kind").drop(bind, checkfirst=True)
        sa.Enum(name="order_status").drop(bind, checkfirst=True)
        sa.Enum(name="vehicle_type").drop(bind, checkfirst=True)
