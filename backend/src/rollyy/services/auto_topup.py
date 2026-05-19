"""
Auto top-up: when a user's balance drops below their threshold after a debit,
charge their saved card off-session via Stripe. The Stripe webhook for the
resulting payment_intent.succeeded credits the balance through the existing
ledger flow.

We're best-effort: failures don't propagate into the calling code path (the
order has already been placed). The Stripe call is also gated by a 60s
cooldown so consecutive rapid debits don't fire multiple top-ups.
"""
from __future__ import annotations

import logging
import uuid
from datetime import datetime, timedelta, timezone

import sqlalchemy as sa
import stripe
from sqlalchemy.ext.asyncio import AsyncSession

from ..db.models import User
from . import stripe_client

log = logging.getLogger("rollyy.auto_topup")

_COOLDOWN = timedelta(seconds=60)


async def maybe_charge(session: AsyncSession, user_id: uuid.UUID) -> bool:
    """Trigger a Stripe off-session PaymentIntent if needed. Returns True if attempted."""
    user = await session.get(User, user_id)
    if user is None:
        return False
    if not user.auto_topup_enabled or not user.auto_topup_card_saved:
        return False
    if user.balance_cents >= user.auto_topup_threshold_cents:
        return False
    if not user.stripe_customer_id:
        return False
    now = datetime.now(timezone.utc)
    if user.last_auto_topup_at and now - user.last_auto_topup_at < _COOLDOWN:
        return False

    # Mark the attempt timestamp first so concurrent debits don't double-fire.
    user.last_auto_topup_at = now
    await session.commit()

    try:
        stripe_client._configure()
        stripe.PaymentIntent.create(
            amount=user.auto_topup_amount_cents,
            currency=stripe_client.get_settings().CURRENCY,
            customer=user.stripe_customer_id,
            off_session=True,
            confirm=True,
            metadata={"user_id": str(user_id), "auto_topup": "true"},
            description=f"Rollyy auto top-up (balance ${user.balance_cents/100:.2f} < threshold)",
        )
        log.info("auto top-up created for user=%s amount=%d", user_id, user.auto_topup_amount_cents)
        return True
    except stripe.error.CardError as exc:
        log.warning("auto top-up card error for user=%s: %s", user_id, exc.user_message)
    except Exception as exc:
        log.warning("auto top-up failed for user=%s: %s", user_id, exc)
    return False
