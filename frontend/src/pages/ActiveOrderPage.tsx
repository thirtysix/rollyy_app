import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { api, ApiError } from "../api/client";
import type { Order } from "../api/types";
import { useAuth } from "../auth/useAuth";
import AnimatedNumber from "../components/viz/AnimatedNumber";
import ChargeRing from "../components/viz/ChargeRing";
import PowerGauge from "../components/viz/PowerGauge";
import PowerSparkline from "../components/viz/PowerSparkline";
import RobotDispatch from "../components/viz/RobotDispatch";
import { formatCents } from "../util/money";

const MILES_PER_KWH = 3.5;
const KG_CO2_SAVED_PER_KWH = 0.404;

export default function ActiveOrderPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { refreshMe } = useAuth();

  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState<number>(() => Date.now());
  const [powerSamples, setPowerSamples] = useState<number[]>([]);

  // Wall-clock tick (1Hz) so timers + counters update smoothly.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Order polling
  const pollRef = useRef<number | null>(null);
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    async function fetchOnce() {
      try {
        const o = await api.get<Order>(`/orders/${id}`);
        if (!cancelled) setOrder(o);
      } catch (err) {
        if (!cancelled) setError(err instanceof ApiError ? err.message : "Couldn't load order");
      }
    }
    fetchOnce();
    pollRef.current = window.setInterval(fetchOnce, 3000);
    return () => {
      cancelled = true;
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
  }, [id]);

  useEffect(() => {
    if (order && (order.status === "COMPLETED" || order.status === "CANCELLED")) {
      if (pollRef.current) {
        window.clearInterval(pollRef.current);
        pollRef.current = null;
      }
    }
  }, [order]);

  // Compute time-based metrics
  const createdMs = order ? new Date(order.created_at + "Z").getTime() : 0;
  const etaSeconds = (order?.eta_minutes ?? 4) * 60;
  const elapsedSec = order ? Math.max(0, Math.floor((now - createdMs) / 1000)) : 0;
  const arrivalProgress = order ? Math.min(1, elapsedSec / etaSeconds) : 0;
  const secondsToArrival = order ? Math.max(0, etaSeconds - elapsedSec) : 0;

  // Charging metrics — anchor to dispatched_at when present (the moment the
  // robot reported "connected"), fall back to created+eta for historic orders.
  const chargeStartMs = order?.dispatched_at
    ? new Date(order.dispatched_at + "Z").getTime()
    : createdMs + etaSeconds * 1000;
  let chargingSeconds = 0;
  if (order?.status === "DISPATCHED") {
    chargingSeconds = Math.max(0, Math.floor((now - chargeStartMs) / 1000));
  } else if (order?.status === "COMPLETED" && order.completed_at) {
    const completedMs = new Date(order.completed_at + "Z").getTime();
    chargingSeconds = Math.max(0, Math.floor((completedMs - chargeStartMs) / 1000));
  }
  const ratedKw = order?.charger_power_kw ?? 11;
  // Synthetic live power: ramps up to rated over the first 30s, then small
  // sinusoidal jitter so the sparkline looks alive.
  const rampU = Math.min(1, chargingSeconds / 30);
  const jitter = order?.status === "DISPATCHED" ? Math.sin(chargingSeconds / 5) * 0.03 : 0;
  const liveKw = order?.status === "DISPATCHED"
    ? Math.max(0, ratedKw * (0.4 + 0.6 * rampU + jitter))
    : 0;
  const kwhDelivered = (ratedKw * chargingSeconds) / 3600;
  const milesAdded = kwhDelivered * MILES_PER_KWH;
  const co2SavedKg = kwhDelivered * KG_CO2_SAVED_PER_KWH;

  // Maintain a rolling sparkline buffer of the live power
  useEffect(() => {
    if (order?.status !== "DISPATCHED") return;
    setPowerSamples((prev) => {
      const next = [...prev, liveKw];
      return next.length > 60 ? next.slice(-60) : next;
    });
    // We only care about adding a sample whenever `now` ticks (1s)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, order?.status]);

  // Reset sparkline when transitioning into DISPATCHED
  const prevStatus = useRef<string | undefined>();
  useEffect(() => {
    if (order && prevStatus.current !== order.status) {
      if (order.status === "DISPATCHED") setPowerSamples([]);
      prevStatus.current = order.status;
    }
  }, [order]);

  async function advance() {
    if (!order) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await api.post<Order>(`/orders/${order.id}/advance`);
      setOrder(updated);
      if (updated.status === "COMPLETED") void refreshMe();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't advance order");
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    if (!order) return;
    if (!confirm("Cancel the call? You'll be refunded.")) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await api.post<Order>(`/orders/${order.id}/cancel`);
      setOrder(updated);
      void refreshMe();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't cancel");
    } finally {
      setBusy(false);
    }
  }

  if (!order) {
    return (
      <div className="grid h-full place-items-center text-gray-500">
        {error ? <p className="text-red-600">{error}</p> : "Loading…"}
      </div>
    );
  }

  const subtitle = order.spot_location_name || order.spot_label || order.spot_id;

  return (
    <div className="flex h-full flex-col">
      {order.status === "REQUESTED" && (
        <DispatchView
          subtitle={subtitle}
          spotId={order.spot_id}
          vehicleName={order.vehicle_name}
          robotName={order.robot_name}
          secondsToArrival={secondsToArrival}
          arrivalProgress={arrivalProgress}
          etaMinutes={order.eta_minutes ?? 4}
        />
      )}
      {order.status === "DISPATCHED" && (
        <ChargingView
          subtitle={subtitle}
          spotId={order.spot_id}
          vehicleName={order.vehicle_name}
          chargerPort={order.charger_port_type}
          robotName={order.robot_name}
          batteryKwh={order.battery_kwh}
          startingSoc={order.starting_battery_percent}
          targetSoc={order.target_charge_percent}
          chargingSeconds={chargingSeconds}
          ratedKw={ratedKw}
          liveKw={liveKw}
          kwhDelivered={kwhDelivered}
          milesAdded={milesAdded}
          co2SavedKg={co2SavedKg}
          samples={powerSamples}
        />
      )}
      {order.status === "COMPLETED" && (
        <CompleteView
          subtitle={subtitle}
          vehicleName={order.vehicle_name}
          robotName={order.robot_name}
          batteryKwh={order.battery_kwh}
          startingSoc={order.starting_battery_percent}
          priceCents={order.price_cents}
          kwhDelivered={kwhDelivered}
          milesAdded={milesAdded}
          co2SavedKg={co2SavedKg}
          chargingSeconds={chargingSeconds}
        />
      )}
      {order.status === "CANCELLED" && <CancelledView priceCents={order.price_cents} />}

      {error && <p className="mt-4 text-center text-sm text-red-600">{error}</p>}

      <div className="mt-auto space-y-3 pt-6">
        {order.status === "REQUESTED" && (
          <>
            <button onClick={advance} disabled={busy} className="btn-primary w-full">
              {busy ? "…" : "Demo: robot arrived"}
            </button>
            <button onClick={cancel} disabled={busy} className="btn-danger w-full">
              Cancel call
            </button>
          </>
        )}
        {order.status === "DISPATCHED" && (
          <>
            <button onClick={advance} disabled={busy} className="btn-primary w-full">
              {busy ? "…" : "End charging session"}
            </button>
            <button onClick={cancel} disabled={busy} className="btn-danger w-full">
              Cancel & refund
            </button>
          </>
        )}
        {(order.status === "COMPLETED" || order.status === "CANCELLED") && (
          <button
            onClick={() => navigate("/", { replace: true })}
            className="btn-primary w-full"
          >
            Done
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Dispatch / en-route ────────────────────────────────────────────────────────
function DispatchView({
  subtitle,
  spotId,
  vehicleName,
  robotName,
  secondsToArrival,
  arrivalProgress,
  etaMinutes,
}: {
  subtitle: string;
  spotId: string;
  vehicleName: string | null;
  robotName: string | null;
  secondsToArrival: number;
  arrivalProgress: number;
  etaMinutes: number;
}) {
  const mm = String(Math.floor(secondsToArrival / 60)).padStart(2, "0");
  const ss = String(secondsToArrival % 60).padStart(2, "0");

  return (
    <div className="space-y-4">
      <div className="card">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand-600">
              Robot dispatched
            </p>
            <h1 className="mt-0.5 text-xl font-bold text-gray-900">
              {robotName ? `${robotName} is on the way` : "On the way"}
            </h1>
            <p className="text-sm text-gray-500">
              {vehicleName ? `to your ${vehicleName} · ` : ""}
              {subtitle}
            </p>
            <p className="font-mono text-[11px] text-gray-400">Spot {spotId}</p>
          </div>
        </div>
        <div className="mt-3 -mx-1">
          <RobotDispatch progress={arrivalProgress} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="card text-center">
          <p className="text-[10px] uppercase tracking-wider text-gray-500">Arriving in</p>
          <p className="mt-1 font-mono text-3xl tabular-nums font-bold text-gray-900">
            {mm}:{ss}
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-200">
            <div
              className="h-full bg-brand-500 transition-all duration-1000 ease-linear"
              style={{ width: `${Math.round(arrivalProgress * 100)}%` }}
            />
          </div>
        </div>
        <div className="card text-center">
          <p className="text-[10px] uppercase tracking-wider text-gray-500">Typical ETA</p>
          <p className="mt-1 text-3xl font-bold text-gray-900">{etaMinutes}<span className="text-base font-medium text-gray-500"> min</span></p>
          <p className="mt-2 text-[10px] text-gray-500">Live tracking</p>
        </div>
      </div>

      <p className="text-center text-xs text-gray-500">
        Stay near your vehicle. We'll let you know when the robot connects.
      </p>
    </div>
  );
}

// ─── Charging — the centerpiece ────────────────────────────────────────────────
function ChargingView({
  subtitle,
  spotId,
  vehicleName,
  chargerPort,
  robotName,
  batteryKwh,
  startingSoc,
  targetSoc,
  chargingSeconds,
  ratedKw,
  liveKw,
  kwhDelivered,
  milesAdded,
  co2SavedKg,
  samples,
}: {
  subtitle: string;
  spotId: string;
  vehicleName: string | null;
  chargerPort: string | null;
  robotName: string | null;
  batteryKwh: number | null;
  startingSoc: number | null;
  targetSoc: number | null;
  chargingSeconds: number;
  ratedKw: number;
  liveKw: number;
  kwhDelivered: number;
  milesAdded: number;
  co2SavedKg: number;
  samples: number[];
}) {
  const mm = String(Math.floor(chargingSeconds / 60)).padStart(2, "0");
  const ss = String(chargingSeconds % 60).padStart(2, "0");

  // Battery-aware mode: known capacity + starting SOC → ring fills toward target SOC.
  const batteryAware =
    batteryKwh != null && startingSoc != null && targetSoc != null;
  const currentSoc = batteryAware
    ? Math.min(100, (startingSoc as number) + (kwhDelivered / (batteryKwh as number)) * 100)
    : null;
  const ringProgress = batteryAware
    ? Math.max(
        0,
        Math.min(
          1,
          ((currentSoc as number) - (startingSoc as number)) /
            Math.max(1, (targetSoc as number) - (startingSoc as number)),
        ),
      )
    : Math.min(1, kwhDelivered / 30);
  const targetReached = batteryAware && (currentSoc as number) >= (targetSoc as number);

  return (
    <div className="space-y-4">
      <div className="rounded-3xl bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-700 p-5 text-white shadow-lg">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-white" />
          </span>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-50">
            Connected · charging
          </p>
        </div>
        <p className="mt-1 text-sm text-emerald-50">{subtitle}</p>
        <p className="text-[11px] text-emerald-100/80">Spot {spotId}</p>

        <div className="mt-4 grid place-items-center">
          <ChargeRing progress={ringProgress} color="#fef3c7" trackColor="rgba(255,255,255,0.18)" size={220}>
            <div className="text-center">
              {batteryAware ? (
                <>
                  <p className="font-mono text-6xl tabular-nums font-bold tracking-tight">
                    <AnimatedNumber value={currentSoc as number} decimals={0} />
                    <span className="text-2xl font-medium text-emerald-100/90">%</span>
                  </p>
                  <p className="mt-0.5 text-[11px] uppercase tracking-wider text-emerald-100/90">
                    {startingSoc}% → {targetSoc}% target
                  </p>
                </>
              ) : (
                <>
                  <p className="font-mono text-5xl tabular-nums font-bold tracking-tight">
                    <AnimatedNumber value={kwhDelivered} decimals={2} />
                  </p>
                  <p className="mt-0.5 text-xs uppercase tracking-wider text-emerald-100/90">
                    kWh delivered
                  </p>
                </>
              )}
            </div>
          </ChargeRing>
        </div>

        {targetReached && (
          <div className="mt-3 rounded-xl bg-white/15 px-3 py-2 text-center text-sm font-medium text-white">
            Target reached — feel free to end the session.
          </div>
        )}

        <div className="mt-2 grid grid-cols-3 divide-x divide-white/15 text-center">
          <Mini label="Session" value={`${mm}:${ss}`} />
          <Mini label="Live" value={`${liveKw.toFixed(1)} kW`} />
          <Mini label="Range" value={`+${Math.round(milesAdded)} mi`} />
        </div>
      </div>

      {/* Live power sparkline */}
      <div className="card">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-gray-500">Power output</p>
            <p className="font-mono text-2xl font-bold text-gray-900">
              <AnimatedNumber value={liveKw} decimals={1} /> kW
            </p>
          </div>
          <PowerGauge kw={liveKw} maxKw={ratedKw} size={110} />
        </div>
        <div className="mt-2 text-emerald-600">
          <PowerSparkline samples={samples} peakKw={ratedKw} height={70} />
        </div>
        <div className="mt-1 flex justify-between text-[10px] text-gray-400">
          <span>now − {samples.length}s</span>
          <span>peak {ratedKw} kW</span>
        </div>
      </div>

      {/* Vehicle + connector + robot */}
      <div className="card">
        {vehicleName && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-500">Vehicle</span>
            <span className="font-medium text-gray-900">{vehicleName}</span>
          </div>
        )}
        <div className={`${vehicleName ? "mt-2" : ""} flex items-center justify-between text-sm`}>
          <span className="text-gray-500">Connector</span>
          <span className="font-medium text-gray-900">{chargerPort || "—"} · live</span>
        </div>
        <div className="mt-2 flex items-center justify-between text-sm">
          <span className="text-gray-500">Robot</span>
          <span className="font-medium text-gray-900">{robotName || "—"}</span>
        </div>
      </div>

      {/* Environmental impact */}
      <div className="card bg-gradient-to-br from-green-50 to-emerald-50">
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-full bg-emerald-100 text-xl">
            🌱
          </div>
          <div className="flex-1">
            <p className="text-[10px] uppercase tracking-wider text-emerald-700">
              Environmental impact (this session)
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-900">
              <AnimatedNumber value={co2SavedKg} decimals={2} /> kg CO₂ saved
            </p>
            <p className="mt-0.5 text-xs text-emerald-800/70">
              ≈ {(co2SavedKg * 2.5).toFixed(1)} mi avoided in an ICE car
            </p>
          </div>
        </div>
      </div>

      <p className="text-center text-xs text-gray-500">
        Don't move your car. End the session whenever you're ready.
      </p>
    </div>
  );
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-2">
      <p className="font-mono text-base font-bold">{value}</p>
      <p className="text-[10px] uppercase tracking-wider text-emerald-100/80">{label}</p>
    </div>
  );
}

// ─── Complete ──────────────────────────────────────────────────────────────────
function CompleteView({
  subtitle,
  vehicleName,
  robotName,
  batteryKwh,
  startingSoc,
  priceCents,
  kwhDelivered,
  milesAdded,
  co2SavedKg,
  chargingSeconds,
}: {
  subtitle: string;
  vehicleName: string | null;
  robotName: string | null;
  batteryKwh: number | null;
  startingSoc: number | null;
  priceCents: number;
  kwhDelivered: number;
  milesAdded: number;
  co2SavedKg: number;
  chargingSeconds: number;
}) {
  const mm = String(Math.floor(chargingSeconds / 60)).padStart(2, "0");
  const ss = String(chargingSeconds % 60).padStart(2, "0");
  const endSoc =
    batteryKwh != null && startingSoc != null
      ? Math.min(100, Math.round(startingSoc + (kwhDelivered / batteryKwh) * 100))
      : null;
  return (
    <div className="space-y-4">
      <div className="card text-center">
        <div className="mx-auto mb-3 grid h-16 w-16 place-items-center rounded-full bg-green-100 text-3xl text-green-600">
          ✓
        </div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-green-700">
          Session complete
        </p>
        <h1 className="mt-1 text-2xl font-bold text-gray-900">All charged up</h1>
        {vehicleName && (
          <p className="mt-1 text-sm text-gray-700">
            <span className="font-semibold">{vehicleName}</span> · {subtitle}
          </p>
        )}
        {!vehicleName && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
        {endSoc != null && (
          <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
            {startingSoc}% → {endSoc}%
          </p>
        )}
        {robotName && (
          <p className="mt-3 text-xs text-gray-500">Served by {robotName} 🤖</p>
        )}
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Stat label="kWh" value={kwhDelivered.toFixed(2)} accent="text-brand-600" />
        <Stat label="miles" value={Math.round(milesAdded).toString()} accent="text-emerald-600" />
        <Stat label="kg CO₂ saved" value={co2SavedKg.toFixed(2)} accent="text-green-700" />
      </div>

      <div className="card">
        <dl className="space-y-2 text-sm">
          <Row label="Session length" value={`${mm}:${ss}`} />
          <Row label="Total charged" value={formatCents(priceCents)} bold />
        </dl>
      </div>
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="card text-center">
      <p className={`font-mono text-2xl font-bold tabular-nums ${accent}`}>{value}</p>
      <p className="mt-0.5 text-[10px] uppercase tracking-wider text-gray-500">{label}</p>
    </div>
  );
}

function Row({ label, value, bold = false }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex justify-between">
      <dt className="text-gray-500">{label}</dt>
      <dd className={bold ? "font-semibold text-gray-900" : "text-gray-900"}>{value}</dd>
    </div>
  );
}

// ─── Cancelled ─────────────────────────────────────────────────────────────────
function CancelledView({ priceCents }: { priceCents: number }) {
  return (
    <div className="card flex flex-1 flex-col items-center justify-center text-center">
      <div className="mb-4 grid h-20 w-20 place-items-center rounded-full bg-amber-100 text-4xl text-amber-600">
        ↺
      </div>
      <h1 className="mt-1 text-2xl font-bold text-gray-900">Call cancelled</h1>
      <p className="mt-2 text-gray-600">
        {formatCents(priceCents)} refunded to your balance.
      </p>
    </div>
  );
}
