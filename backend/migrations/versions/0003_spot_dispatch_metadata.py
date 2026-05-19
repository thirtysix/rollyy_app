"""spot dispatch metadata (location_name, eta_minutes, charger_power_kw)

Revision ID: 0003_spot_dispatch_metadata
Revises: 0002_seed_spots
Create Date: 2026-05-18

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0003_spot_dispatch_metadata"
down_revision: Union[str, None] = "0002_seed_spots"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


# (id, location_name, eta_minutes, charger_power_kw)
SPOT_META = [
    ("A-12", "SoMa Garage · Level 1", 3, 11),
    ("A-13", "SoMa Garage · Level 1", 3, 11),
    ("B-03", "Mission Bay Lot · Section B", 5, 22),
    ("B-04", "Mission Bay Lot · Section B", 5, 22),
    ("C-21", "Embarcadero Premium · Level C", 2, 50),
]


def upgrade() -> None:
    with op.batch_alter_table("spots") as batch:
        batch.add_column(sa.Column("location_name", sa.String(255), nullable=True))
        batch.add_column(
            sa.Column("eta_minutes", sa.Integer, nullable=False, server_default="4")
        )
        batch.add_column(
            sa.Column(
                "charger_power_kw", sa.Integer, nullable=False, server_default="11"
            )
        )

    spots = sa.table(
        "spots",
        sa.column("id", sa.String),
        sa.column("location_name", sa.String),
        sa.column("eta_minutes", sa.Integer),
        sa.column("charger_power_kw", sa.Integer),
    )
    bind = op.get_bind()
    for sid, location, eta, kw in SPOT_META:
        bind.execute(
            spots.update()
            .where(spots.c.id == sid)
            .values(location_name=location, eta_minutes=eta, charger_power_kw=kw)
        )


def downgrade() -> None:
    with op.batch_alter_table("spots") as batch:
        batch.drop_column("charger_power_kw")
        batch.drop_column("eta_minutes")
        batch.drop_column("location_name")
