"""seed demo spots

Revision ID: 0002_seed_spots
Revises: 0001_init
Create Date: 2026-05-18

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0002_seed_spots"
down_revision: Union[str, None] = "0001_init"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


DEMO_SPOTS = [
    ("A-12", "Lot A, Row 1, Spot 12", 500),
    ("A-13", "Lot A, Row 1, Spot 13", 500),
    ("B-03", "Lot B, Row 0, Spot 3", 750),
    ("B-04", "Lot B, Row 0, Spot 4", 750),
    ("C-21", "Lot C, Premium, Spot 21", 1200),
]


def upgrade() -> None:
    spots = sa.table(
        "spots",
        sa.column("id", sa.String),
        sa.column("label", sa.String),
        sa.column("base_price_cents", sa.Integer),
        sa.column("active", sa.Boolean),
    )
    op.bulk_insert(
        spots,
        [
            {"id": sid, "label": label, "base_price_cents": price, "active": True}
            for sid, label, price in DEMO_SPOTS
        ],
    )


def downgrade() -> None:
    bind = op.get_bind()
    bind.execute(
        sa.text("DELETE FROM spots WHERE id IN :ids").bindparams(
            sa.bindparam("ids", expanding=True, value=[s[0] for s in DEMO_SPOTS])
        )
    )
