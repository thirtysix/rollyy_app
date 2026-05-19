"""battery_kwh + target_charge_percent on vehicles; SOC + robot_name snapshots on orders

Revision ID: 0006_battery_aware_and_robot_name
Revises: 0005_vehicles_and_charger_port
Create Date: 2026-05-19

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0006_battery_aware_and_robot_name"
down_revision: Union[str, None] = "0005_vehicles_and_charger_port"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("vehicles") as batch:
        batch.add_column(sa.Column("battery_kwh", sa.Integer, nullable=True))
        batch.add_column(
            sa.Column(
                "target_charge_percent",
                sa.Integer,
                nullable=False,
                server_default="80",
            )
        )

    with op.batch_alter_table("orders") as batch:
        batch.add_column(sa.Column("battery_kwh", sa.Integer, nullable=True))
        batch.add_column(sa.Column("starting_battery_percent", sa.Integer, nullable=True))
        batch.add_column(sa.Column("target_charge_percent", sa.Integer, nullable=True))
        batch.add_column(sa.Column("robot_name", sa.String(32), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("orders") as batch:
        batch.drop_column("robot_name")
        batch.drop_column("target_charge_percent")
        batch.drop_column("starting_battery_percent")
        batch.drop_column("battery_kwh")
    with op.batch_alter_table("vehicles") as batch:
        batch.drop_column("target_charge_percent")
        batch.drop_column("battery_kwh")
