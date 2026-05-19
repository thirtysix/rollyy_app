import enum
import uuid
from datetime import datetime, timezone

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class _GenericUUID(sa.types.TypeDecorator):
    """UUID column that uses native UUID on PostgreSQL and CHAR(36) elsewhere."""

    impl = sa.types.CHAR
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            return dialect.type_descriptor(postgresql.UUID(as_uuid=True))
        return dialect.type_descriptor(sa.types.CHAR(36))

    def process_bind_param(self, value, dialect):
        if value is None:
            return value
        if dialect.name == "postgresql":
            return value
        return str(value)

    def process_result_value(self, value, dialect):
        if value is None:
            return value
        if not isinstance(value, uuid.UUID):
            return uuid.UUID(str(value))
        return value


class _GenericJSON(sa.types.TypeDecorator):
    impl = sa.types.JSON
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            return dialect.type_descriptor(postgresql.JSONB)
        return dialect.type_descriptor(sa.types.JSON())


class Base(DeclarativeBase):
    pass


class VehicleType(str, enum.Enum):
    SEDAN = "SEDAN"
    SUV = "SUV"
    TRUCK = "TRUCK"
    VAN = "VAN"
    MOTORCYCLE = "MOTORCYCLE"
    OTHER = "OTHER"


class OrderStatus(str, enum.Enum):
    REQUESTED = "REQUESTED"
    DISPATCHED = "DISPATCHED"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


class LedgerKind(str, enum.Enum):
    TOPUP = "TOPUP"
    CALL_DEBIT = "CALL_DEBIT"
    REFUND = "REFUND"
    ADJUSTMENT = "ADJUSTMENT"


def _now() -> datetime:
    # tz-aware UTC. SQLite drops tz on storage and returns naive datetimes; that's
    # fine — the frontend treats naive timestamps as UTC. PostgreSQL preserves tz.
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(_GenericUUID, primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(sa.String(320), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(sa.Text, nullable=False)
    vehicle_type: Mapped[VehicleType] = mapped_column(
        sa.Enum(VehicleType, name="vehicle_type"), nullable=False
    )
    vehicle_notes: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    balance_cents: Mapped[int] = mapped_column(sa.BigInteger, nullable=False, default=0)
    stripe_customer_id: Mapped[str | None] = mapped_column(sa.String(64), nullable=True)
    created_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), default=_now, onupdate=_now
    )

    orders: Mapped[list["Order"]] = relationship(back_populates="user")
    ledger_entries: Mapped[list["LedgerEntry"]] = relationship(back_populates="user")


class Spot(Base):
    __tablename__ = "spots"

    id: Mapped[str] = mapped_column(sa.String(32), primary_key=True)
    label: Mapped[str] = mapped_column(sa.String(255), nullable=False)
    location_name: Mapped[str | None] = mapped_column(sa.String(255), nullable=True)
    base_price_cents: Mapped[int] = mapped_column(sa.Integer, nullable=False)
    eta_minutes: Mapped[int] = mapped_column(sa.Integer, nullable=False, default=4)
    charger_power_kw: Mapped[int] = mapped_column(sa.Integer, nullable=False, default=11)
    active: Mapped[bool] = mapped_column(sa.Boolean, nullable=False, default=True)
    created_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True), default=_now)


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[uuid.UUID] = mapped_column(_GenericUUID, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        _GenericUUID, sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    spot_id: Mapped[str] = mapped_column(
        sa.String(32), sa.ForeignKey("spots.id"), nullable=False, index=True
    )
    price_cents: Mapped[int] = mapped_column(sa.Integer, nullable=False)
    status: Mapped[OrderStatus] = mapped_column(
        sa.Enum(OrderStatus, name="order_status"), nullable=False, default=OrderStatus.REQUESTED
    )
    vehicle_type: Mapped[str] = mapped_column(sa.String(32), nullable=False)
    vehicle_notes: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), default=_now, index=True
    )
    dispatched_at: Mapped[datetime | None] = mapped_column(
        sa.DateTime(timezone=True), nullable=True
    )
    completed_at: Mapped[datetime | None] = mapped_column(sa.DateTime(timezone=True), nullable=True)

    user: Mapped[User] = relationship(back_populates="orders")
    spot: Mapped[Spot] = relationship()


class LedgerEntry(Base):
    __tablename__ = "ledger_entries"

    id: Mapped[uuid.UUID] = mapped_column(_GenericUUID, primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        _GenericUUID, sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True
    )
    amount_cents: Mapped[int] = mapped_column(sa.BigInteger, nullable=False)
    kind: Mapped[LedgerKind] = mapped_column(sa.Enum(LedgerKind, name="ledger_kind"), nullable=False)
    order_id: Mapped[uuid.UUID | None] = mapped_column(
        _GenericUUID, sa.ForeignKey("orders.id"), nullable=True
    )
    stripe_payment_intent_id: Mapped[str | None] = mapped_column(
        sa.String(64), nullable=True, index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), default=_now, index=True
    )

    user: Mapped[User] = relationship(back_populates="ledger_entries")


class ProcessedStripeEvent(Base):
    __tablename__ = "processed_stripe_events"

    event_id: Mapped[str] = mapped_column(sa.String(128), primary_key=True)
    received_at: Mapped[datetime] = mapped_column(sa.DateTime(timezone=True), default=_now)
