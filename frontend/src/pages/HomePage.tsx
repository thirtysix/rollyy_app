import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api } from "../api/client";
import type { Order, UserStats } from "../api/types";
import { useAuth } from "../auth/useAuth";
import NotificationsCard from "../components/NotificationsCard";
import AnimatedNumber from "../components/viz/AnimatedNumber";
import { formatCents } from "../util/money";

export default function HomePage() {
  const { user, refreshMe } = useAuth();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);

  useEffect(() => {
    void refreshMe();
    api
      .get<Order[]>("/orders")
      .then((list) => {
        setOrders(list);
        const active = list.find(
          (o) => o.status === "REQUESTED" || o.status === "DISPATCHED",
        );
        setActiveOrderId(active?.id || null);
      })
      .catch(() => setOrders([]));
    api.get<UserStats>("/users/me/stats").then(setStats).catch(() => setStats(null));
  }, [refreshMe]);

  const recent = orders?.slice(0, 3) || [];

  return (
    <div className="space-y-5">
      {/* Hero balance card with subtle floating SVG decoration */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-700 to-brand-800 p-6 text-white shadow-xl">
        <DecorationGrid />
        <div className="relative">
          <p className="text-xs font-medium uppercase tracking-wider text-brand-100/90">
            Wallet
          </p>
          <p className="mt-1 text-5xl font-bold tracking-tight">
            $<AnimatedNumber value={(user?.balance_cents ?? 0) / 100} decimals={2} />
          </p>
          <p className="mt-2 text-sm text-brand-100/90">
            Hi {user?.email.split("@")[0]} — ready to charge
          </p>
          <Link
            to="/topup"
            className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl
                     bg-white px-5 text-sm font-semibold text-brand-700 shadow active:bg-brand-50"
          >
            + Add funds
          </Link>
        </div>
      </section>

      <NotificationsCard />

      {activeOrderId && (
        <Link
          to={`/order/${activeOrderId}`}
          className="block overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-600 px-5 py-4 text-white shadow-md active:from-emerald-600 active:to-emerald-700"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-emerald-50">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
                </span>
                Session in progress
              </p>
              <p className="mt-1 font-semibold">Tap to track your robot</p>
            </div>
            <span className="text-3xl">→</span>
          </div>
        </Link>
      )}

      {/* Lifetime stats */}
      {stats && stats.total_sessions > 0 && (
        <section className="card">
          <p className="text-[10px] uppercase tracking-wider text-gray-500">
            Your impact · all time
          </p>
          <div className="mt-3 grid grid-cols-3 gap-3 text-center">
            <Lifetime label="kWh" value={stats.total_kwh.toFixed(1)} color="text-brand-600" />
            <Lifetime label="miles" value={Math.round(stats.total_miles_added).toString()} color="text-emerald-600" />
            <Lifetime label="kg CO₂ saved" value={stats.co2_kg_saved.toFixed(1)} color="text-green-700" />
          </div>
          <p className="mt-3 text-center text-[11px] text-gray-500">
            {stats.total_sessions} session{stats.total_sessions === 1 ? "" : "s"} · {formatCents(stats.lifetime_spent_cents)} spent
          </p>
        </section>
      )}

      {/* How it works (only when no calls yet) */}
      {orders !== null && orders.length === 0 && (
        <section className="card">
          <p className="text-[10px] uppercase tracking-wider text-gray-500">Getting started</p>
          <ol className="mt-3 space-y-3 text-sm text-gray-700">
            <Step n={1} text="Find a Rollyy placard at your parking spot" />
            <Step n={2} text="Scan the QR code with your phone camera" />
            <Step n={3} text="Tap Call robot — it drives to your car and plugs in" />
          </ol>
        </section>
      )}

      <section>
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500">
            Recent calls
          </h2>
          {orders && orders.length > 3 && (
            <Link to="/history" className="text-sm font-medium text-brand-600">
              See all
            </Link>
          )}
        </div>
        {orders === null ? (
          <p className="text-sm text-gray-500">Loading…</p>
        ) : recent.length === 0 ? null : (
          <ul className="space-y-2">
            {recent.map((o) => (
              <li
                key={o.id}
                className="flex items-center justify-between rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-100"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-gray-900">
                    {o.spot_location_name || o.spot_label || o.spot_id}
                  </p>
                  <p className="text-xs text-gray-500">
                    {new Date(o.created_at + "Z").toLocaleString()}
                  </p>
                </div>
                <p className="ml-3 font-mono text-sm text-gray-700">
                  {formatCents(o.price_cents)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Lifetime({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div>
      <p className={`font-mono text-2xl font-bold tabular-nums ${color}`}>{value}</p>
      <p className="text-[10px] uppercase tracking-wider text-gray-500">{label}</p>
    </div>
  );
}

function Step({ n, text }: { n: number; text: string }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 grid h-6 w-6 flex-shrink-0 place-items-center rounded-full bg-brand-100 text-xs font-bold text-brand-700">
        {n}
      </span>
      <span>{text}</span>
    </li>
  );
}

function DecorationGrid() {
  // Subtle decorative dot pattern + a floating robot/charge motif for the hero
  return (
    <svg
      className="absolute inset-0 h-full w-full opacity-15"
      viewBox="0 0 200 140"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden
    >
      <defs>
        <pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.2" fill="white" />
        </pattern>
      </defs>
      <rect width="200" height="140" fill="url(#dots)" />
      <g transform="translate(150, 18)">
        <circle r="22" fill="white" opacity="0.10" />
        <circle r="14" fill="white" opacity="0.15" />
        <text textAnchor="middle" dy="6" fontSize="18">⚡</text>
      </g>
    </svg>
  );
}
