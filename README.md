# Rollyy

Mobile-first web app for an on-demand **EV charging robot**. Park in a Rollyy
spot, scan the QR placard, log in, and call a robot — it drives to your car,
plugs in, and charges while you're away. Live telemetry while it's charging,
push notifications when it's done, and your wallet refills itself.

## Screenshots

| | | |
|:---:|:---:|:---:|
| **QR scan landing** (first time)<br>![QR landing](screenshots/01-qr-landing-loggedout.png) | **Log in**<br>![Login](screenshots/09-login.png) | **Sign up** — initial vehicle + port type<br>![Register](screenshots/10-register.png) |
| **Home** — balance, lifetime impact<br>![Home](screenshots/02-home.png) | **History** — all sessions<br>![History](screenshots/03-history.png) | **Profile** — badges + multi-vehicle<br>![Profile](screenshots/04-profile.png) |
| **Top up** — Stripe + save-card option<br>![Top up](screenshots/05-topup.png) | **Auto top-up** — never get stranded<br>![Auto top-up](screenshots/12-profile-autotopup.png) | **Call robot** — battery SOC picker<br>![Call](screenshots/11-call-spot-authed.png) |
| **Robot dispatch** — named bot en route<br>![Dispatch](screenshots/06-order-dispatch.png) | **Charging** — SOC ring + live kW<br>![Charging](screenshots/07-order-charging.png) | **Complete** — % delta + served-by<br>![Complete](screenshots/08-order-complete.png) |

---

## Features

### Customer

- **QR-scan landing.** Each parking spot has its own QR. Scan → land on a page
  with the garage name, ETA, charger kW, and price. Logged-out users see a
  3-step explainer; the login bounce preserves the spot so first-timers don't
  get lost.
- **Multi-vehicle profiles.** Each user can add multiple EVs with nickname,
  type (sedan / SUV / truck / van / motorcycle), charging port (NACS, CCS,
  J1772, CHAdeMO, Type 2, GB/T), battery capacity, and target SOC. Default
  vehicle auto-applies to calls; you can switch on the call screen.
- **Battery-aware charging.** When `battery_kwh` is set on the vehicle, the
  call screen exposes a starting-SOC picker and the live charging hero shows
  the ring filling toward your target ("47% → 80%") instead of an abstract
  kWh number.
- **Named robots.** Each call is assigned a robot from a 12-bot fleet (Bolt,
  Sparky, Volt, Buzz, Watt, Zap, Jolt, Amp, Wally, Edison, Tesla, Faraday).
  Dispatch says "Jolt is on the way to your Tess"; the receipt says
  "Served by Jolt".
- **Live charging telemetry.** Animated SOC ring, building kW sparkline,
  half-circle gauge, real-time miles-added counter, environmental impact card
  (kg CO₂ saved vs gas).
- **Stripe top-ups** with Apple Pay + Google Pay surfaced automatically via
  Stripe's PaymentRequest. Webhook idempotency via `processed_stripe_events`.
- **Auto top-up.** Save a card during any top-up; we'll refill your wallet
  when it drops below your threshold. Off-session PaymentIntent, 60-second
  cooldown to avoid loops.
- **Web Push notifications.** "Jolt has arrived — connecting to Tess now."
  / "Tess is ready — 25% → 67%". Tap-through opens the order page. VAPID,
  per-device subscriptions, dead-endpoint cleanup.
- **Achievements.** 8 milestone badges: First Spark, Regular, Power User,
  Road Tripper, Going Green, Two-Car Garage, Explorer, Centurion. Computed
  from order history; progress shown on locked badges.
- **Lifetime impact** card on Home: kWh delivered, miles added, kg CO₂
  saved across all sessions.
- **Cancel + refund** any in-flight call via a single tap; refunds through
  the ledger so the books balance.
- **History** of every session with status chips and cost.

### App polish

- Mobile-first PWA: bottom-nav app shell, focus layout for QR/auth flows,
  iOS safe-area insets, apple-mobile-web-app meta, manifest.
- Hand-rolled SVG/canvas visualizations — no chart libraries. Six reusable
  components in `frontend/src/components/viz/`.

---

## Architecture

```
backend/   FastAPI app + Alembic + services (ledger, pricing, stripe, push, auto_topup, robots)
frontend/  Vite + React app
screenshots/   PNGs used in this README (also a useful demo gallery)
```

`MANIFEST.md` has the file-by-file inventory.

