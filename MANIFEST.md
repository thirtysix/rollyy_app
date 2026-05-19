# Rollyy — File Manifest

Quick map of what lives where. README.md has setup; this is the file inventory.

**Stack:** FastAPI + SQLAlchemy 2 async + PostgreSQL (or SQLite for dev) + Alembic
+ React 18 + Vite + Tailwind + Stripe Elements.
**Size:** ~1,400 SLOC backend, ~2,500 SLOC frontend.

---

## Backend (`backend/`)

| Path | Role |
|---|---|
| `pyproject.toml` | Deps + dev extras (pytest, aiosqlite, ruff). Editable install via `pip install -e ".[dev]"`. |
| `alembic.ini` | Alembic config. DB URL is loaded from `ROLLYY_DATABASE_URL` in `env.py`. |
| `.env.example` | All env vars with safe defaults. Copy to `.env`. |
| `migrations/env.py` | Async Alembic runner (`async_engine_from_config` + `run_sync`). |
| `migrations/versions/0001_init.py` | Initial schema. |
| `migrations/versions/0002_seed_spots.py` | Inserts the 5 demo spots. |
| `migrations/versions/0003_spot_dispatch_metadata.py` | Adds `location_name`, `eta_minutes`, `charger_power_kw` on `spots`. |
| `src/rollyy/main.py` | `create_app()` factory; mounts all routers under `/api`. |
| `src/rollyy/config.py` | Pydantic `Settings`, `@lru_cache get_settings()`. Env prefix `ROLLYY_`. |
| `src/rollyy/database.py` | Async engine/session singletons; `set_engine()` for test override. |
| `src/rollyy/auth/dependencies.py` | bcrypt hashing, JWT issue/decode with `type` check, `get_current_user` dependency. |
| `src/rollyy/db/models.py` | ORM: `User`, `Spot`, `Order`, `LedgerEntry`, `ProcessedStripeEvent`. Cross-dialect `_GenericUUID` / `_GenericJSON` decorators. Enums: `VehicleType`, `OrderStatus`, `LedgerKind`. |
| `src/rollyy/services/pricing.py` | `quote_for_spot(spot, now=None)` — returns `base_price_cents` (signature reserves room for surge). |
| `src/rollyy/services/ledger.py` | **Only** way to mutate balance. `credit()`, `debit()` use `SELECT ... FOR UPDATE`. `InsufficientFundsError`, `recompute_balance()`. |
| `src/rollyy/services/stripe_client.py` | `create_customer`, `create_payment_intent`, `verify_webhook`. |
| `src/rollyy/api/health.py` | `GET /api/health`. |
| `src/rollyy/api/auth.py` | `POST /register`, `/login`, `/refresh`; `GET /me`. |
| `src/rollyy/api/users.py` | `PATCH /me`, `POST /me/password`, **`GET /me/stats`** (lifetime kWh/CO₂). |
| `src/rollyy/api/spots.py` | `GET /spots/{id}` — public, returns live quote + ETA + power. |
| `src/rollyy/api/orders.py` | `POST /orders`, `GET /orders`, `GET /orders/{id}`, `POST /orders/{id}/advance`, `POST /orders/{id}/cancel`. |
| `src/rollyy/api/payments.py` | `POST /payments/create-intent`, `POST /payments/webhook` (Stripe-signature verified, idempotent via `processed_stripe_events`). |
| `src/rollyy/schemas/*.py` | Pydantic request/response models per router. |
| `rollyy_dev.db` | Local SQLite dev DB (gitignored). |

---

## Frontend (`frontend/`)

