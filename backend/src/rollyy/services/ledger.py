import uuid
from datetime import datetime, timezone

import sqlalchemy as sa
from sqlalchemy.ext.asyncio import AsyncSession

from ..db.models import LedgerEntry, LedgerKind, User


class InsufficientFundsError(Exception):
    def __init__(self, balance_cents: int, required_cents: int) -> None:
        super().__init__(
            f"Insufficient funds: balance={balance_cents} required={required_cents}"
        )
        self.balance_cents = balance_cents
        self.required_cents = required_cents


async def _lock_user(session: AsyncSession, user_id: uuid.UUID) -> User:
    """SELECT ... FOR UPDATE the user row; on SQLite this falls back to a plain select.

    The .with_for_update() call is a no-op on SQLite (single-writer) so the test suite
    still works.
    """
    stmt = sa.select(User).where(User.id == user_id).with_for_update()
    result = await session.execute(stmt)
    user = result.scalar_one_or_none()
    if user is None:
        raise LookupError(f"User {user_id} not found")
    return user


async def credit(
    session: AsyncSession,
    user_id: uuid.UUID,
    amount_cents: int,
    kind: LedgerKind,
    *,
    order_id: uuid.UUID | None = None,
    stripe_payment_intent_id: str | None = None,
) -> LedgerEntry:
    if amount_cents <= 0:
        raise ValueError("credit amount must be positive")
    user = await _lock_user(session, user_id)
    entry = LedgerEntry(
        user_id=user_id,
        amount_cents=amount_cents,
        kind=kind,
        order_id=order_id,
        stripe_payment_intent_id=stripe_payment_intent_id,
    )
    session.add(entry)
    user.balance_cents += amount_cents
    user.updated_at = datetime.now(timezone.utc)
    await session.flush()
    return entry


async def debit(
    session: AsyncSession,
    user_id: uuid.UUID,
    amount_cents: int,
    kind: LedgerKind,
    *,
    order_id: uuid.UUID | None = None,
) -> LedgerEntry:
    if amount_cents <= 0:
        raise ValueError("debit amount must be positive")
    user = await _lock_user(session, user_id)
    if user.balance_cents < amount_cents:
        raise InsufficientFundsError(user.balance_cents, amount_cents)
    entry = LedgerEntry(
        user_id=user_id,
        amount_cents=-amount_cents,
        kind=kind,
        order_id=order_id,
    )
    session.add(entry)
    user.balance_cents -= amount_cents
    user.updated_at = datetime.now(timezone.utc)
    await session.flush()
    return entry


async def recompute_balance(session: AsyncSession, user_id: uuid.UUID) -> int:
    """Repair helper: re-derive balance from the immutable ledger."""
    total = await session.scalar(
        sa.select(sa.func.coalesce(sa.func.sum(LedgerEntry.amount_cents), 0)).where(
            LedgerEntry.user_id == user_id
        )
    )
    user = await session.get(User, user_id)
    if user is None:
        raise LookupError(f"User {user_id} not found")
    user.balance_cents = int(total or 0)
    await session.flush()
    return user.balance_cents
