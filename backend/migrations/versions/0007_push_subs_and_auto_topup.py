"""push_subscriptions table + auto_topup_* fields on users

Revision ID: 0007_push_subs_and_auto_topup
Revises: 0006_battery_aware_and_robot_name
Create Date: 2026-05-19

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

from rollyy.db.models import _GenericUUID

revision: str = "0007_push_subs_and_auto_topup"
down_revision: Union[str, None] = "0006_battery_aware_and_robot_name"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.add_column(
            sa.Column("auto_topup_enabled", sa.Boolean, nullable=False, server_default=sa.false())
        )
        batch.add_column(
            sa.Column(
                "auto_topup_threshold_cents",
                sa.Integer,
                nullable=False,
                server_default="500",
            )
        )
        batch.add_column(
            sa.Column(
                "auto_topup_amount_cents",
                sa.Integer,
                nullable=False,
                server_default="2500",
            )
        )
        batch.add_column(
            sa.Column(
                "auto_topup_card_saved",
                sa.Boolean,
                nullable=False,
                server_default=sa.false(),
            )
        )
        batch.add_column(
            sa.Column("last_auto_topup_at", sa.DateTime(timezone=True), nullable=True)
        )

    op.create_table(
        "push_subscriptions",
        sa.Column("id", _GenericUUID(), primary_key=True),
        sa.Column(
            "user_id",
            _GenericUUID(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
        sa.Column("endpoint", sa.Text, nullable=False, unique=True),
        sa.Column("p256dh", sa.Text, nullable=False),
        sa.Column("auth", sa.Text, nullable=False),
        sa.Column("user_agent", sa.String(255), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )


def downgrade() -> None:
    op.drop_table("push_subscriptions")
    with op.batch_alter_table("users") as batch:
        batch.drop_column("last_auto_topup_at")
        batch.drop_column("auto_topup_card_saved")
        batch.drop_column("auto_topup_amount_cents")
        batch.drop_column("auto_topup_threshold_cents")
        batch.drop_column("auto_topup_enabled")
