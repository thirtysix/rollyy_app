"""
Web Push helper. Manages VAPID keys and fan-out to a user's subscriptions.

In dev, if ROLLYY_VAPID_PUBLIC_KEY / PRIVATE_KEY env vars are blank, we generate
ephemeral P-256 keys per process and cache them in module-level globals. This is
fine for local testing — subscriptions just die when uvicorn restarts. For
production, run print_new_vapid_keys() once and paste the result into .env.
"""
from __future__ import annotations

import asyncio
import base64
import json
import logging
import uuid
from typing import Any

import sqlalchemy as sa
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec
from pywebpush import WebPushException, webpush
from sqlalchemy.ext.asyncio import AsyncSession

from ..config import get_settings
from ..db.models import PushSubscription

log = logging.getLogger("rollyy.push")

# Cached VAPID material (B64url public, raw PEM private).
_cached_public: str | None = None
_cached_private_pem: str | None = None


def _b64url(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def _generate_keypair() -> tuple[str, str]:
    """Returns (public_key_b64url, private_key_pem)."""
    private = ec.generate_private_key(ec.SECP256R1())
    public_numbers = private.public_key().public_numbers()
    # Uncompressed point: 0x04 || X || Y, both 32 bytes
    public_raw = b"\x04" + public_numbers.x.to_bytes(32, "big") + public_numbers.y.to_bytes(32, "big")
    pem = private.private_bytes(
        encoding=serialization.Encoding.PEM,
        format=serialization.PrivateFormat.PKCS8,
        encryption_algorithm=serialization.NoEncryption(),
    ).decode()
    return _b64url(public_raw), pem


def print_new_vapid_keys() -> None:
    """CLI helper — generate a fresh VAPID keypair and print env-var lines."""
    pub, priv = _generate_keypair()
    priv_b64 = base64.b64encode(priv.encode()).decode()
    print(f"ROLLYY_VAPID_PUBLIC_KEY={pub}")
    print(f"ROLLYY_VAPID_PRIVATE_KEY={priv_b64}")
    print("ROLLYY_VAPID_SUBJECT=mailto:you@yourdomain.com")


def get_vapid_keys() -> tuple[str, str, str]:
    """Returns (public_b64url, private_pem, subject)."""
    global _cached_public, _cached_private_pem
    settings = get_settings()

    if settings.VAPID_PUBLIC_KEY and settings.VAPID_PRIVATE_KEY:
        priv_pem = base64.b64decode(settings.VAPID_PRIVATE_KEY).decode()
        return settings.VAPID_PUBLIC_KEY, priv_pem, settings.VAPID_SUBJECT

    if _cached_public is None or _cached_private_pem is None:
        log.warning(
            "VAPID keys not configured — generating ephemeral keypair. "
            "Push subscriptions will be invalidated on restart."
        )
        _cached_public, _cached_private_pem = _generate_keypair()
    return _cached_public, _cached_private_pem, settings.VAPID_SUBJECT


def _send_single(subscription: dict[str, Any], payload: dict[str, Any]) -> None:
    """Synchronous send. Raises WebPushException on failure."""
    _, priv_pem, subject = get_vapid_keys()
    webpush(
        subscription_info=subscription,
        data=json.dumps(payload),
        vapid_private_key=priv_pem,
        vapid_claims={"sub": subject},
    )


async def send_push_to_user(
    session: AsyncSession,
    user_id: uuid.UUID,
    *,
    title: str,
    body: str,
    url: str = "/",
    tag: str | None = None,
) -> int:
    """Fan out a push to all of a user's subscriptions. Returns number sent.

    Endpoints that return 404/410 (browser invalidated the subscription) are
    deleted from the table — they'll never work again. Other errors are logged
    but don't propagate so they can't break the caller's order flow.
    """
    rows = (
        await session.execute(
            sa.select(PushSubscription).where(PushSubscription.user_id == user_id)
        )
    ).scalars().all()

    if not rows:
        return 0

    payload = {"title": title, "body": body, "url": url}
    if tag:
        payload["tag"] = tag

    sent = 0
    dead_ids: list[uuid.UUID] = []
    loop = asyncio.get_running_loop()

    for sub in rows:
        subscription = {
            "endpoint": sub.endpoint,
            "keys": {"p256dh": sub.p256dh, "auth": sub.auth},
        }
        try:
            await loop.run_in_executor(None, _send_single, subscription, payload)
            sent += 1
        except WebPushException as exc:
            status = getattr(exc.response, "status_code", None)
            if status in (404, 410):
                dead_ids.append(sub.id)
            else:
                log.warning("push failed (%s) for user=%s: %s", status, user_id, exc)
        except Exception as exc:
            log.warning("unexpected push error for user=%s: %s", user_id, exc)

    if dead_ids:
        await session.execute(
            sa.delete(PushSubscription).where(PushSubscription.id.in_(dead_ids))
        )
        await session.commit()
        log.info("cleaned up %d dead push subscriptions", len(dead_ids))

    return sent
