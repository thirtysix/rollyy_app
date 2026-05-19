"""order.dispatched_at — timestamp robot transitioned to DISPATCHED

Revision ID: 0004_order_dispatched_at
Revises: 0003_spot_dispatch_metadata
Create Date: 2026-05-19

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0004_order_dispatched_at"
down_revision: Union[str, None] = "0003_spot_dispatch_metadata"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("orders") as batch:
        batch.add_column(sa.Column("dispatched_at", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("orders") as batch:
        batch.drop_column("dispatched_at")
