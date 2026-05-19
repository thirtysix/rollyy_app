import stripe

from ..config import get_settings


def _configure() -> None:
    stripe.api_key = get_settings().STRIPE_SECRET_KEY


def create_customer(email: str, metadata: dict | None = None) -> str:
    _configure()
    customer = stripe.Customer.create(email=email, metadata=metadata or {})
    return customer.id


def create_payment_intent(
    *, amount_cents: int, customer_id: str, user_id: str
) -> dict:
    _configure()
    settings = get_settings()
    intent = stripe.PaymentIntent.create(
        amount=amount_cents,
        currency=settings.CURRENCY,
        customer=customer_id,
        automatic_payment_methods={"enabled": True},
        metadata={"user_id": user_id},
    )
    return {"id": intent.id, "client_secret": intent.client_secret}


def verify_webhook(payload: bytes, signature: str) -> dict:
    _configure()
    settings = get_settings()
    return stripe.Webhook.construct_event(
        payload, signature, settings.STRIPE_WEBHOOK_SECRET
    )
