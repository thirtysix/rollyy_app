"""Placeholder secrets must fail closed.

A deploy that forgets ROLLYY_JWT_SECRET would sign tokens with a string that is
in this repo, and one that forgets ROLLYY_STRIPE_WEBHOOK_SECRET would accept
top-up events anyone can sign. The app refuses to start on the first and the
webhook refuses to run on the second.
"""

import hashlib
import hmac
import json
import time

import pytest
from fastapi.testclient import TestClient

GOOD_JWT = "t" * 48
GOOD_WHSEC = "whsec_" + "k" * 32
WEBHOOK = "/api/payments/webhook"


@pytest.fixture
def make_app(monkeypatch):
    from rollyy.config import get_settings

    def _make(jwt_secret: str = GOOD_JWT, webhook_secret: str = GOOD_WHSEC):
        # rollyy.main builds an app at import, so import it under good values first.
        monkeypatch.setenv("ROLLYY_JWT_SECRET", GOOD_JWT)
        monkeypatch.setenv("ROLLYY_STRIPE_WEBHOOK_SECRET", GOOD_WHSEC)
        get_settings.cache_clear()
        from rollyy.database import get_session
        from rollyy.main import create_app

        monkeypatch.setenv("ROLLYY_JWT_SECRET", jwt_secret)
        monkeypatch.setenv("ROLLYY_STRIPE_WEBHOOK_SECRET", webhook_secret)
        get_settings.cache_clear()
        app = create_app()

        async def _no_db():
            yield None

        app.dependency_overrides[get_session] = _no_db
        return app

    yield _make
    get_settings.cache_clear()


def _signed(payload: bytes, secret: str) -> str:
    ts = int(time.time())
    mac = hmac.new(secret.encode(), f"{ts}.".encode() + payload, hashlib.sha256)
    return f"t={ts},v1={mac.hexdigest()}"


@pytest.mark.parametrize(
    "secret",
    [
        "CHANGE-ME-insecure-default",  # the default in config.py
        "CHANGE-ME-use-openssl-rand-hex-32",  # the value in .env.example
        "",
        "   ",
        "short-secret",
    ],
)
def test_app_refuses_to_start_on_placeholder_jwt_secret(make_app, secret):
    with pytest.raises(RuntimeError, match="ROLLYY_JWT_SECRET"):
        make_app(jwt_secret=secret)


def test_app_starts_with_a_real_jwt_secret(make_app):
    assert make_app() is not None


@pytest.mark.parametrize("secret", ["whsec_replace_me", "", "   "])
def test_webhook_refuses_everything_when_secret_is_a_placeholder(make_app, secret):
    client = TestClient(make_app(webhook_secret=secret))
    payload = json.dumps({"id": "evt_forged", "object": "event", "type": "x"}).encode()

    # An event signed with the placeholder itself is the attack this guards against.
    forged = client.post(
        WEBHOOK, content=payload, headers={"Stripe-Signature": _signed(payload, secret)}
    )
    assert forged.status_code == 503
    assert client.post(WEBHOOK, content=payload).status_code == 503


def test_webhook_rejects_a_bad_signature_when_configured(make_app):
    client = TestClient(make_app())
    payload = json.dumps({"id": "evt_forged", "object": "event", "type": "x"}).encode()

    wrong_key = client.post(
        WEBHOOK,
        content=payload,
        headers={"Stripe-Signature": _signed(payload, "whsec_replace_me")},
    )
    assert wrong_key.status_code == 400
    assert client.post(WEBHOOK, content=payload).status_code == 400


def test_verify_webhook_accepts_a_correctly_signed_event(make_app):
    make_app()
    from rollyy.services import stripe_client

    payload = json.dumps({"id": "evt_ok", "object": "event", "type": "x"}).encode()
    event = stripe_client.verify_webhook(payload, _signed(payload, GOOD_WHSEC))
    assert event["id"] == "evt_ok"


def test_verify_webhook_refuses_a_placeholder_secret(make_app):
    make_app(webhook_secret="whsec_replace_me")
    from rollyy.services import stripe_client

    payload = json.dumps({"id": "evt_forged", "object": "event", "type": "x"}).encode()
    with pytest.raises(stripe_client.WebhookNotConfigured):
        stripe_client.verify_webhook(payload, _signed(payload, "whsec_replace_me"))
