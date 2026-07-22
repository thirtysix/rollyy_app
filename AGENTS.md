# AGENTS.md

Orientation for AI coding agents (and humans) arriving at this repo: what it is, how to run it, and the conventions worth knowing before making changes.

## What this is
Rollyy: a mobile-first PWA for an on-demand EV-charging robot. Scan a parking-spot QR, log in, call a robot, watch live charging telemetry, and get a Web Push notification when it is done. Includes multi-vehicle profiles, Stripe wallet top-ups (with auto top-up), achievement badges, and lifetime-impact stats.

## Stack & layout
- **Backend**: `backend/`: FastAPI (Python) + Alembic, with services for ledger, pricing, Stripe, Web Push, auto top-up, and the robot fleet. Runs on PostgreSQL or SQLite.
- **Frontend**: `frontend/`: Vite + React (TypeScript) PWA with a hand-rolled SVG/canvas viz toolkit (no chart libraries) in `src/components/viz/`.
- **Docs**: `MANIFEST.md` has the file-by-file inventory and the full endpoint list; `screenshots/` doubles as a demo gallery.

## Run, test, lint
```bash
# Backend
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -e ".[dev]"
cp .env.example .env          # set ROLLYY_JWT_SECRET + Stripe test keys
alembic upgrade head          # migrations 0001 -> 0007; seeds 5 demo spots
uvicorn rollyy.main:app --reload --port 8000
pytest

# Frontend
cd frontend
npm install
cp .env.example .env.local
npm run dev                   # http://localhost:5173
npx tsc --noEmit
```
For SQLite dev, set `ROLLYY_DATABASE_URL=sqlite+aiosqlite:///rollyy_dev.db` (no Postgres needed).

## Conventions
- Settings come from a Pydantic config with the `ROLLYY_*` env prefix (`src/rollyy/config.py`, `@lru_cache`).
- The same Alembic stack runs on PostgreSQL and SQLite via the `_GenericUUID` / `_GenericJSON` type decorators in `db/models.py`; tests use aiosqlite through `set_engine()`.
- The balance ledger is immutable, with `SELECT ... FOR UPDATE` row locks; refunds go through the ledger so the books balance.
- Frontend uses two layouts: `AppShell` (top bar + bottom nav) for everyday pages and `FocusLayout` (full-bleed) for QR/auth/order flows.

## Gotchas
- Stripe webhook idempotency is enforced by `processed_stripe_events`; redelivered events do not double-credit.
- The charging clock anchors to `orders.dispatched_at` so a fast-arriving robot still starts the kWh counter at the right moment.
- Apple Pay on web needs HTTPS + Stripe domain verification; on `http://localhost` it falls back to card entry (Google Pay still works in Chrome). iOS Safari Web Push requires the app installed as a PWA.
- In dev, skipping VAPID setup makes the server generate ephemeral keys at boot, so push subscriptions die on restart.
- Insufficient balance returns HTTP 402 with structured detail (`{required_cents, balance_cents, top_up_url}`) so the frontend can redirect to a pre-filled top-up.
- Licensed Private, no license granted.
