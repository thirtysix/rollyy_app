"""vehicles table + charger_port_type + backfill from User.vehicle_*

Revision ID: 0005_vehicles_and_charger_port
Revises: 0004_order_dispatched_at
Create Date: 2026-05-19

Refactors a single-vehicle-per-user model into a vehicles table where each user
can have multiple. Snapshots the vehicle on the order so historic data is stable.

"""
from typing import Sequence, Union
import uuid
from datetime import datetime, timezone

import sqlalchemy as sa
from alembic import op

from rollyy.db.models import _GenericUUID

revision: str = "0005_vehicles_and_charger_port"
down_revision: Union[str, None] = "0004_order_dispatched_at"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. New vehicles table
    op.create_table(
        "vehicles",
        sa.Column("id", _GenericUUID(), primary_key=True),
        sa.Column(
            "user_id",
            _GenericUUID(),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
            index=True,
        ),
        sa.Column("name", sa.String(64), nullable=False),
        sa.Column(
            "vehicle_type",
            sa.Enum("SEDAN", "SUV", "TRUCK", "VAN", "MOTORCYCLE", "OTHER", name="vehicle_type"),
            nullable=False,
        ),
        sa.Column(
            "charger_port_type",
            sa.Enum(
                "NACS", "CCS", "J1772", "CHADEMO", "TYPE_2", "GBT",
                name="charger_port_type",
            ),
            nullable=False,
        ),
        sa.Column("color", sa.String(32), nullable=True),
        sa.Column("notes", sa.Text, nullable=True),
        sa.Column("is_default", sa.Boolean, nullable=False, server_default=sa.false()),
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

    # 2. Backfill: one default vehicle per existing user from their User.vehicle_*
    bind = op.get_bind()
    users_table = sa.table(
        "users",
        sa.column("id", _GenericUUID()),
        sa.column("vehicle_type", sa.String),
        sa.column("vehicle_notes", sa.String),
    )
    rows = bind.execute(
        sa.select(users_table.c.id, users_table.c.vehicle_type, users_table.c.vehicle_notes)
    ).fetchall()

    vehicles_table = sa.table(
        "vehicles",
        sa.column("id", _GenericUUID()),
        sa.column("user_id", _GenericUUID()),
        sa.column("name", sa.String),
        sa.column("vehicle_type", sa.String),
        sa.column("charger_port_type", sa.String),
        sa.column("notes", sa.String),
        sa.column("is_default", sa.Boolean),
        sa.column("created_at", sa.DateTime),
        sa.column("updated_at", sa.DateTime),
    )
    now = datetime.now(timezone.utc)
    for uid, vtype, vnotes in rows:
        bind.execute(
            vehicles_table.insert().values(
                id=uuid.uuid4(),
                user_id=uid,
                name="My EV",
                vehicle_type=vtype or "SEDAN",
                charger_port_type="NACS",  # Most common default in NA today
                notes=vnotes,
                is_default=True,
                created_at=now,
                updated_at=now,
            )
        )

    # 3. Add columns to orders for the new fields + snapshot
    with op.batch_alter_table("orders") as batch:
        batch.add_column(
            sa.Column(
                "vehicle_id",
                _GenericUUID(),
                sa.ForeignKey("vehicles.id", name="fk_orders_vehicle_id"),
                nullable=True,
            )
        )
        batch.add_column(sa.Column("vehicle_name", sa.String(64), nullable=True))
        batch.add_column(sa.Column("charger_port_type", sa.String(16), nullable=True))

    # 4. Drop the old vehicle columns from users
    with op.batch_alter_table("users") as batch:
        batch.drop_column("vehicle_notes")
        batch.drop_column("vehicle_type")


def downgrade() -> None:
    with op.batch_alter_table("users") as batch:
        batch.add_column(
            sa.Column(
                "vehicle_type",
                sa.Enum(
                    "SEDAN", "SUV", "TRUCK", "VAN", "MOTORCYCLE", "OTHER", name="vehicle_type"
                ),
                nullable=True,
            )
        )
        batch.add_column(sa.Column("vehicle_notes", sa.Text, nullable=True))
    with op.batch_alter_table("orders") as batch:
        batch.drop_column("charger_port_type")
        batch.drop_column("vehicle_name")
        batch.drop_column("vehicle_id")
    op.drop_table("vehicles")
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        sa.Enum(name="charger_port_type").drop(bind, checkfirst=True)