### Backend (FastAPI)

| Concern | Where it lives |
|---|---|
| HTTP entry / route mounting | `src/rollyy/main.py` |
| Settings + env | `src/rollyy/config.py` (Pydantic, `@lru_cache`, `ROLLYY_*` prefix) |
| Async DB engine + session singletons (overridable for tests) | `src/rollyy/database.py` |
| ORM models — User, Vehicle, Spot, Order, LedgerEntry, ProcessedStripeEvent, PushSubscription | `src/rollyy/db/models.py` |
| Cross-dialect `_GenericUUID` / `_GenericJSON` so tests run on aiosqlite | same |
| Alembic migrations 0001 → 0007 | `migrations/versions/` |
| JWT + bcrypt + `get_current_user` dependency | `src/rollyy/auth/dependencies.py` |
| Routers (auth, users, vehicles, spots, orders, payments, push, badges, health) | `src/rollyy/api/*.py` |
| Pydantic request/response schemas | `src/rollyy/schemas/*.py` |
| Immutable balance ledger with `SELECT ... FOR UPDATE` row locks | `src/rollyy/services/ledger.py` |
| Per-spot pricing engine (future-proofed for surge) | `src/rollyy/services/pricing.py` |
| Stripe SDK wrapper (customer, PaymentIntent, webhook verification) | `src/rollyy/services/stripe_client.py` |
| Auto top-up off-session charger with 60s cooldown | `src/rollyy/services/auto_topup.py` |
| Web Push fan-out + dead-endpoint cleanup; VAPID keypair management | `src/rollyy/services/push.py` |
| Robot mascot fleet (12 named bots) | `src/rollyy/services/robots.py` |

**Key API surface** — full list of endpoints in `MANIFEST.md`.

### Frontend (Vite + React)

| Concern | Where it lives |
|---|---|
| Entry + service worker registration | `src/main.tsx`, `public/sw.js` |
| Routing — two layouts | `src/App.tsx` |
| AppShell (top bar + bottom nav) for everyday pages | `src/components/AppShell.tsx` |
| FocusLayout (full-bleed) for QR/login/order flows | `src/components/FocusLayout.tsx` |
| Typed API client + ApiError | `src/api/client.ts` |
| Domain types mirroring backend | `src/api/types.ts` |
| Auth context (token, user, login/register/logout) | `src/auth/useAuth.tsx` |
| Route guard | `src/components/RequireAuth.tsx` |
| Notifications opt-in + Web Push subscription lifecycle | `src/components/NotificationsCard.tsx`, `src/util/push.ts` |
| Auto top-up settings card on Profile | `src/components/AutoTopupSection.tsx` |
| Visualization components (no chart libs) | `src/components/viz/` |
| Pages — Home, History, Profile, TopUp, CallSpot, ActiveOrder, Login, Register | `src/pages/*.tsx` |

**Viz toolkit** in `src/components/viz/`:
- `ChargeRing` — circular SVG progress with glow + gradient
- `PowerSparkline` — building line/area chart of kW samples
- `PowerGauge` — half-circle speedometer with needle
- `RobotDispatch` — animated route map (charging station → car) over a
  parking-grid background
- `AnimatedNumber` — requestAnimationFrame ease-out count-up
- (Confetti was removed in a recent commit)

---

## Setup

### Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
cp .env.example .env
# fill in ROLLYY_JWT_SECRET (openssl rand -hex 32) and Stripe test keys
# for SQLite dev (no Postgres needed):
#   ROLLYY_DATABASE_URL=sqlite+aiosqlite:///rollyy_dev.db
# for Postgres:
createdb rollyy
alembic upgrade head        # runs 0001 → 0007; seeds 5 demo spots
uvicorn rollyy.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
cp .env.example .env.local
npm run dev                 # http://localhost:5173
```

### Stripe webhook (optional, needed for top-ups + auto top-up)

```bash
stripe login
stripe listen --forward-to localhost:8000/api/payments/webhook
# Paste the printed whsec_… into ROLLYY_STRIPE_WEBHOOK_SECRET and restart uvicorn
```

Until that secret is set, `/api/payments/webhook` answers 503 and credits nothing. The API
also refuses to start while `ROLLYY_JWT_SECRET` is the placeholder or shorter than 32 characters.

### Web Push (optional, for notification testing)

```bash
.venv/bin/python -c "from rollyy.services.push import print_new_vapid_keys; print_new_vapid_keys()"
# Copy the three printed lines into .env and restart uvicorn
```

If you skip this, push works fine in dev — the server generates ephemeral
VAPID keys at boot and warns you. Subscriptions die on restart, which is what
you want anyway during development.

---

## Demo walkthrough

1. **Register** at http://localhost:5173/register. Pick a vehicle type +
   charging port. Add a battery size (e.g. 60 kWh for a Tesla Model 3) to
   unlock the SOC visuals.
2. **Simulate a QR scan** in an incognito tab:
   `http://localhost:5173/call?spot=A-12`. You're routed through login and
   bounced back to the spot page.
