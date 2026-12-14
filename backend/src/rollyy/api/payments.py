import uuid

import sqlalchemy as sa
from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from ..auth.dependencies import get_current_user
from ..config import get_settings
from ..database import get_session
from ..db.models import LedgerEntry, LedgerKind, ProcessedStripeEvent, User
from ..schemas.payments import CreateIntentIn, CreateIntentOut
from ..services import stripe_client
from ..services.ledger import credit

router = APIRouter(prefix="/payments", tags=["payments"])


@router.post("/create-intent", response_model=CreateIntentOut)
async def create_intent(
    body: CreateIntentIn,
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session),
) -> CreateIntentOut:
    settings = get_settings()

    if not user.stripe_customer_id:
        user.stripe_customer_id = stripe_client.create_customer(
            email=user.email, metadata={"user_id": str(user.id)}
        )
        await session.commit()

    intent = stripe_client.create_payment_intent(
        amount_cents=body.amount_cents,
        customer_id=user.stripe_customer_id,
        user_id=str(user.id),
        save_card=body.save_card,
    )
    return CreateIntentOut(
        client_secret=intent["client_secret"],
        publishable_key=settings.STRIPE_PUBLISHABLE_KEY,
        amount_cents=body.amount_cents,
        currency=settings.CURRENCY,
    )


@router.post("/webhook", status_code=status.HTTP_200_OK)
async def webhook(
    request: Request,
    stripe_signature: str | None = Header(default=None, alias="Stripe-Signature"),
    session: AsyncSession = Depends(get_session),
) -> dict:
    if not get_settings().stripe_webhook_configured:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "Stripe webhook is not configured"
        )
    if stripe_signature is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Missing Stripe-Signature header")

    payload = await request.body()
    try:
        event = stripe_client.verify_webhook(payload, stripe_signature)
    except Exception as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Invalid webhook: {exc}") from exc

    event_id = event["id"]

    # Idempotency: short-circuit if we've already processed this event.
    existing = await session.get(ProcessedStripeEvent, event_id)
    if existing is not None:
        return {"received": True, "duplicate": True}

    event_type = event["type"]

    if event_type == "payment_intent.succeeded":
        intent = event["data"]["object"]
        amount = int(intent["amount_received"])
        metadata = intent.get("metadata") or {}
        user_id_str = metadata.get("user_id")
        if not user_id_str:
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST,
                "PaymentIntent missing user_id metadata",
            )
        try:
            user_id = uuid.UUID(user_id_str)
        except ValueError as exc:
            raise HTTPException(
                status.HTTP_400_BAD_REQUEST, "Invalid user_id metadata"
            ) from exc

        # Belt-and-suspenders: also check we never credited this intent before.
        already_credited = await session.scalar(
            sa.select(sa.func.count(LedgerEntry.id)).where(
                LedgerEntry.stripe_payment_intent_id == intent["id"]
            )
        )
        if not already_credited:
            await credit(
                session,
                user_id,
                amount,
                LedgerKind.TOPUP,
                stripe_payment_intent_id=intent["id"],
            )

        # Mark the user's card as saved if this intent stored it for off-session use.
        if metadata.get("save_card") == "true" or intent.get("setup_future_usage") == "off_session":
            from ..db.models import User as _User
            u = await session.get(_User, user_id)
            if u is not None and not u.auto_topup_card_saved:
                u.auto_topup_card_saved = True

    # Record the event atomically with the credit (same transaction).
    session.add(ProcessedStripeEvent(event_id=event_id))
    await session.commit()
    return {"received": True}
