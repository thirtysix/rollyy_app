# Rollyy

Mobile-first web app for an on-demand **EV charging robot**. Park in a Rollyy spot,
scan the QR placard, log in, and call a robot — it drives to your car, plugs in,
and charges while you're away. Top-ups go through Stripe (Apple Pay + Google Pay).

## Screenshots

| | | |
|:---:|:---:|:---:|
| **QR scan landing** (first time)<br>![QR landing](screenshots/01-qr-landing-loggedout.png) | **Log in**<br>![Login](screenshots/09-login.png) | **Sign up** — initial vehicle + port type<br>![Register](screenshots/10-register.png) |
| **Home** — balance, lifetime impact<br>![Home](screenshots/02-home.png) | **History** — all sessions<br>![History](screenshots/03-history.png) | **Profile** — badges + multi-vehicle<br>![Profile](screenshots/04-profile.png) |
| **Top up** — Stripe + save-card option<br>![Top up](screenshots/05-topup.png) | **Auto top-up** — never get stranded<br>![Auto top-up](screenshots/12-profile-autotopup.png) | **Call robot** — battery SOC picker<br>![Call](screenshots/11-call-spot-authed.png) |
| **Robot dispatch** — named bot en route<br>![Dispatch](screenshots/06-order-dispatch.png) | **Charging** — SOC ring + live kW<br>![Charging](screenshots/07-order-charging.png) | **Complete** — % delta + served-by<br>![Complete](screenshots/08-order-complete.png) |

## Stack

- **Backend:** FastAPI + SQLAlchemy 2 (async) + PostgreSQL + Alembic + JWT + Stripe
- **Frontend:** React 18 + Vite + Tailwind + react-router + Stripe Elements
- **Auth:** Email + password, JWT (access + refresh)

## Layout

```
backend/   FastAPI app, Alembic migrations, services (ledger, pricing, stripe)
frontend/  Vite + React app
```

## First-time setup

### 1. Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
cp .env.example .env
# fill in ROLLYY_JWT_SECRET (openssl rand -hex 32) and Stripe test keys
createdb rollyy            # or use any other PostgreSQL DB
alembic upgrade head       # creates tables + seeds A-12, A-13, B-03, B-04, C-21
uvicorn rollyy.main:app --reload --port 8000
```

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev                # http://localhost:5173
```

### 3. Stripe webhook (for top-ups to credit the balance)

In a third terminal:

```bash
stripe login
stripe listen --forward-to localhost:8000/api/payments/webhook
# Copy the printed whsec_… into ROLLYY_STRIPE_WEBHOOK_SECRET and restart uvicorn.
```

## Try it

1. **Register** at http://localhost:5173/register — pick a vehicle type.
2. **Simulate a QR scan** in an incognito tab: open
   `http://localhost:5173/call?spot=A-12`. You'll be sent through login and
   bounced back to the spot page.
3. Click **Call robot** — first time it'll fail with 402 (no balance), and you'll
   be redirected to **Top up** with the required amount pre-filled.
4. On Top up, use Stripe test card **4242 4242 4242 4242** with any future
   expiry + CVC. In Chrome, Google Pay also appears in the wallet section if you
   have a saved card.
5. After payment, the page polls `/auth/me` and bounces you back to the spot.
   Click **Call robot** again — the order goes through and your balance drops.

## Local-dev quirks

- **Apple Pay on web** requires HTTPS *and* a domain verified with Stripe (host
  the `apple-developer-merchantid-domain-association` file at `/.well-known/`).
  On plain `http://localhost`, the PaymentElement falls back to card entry.
  Google Pay works in Chrome over `http://localhost`.
- **Webhook idempotency:** the `processed_stripe_events` table dedupes redelivered
  events; `stripe events resend <id>` will not double-credit.
- **Insufficient funds:** the API returns 402 with
  `{detail: {required_cents, balance_cents, top_up_url}}` so the frontend can
  redirect to a pre-filled top-up.

## Deferred for v2

- Robot dispatch / fleet integration (orders are recorded but no robot is actually called).
- Surge/time-of-day pricing (the `quote_for_spot` signature is in place).
- Magic-link / SMS / social auth, password reset flow.
- Refund UI (manual `ADJUSTMENT` ledger entries only for now).
- HMAC-signed QR tokens to prevent calls from spoofed spot URLs.
- [redacted] deploy + HTTPS — pick up with the `[redacted]` skill.

## Useful commands

```bash
# Backend
cd backend
alembic revision --autogenerate -m "describe change"
alembic upgrade head
alembic downgrade -1
pytest

# Frontend
cd frontend
npm run dev
npm run build
```