| Path | Role |
|---|---|
| `package.json` | React, react-router-dom, @stripe/react-stripe-js, Tailwind, Vite. No viz deps — all hand-rolled. |
| `vite.config.ts` | Dev server config. `/api` proxies to `http://localhost:8001`. |
| `tailwind.config.js` | Brand color scale (blue 50→900). |
| `index.html` | PWA meta (manifest link, apple-mobile-web-app, theme color). |
| `public/manifest.webmanifest` | PWA manifest — name, theme, icons. |
| `src/main.tsx` | Entry; mounts `<App />` inside `<BrowserRouter>`. |
| `src/App.tsx` | Routes. Two layouts: `<AppShell>` (bottom-nav pages) and `<FocusLayout>` (login/register/call/order). |
| `src/index.css` | Tailwind + component utilities (`.input`, `.btn-primary`, `.btn-secondary`, `.btn-danger`, `.card`, `.safe-pt`, `.safe-pb`). |
| `src/api/client.ts` | `api.get/post/patch/delete`. Reads JWT from localStorage. `ApiError` carries `detail`. |
| `src/api/types.ts` | TS types mirroring backend schemas. `VEHICLE_TYPES` constant for the dropdown. |
| `src/auth/useAuth.tsx` | `<AuthProvider>` + `useAuth()`. Manages token + `user`, exposes `login/register/logout/refreshMe`. |
| `src/components/AppShell.tsx` | Top bar (logo + balance pill) + `<Outlet>` + `<BottomNav>`. |
| `src/components/FocusLayout.tsx` | Full-bleed shell for QR / login / order pages. |
| `src/components/BottomNav.tsx` | 3-tab nav with hand-drawn SVG icons (Home / History / Profile). |
| `src/components/BalanceBadge.tsx` | Clickable pill in the top bar → `/topup`. |
| `src/components/RequireAuth.tsx` | Redirects to `/login?next=…` when no token. |
| `src/components/Layout.tsx` | **Stale — pre-split layout, no longer imported. Delete in next cleanup.** |
| `src/components/viz/ChargeRing.tsx` | Circular SVG progress ring with gradient + glow. |
| `src/components/viz/PowerSparkline.tsx` | Building line/area chart of kW samples over time. |
| `src/components/viz/PowerGauge.tsx` | Half-circle speedometer with needle. |
| `src/components/viz/RobotDispatch.tsx` | Garage-grid SVG with robot icon animating along a route to the car. |
| `src/components/viz/AnimatedNumber.tsx` | requestAnimationFrame ease-out count-up. |
| `src/components/viz/Confetti.tsx` | Canvas confetti, ~140 particles with gravity/drag. |
| `src/pages/LoginPage.tsx` | Email/password, honours `?next=`. |
| `src/pages/RegisterPage.tsx` | Email/password + vehicle dropdown + notes. |
| `src/pages/HomePage.tsx` | Hero balance card, in-progress pill, lifetime impact, recent calls. |
| `src/pages/HistoryPage.tsx` | All orders with status chips. |
| `src/pages/ProfilePage.tsx` | Vehicle form, password change, logout. |
| `src/pages/TopUpPage.tsx` | Amount preset chips → Stripe PaymentElement (Apple/Google Pay auto). |
| `src/pages/CallSpotPage.tsx` | QR-scan landing. Location header, 3-stat strip (ETA/kW/price), first-time-user 3-step explainer. |
| `src/pages/ActiveOrderPage.tsx` | The big one — 4 phase views (dispatch / charging / complete / cancelled) wired around the viz components. Polls `/orders/{id}` every 3s. |
| `src/util/money.ts` | `formatCents(cents)` → "$X.XX". |

---

## Demo data

**Spots seeded by migration `0002` + `0003`:**

| ID | Garage | Price | ETA | Charger |
|---|---|---:|---:|---:|
| `A-12` | SoMa Garage · Level 1 | $5.00 | 3m | 11 kW |
| `A-13` | SoMa Garage · Level 1 | $5.00 | 3m | 11 kW |
| `B-03` | Mission Bay Lot · Section B | $7.50 | 5m | 22 kW |
| `B-04` | Mission Bay Lot · Section B | $7.50 | 5m | 22 kW |
| `C-21` | Embarcadero Premium · Level C | $12.00 | 2m | 50 kW |

**Default demo account** (in `rollyy_dev.db`):
- `demo@example.com` / `hunter2hunter2` — SUV, black Tesla Model Y, balance ~$28.

---

## Endpoints (current API surface)

```
GET    /api/health
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/refresh
GET    /api/auth/me
PATCH  /api/users/me
POST   /api/users/me/password
GET    /api/users/me/stats
GET    /api/spots/{spot_id}                 (public, no auth)
POST   /api/orders
GET    /api/orders
GET    /api/orders/{order_id}
POST   /api/orders/{order_id}/advance       (status state machine)
POST   /api/orders/{order_id}/cancel        (refunds via ledger)
POST   /api/payments/create-intent
POST   /api/payments/webhook                (raw body, Stripe-Signature verified)
```