3. **Call robot** — first try fails with 402 (no balance) and redirects to
   **Top up** with the required amount pre-filled. Use Stripe test card
   `4242 4242 4242 4242` with any future expiry + CVC. Tick "Save card for
   auto top-ups" if you want to test the wallet-refill flow next.
4. After payment, the page polls `/auth/me` and bounces back to the spot.
   **Call robot** again — order succeeds, you're navigated to `/order/:id`.
5. **Demo: robot arrived** advances to the **Charging** view. Wait ~30 seconds
   to watch the SOC ring fill, the sparkline grow, the gauge needle climb,
   and the CO₂ counter tick up.
6. **End charging session** completes the order with a receipt showing
   "Tess: 25% → 67%" and "Served by Jolt".
7. **Home** now shows your **lifetime impact** and (after a couple of sessions)
   newly earned **badges** on Profile.
8. **Auto top-up:** on Profile, the section unlocks once your card is saved.
   Toggle on, set threshold $5 / amount $25 — next time the balance drops
   below $5 after a call, Stripe charges your saved card off-session.

---

## Dev quirks

- **Apple Pay on web** requires HTTPS + Stripe domain verification (host the
  `apple-developer-merchantid-domain-association` file at `/.well-known/`).
  On plain `http://localhost`, the PaymentElement falls back to card entry.
  Google Pay still works in Chrome over `localhost`.
- **iOS Safari Web Push** requires the app to be installed as a PWA via
  "Add to Home Screen". Desktop Chrome/Firefox/Edge work in regular tabs.
- **Webhook idempotency:** `processed_stripe_events` dedupes redelivered
  events; `stripe events resend <id>` will not double-credit.
- **Insufficient funds:** the API returns 402 with structured detail
  (`{required_cents, balance_cents, top_up_url}`) so the frontend can
  redirect to a pre-filled top-up.
- **Charging-clock math** anchors to `orders.dispatched_at` (set on
  REQUESTED → DISPATCHED) so if the robot arrives faster than the predicted
  ETA, the kWh counter still starts at the right moment.
- **Cross-dialect:** the same Alembic stack runs on PostgreSQL and SQLite,
  thanks to the `_GenericUUID` / `_GenericJSON` decorators. Tests use
  aiosqlite via `set_engine()`.

---

## Roadmap (not yet shipped)

- **Real robot dispatch / fleet integration.** Orders are recorded; the
  `/orders/{id}/advance` endpoint is a demo stand-in for what the fleet would
  call on its own. Wiring a real fleet is a separate project.
- **Surge / time-of-day pricing.** `quote_for_spot(spot, now=None)` reserves
  the `now` arg; today it returns the base price.
- **Email receipts** for sessions (Stripe handles top-up receipts).
- **Find spots near me** — map view of available locations with distance
  + power-level filter.
- **Cost cap** on the call screen ("stop at $20 even if I haven't hit 80%").
- **Magic-link / SMS / social auth, password reset emails.**
- **HMAC-signed QR tokens** so spot URLs can't be spoofed.
- **Subscription tier**, **referral program**, **Apple Wallet pass**,
  **i18n**, **social share**.
- **Deployment** — HTTPS host + Stripe domain verification (the
  `apple-developer-merchantid-domain-association` file at `/.well-known/`)
  is the prerequisite for Apple Pay on the web.

---

## Useful commands

```bash
# Backend
cd backend
.venv/bin/alembic revision --autogenerate -m "describe change"
.venv/bin/alembic upgrade head
.venv/bin/alembic downgrade -1
.venv/bin/uvicorn rollyy.main:app --reload --port 8000
.venv/bin/pytest

# Frontend
cd frontend
npm run dev
npm run build
npx tsc --noEmit
```

---

## License

Private — no license granted.
