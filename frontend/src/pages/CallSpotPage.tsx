import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { api, ApiError } from "../api/client";
import { CHARGER_PORT_TYPES, Order, Spot, Vehicle } from "../api/types";
import { useAuth } from "../auth/useAuth";
import { formatCents } from "../util/money";

export default function CallSpotPage() {
  const { token, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const spotId = params.get("spot");

  const [spot, setSpot] = useState<Spot | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[] | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [startingSoc, setStartingSoc] = useState<number>(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [calling, setCalling] = useState(false);

  useEffect(() => {
    if (!spotId) {
      setError("This page was opened without a spot. Scan a QR code to start.");
      setLoading(false);
      return;
    }
    api
      .get<Spot>(`/spots/${encodeURIComponent(spotId)}`)
      .then(setSpot)
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : "Spot not found");
      })
      .finally(() => setLoading(false));
  }, [spotId]);

  useEffect(() => {
    if (!token) return;
    api
      .get<Vehicle[]>("/users/me/vehicles")
      .then((vs) => {
        setVehicles(vs);
        const d = vs.find((v) => v.is_default) ?? vs[0];
        setSelectedVehicleId(d?.id ?? null);
      })
      .catch(() => setVehicles([]));
  }, [token]);

  async function onCall() {
    if (!spotId) return;
    if (!token) {
      const next = `/call?spot=${encodeURIComponent(spotId)}`;
      navigate(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    setCalling(true);
    setError(null);
    try {
      const order = await api.post<Order>("/orders", {
        spot_id: spotId,
        vehicle_id: selectedVehicleId || undefined,
        starting_battery_percent: selectedVehicle?.battery_kwh ? startingSoc : undefined,
      });
      navigate(`/order/${order.id}`, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        const detail = err.detail as { required_cents?: number } | undefined;
        const required = detail?.required_cents ?? 0;
        const next = `/call?spot=${encodeURIComponent(spotId)}`;
        navigate(`/topup?required=${required}&next=${encodeURIComponent(next)}`);
        return;
      }
      setError(err instanceof ApiError ? err.message : "Call failed");
    } finally {
      setCalling(false);
    }
  }

  if (loading || authLoading) {
    return <div className="grid h-full place-items-center text-gray-500">Loading…</div>;
  }
  if (error && !spot) {
    return <p className="text-red-600">{error}</p>;
  }
  if (!spot) return null;

  const nextParam = `/call?spot=${encodeURIComponent(spot.id)}`;
  const selectedVehicle = vehicles?.find((v) => v.id === selectedVehicleId) || null;
  const selectedPort = selectedVehicle
    ? CHARGER_PORT_TYPES.find((p) => p.value === selectedVehicle.charger_port_type)
    : null;

  return (
    <div className="flex h-full flex-col">
      <div className="py-3 text-center">
        <p className="text-xl font-bold text-brand-700">Rollyy</p>
        <p className="text-xs text-gray-500">EV charging on demand</p>
      </div>

      <div className="card">
        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
          {spot.location_name ? "You're parked at" : "Parking spot"}
        </p>
        <h1 className="mt-1 text-2xl font-bold text-gray-900">
          {spot.location_name || spot.label}
        </h1>
        <p className="mt-1 font-mono text-sm text-gray-500">Spot {spot.id}</p>

        <ul className="mt-5 grid grid-cols-3 gap-2">
          <Stat label="Arrives" value={`~${spot.eta_minutes}m`} icon="⏱" />
          <Stat label="Charger" value={`${spot.charger_power_kw} kW`} icon="⚡" />
          <Stat label="Price" value={formatCents(spot.quote_cents)} icon="$" />
        </ul>

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      </div>

      {token && selectedVehicle && (
        <div className="card mt-3">
          <p className="text-[10px] uppercase tracking-wider text-gray-500">
            Charging your
          </p>
          <div className="mt-1 flex items-center justify-between">
            <div>
              <p className="font-semibold text-gray-900">{selectedVehicle.name}</p>
              <p className="text-xs text-gray-500">
                {selectedPort?.label || selectedVehicle.charger_port_type} port
                {selectedVehicle.battery_kwh
                  ? ` · ${selectedVehicle.battery_kwh} kWh · target ${selectedVehicle.target_charge_percent}%`
                  : ""}
              </p>
            </div>
            {vehicles && vehicles.length > 1 && (
              <select
                value={selectedVehicleId || ""}
                onChange={(e) => setSelectedVehicleId(e.target.value)}
                className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700"
              >
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {selectedVehicle.battery_kwh && (
            <div className="mt-4">
              <p className="text-[10px] uppercase tracking-wider text-gray-500">
                Battery now
              </p>
              <div className="mt-2 flex gap-2">
                {[10, 25, 50, 75].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setStartingSoc(pct)}
                    className={`flex-1 rounded-lg border px-2 py-1.5 text-sm font-medium ${
                      startingSoc === pct
                        ? "border-brand-600 bg-brand-50 text-brand-700"
                        : "border-gray-300 text-gray-700"
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-gray-500">
                Robot will stop near {selectedVehicle.target_charge_percent}%
                (~{Math.max(0, Math.round(
                  (selectedVehicle.battery_kwh *
                    (selectedVehicle.target_charge_percent - startingSoc)) /
                    100
                ))}{" "}
                kWh)
              </p>
            </div>
          )}
        </div>
      )}

      {!token && (
        <div className="card mt-4">
          <p className="text-sm font-semibold text-gray-800">First time?</p>
          <ul className="mt-2 space-y-1.5 text-sm text-gray-600">
            <Step n={1} text="Create your account & add funds" />
            <Step n={2} text="Tap Call robot — a robot drives to your car" />
            <Step n={3} text="It connects and charges while you're away" />
          </ul>
        </div>
      )}

      <div className="mt-auto space-y-3 pt-6">
        <button
          onClick={onCall}
          disabled={calling}
          className="btn-primary w-full text-lg"
        >
          {calling
            ? "Calling…"
            : token
              ? `Call robot — ${formatCents(spot.quote_cents)}`
              : "Continue"}
        </button>
        {!token && (
          <p className="text-center text-sm text-gray-600">
            Already a member?{" "}
            <Link
              to={`/login?next=${encodeURIComponent(nextParam)}`}
              className="font-semibold text-brand-700"
            >
              Log in
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, icon }: { label: string; value: string; icon: string }) {
  return (
    <li className="rounded-xl bg-gray-50 p-3 text-center">
      <p className="text-lg" aria-hidden>
        {icon}
      </p>
      <p className="text-base font-semibold text-gray-900">{value}</p>
      <p className="text-[10px] uppercase tracking-wider text-gray-500">{label}</p>
    </li>
  );
}

function Step({ n, text }: { n: number; text: string }) {
  return (
    <li className="flex items-start gap-2">
      <span className="font-bold text-brand-600">{n}.</span>
      <span>{text}</span>
    </li>
  );
}
