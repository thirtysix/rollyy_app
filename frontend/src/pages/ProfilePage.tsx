import { FormEvent, useEffect, useState } from "react";

import { api, ApiError } from "../api/client";
import {
  Badge,
  CHARGER_PORT_TYPES,
  ChargerPortType,
  VEHICLE_TYPES,
  Vehicle,
  VehicleType,
} from "../api/types";
import { useAuth } from "../auth/useAuth";
import AutoTopupSection from "../components/AutoTopupSection";

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const [vehicles, setVehicles] = useState<Vehicle[] | null>(null);
  const [badges, setBadges] = useState<Badge[] | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  async function reload() {
    const [vs, bs] = await Promise.all([
      api.get<Vehicle[]>("/users/me/vehicles"),
      api.get<Badge[]>("/users/me/badges"),
    ]);
    setVehicles(vs);
    setBadges(bs);
  }
  useEffect(() => {
    void reload();
  }, []);

  if (!user) return null;

  return (
    <div className="space-y-5">
      <header className="card flex items-center gap-4">
        <div className="grid h-12 w-12 place-items-center rounded-full bg-brand-100 text-lg font-bold text-brand-700">
          {user.email[0].toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-semibold text-gray-900">{user.email}</h1>
          <p className="text-xs text-gray-500">Member</p>
        </div>
      </header>

      {badges && badges.length > 0 && <BadgesSection badges={badges} />}

      <section>
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500">
            Vehicles
          </h2>
          {!adding && !editingId && (
            <button
              onClick={() => setAdding(true)}
              className="text-sm font-semibold text-brand-700"
            >
              + Add
            </button>
          )}
        </div>

        {vehicles === null ? (
          <p className="text-sm text-gray-500">Loading…</p>
        ) : (
          <ul className="space-y-2">
            {vehicles.map((v) =>
              editingId === v.id ? (
                <li key={v.id}>
                  <VehicleForm
                    initial={v}
                    onCancel={() => setEditingId(null)}
                    onSaved={async () => {
                      setEditingId(null);
                      await reload();
                    }}
                    onDelete={
                      vehicles.length > 1
                        ? async () => {
                            if (!confirm(`Delete "${v.name}"?`)) return;
                            await api.delete(`/users/me/vehicles/${v.id}`);
                            setEditingId(null);
                            await reload();
                          }
                        : undefined
                    }
                  />
                </li>
              ) : (
                <li
                  key={v.id}
                  className="card cursor-pointer active:bg-gray-50"
                  onClick={() => setEditingId(v.id)}
                >
                  <VehicleRow vehicle={v} onSetDefault={async () => {
                    await api.post(`/users/me/vehicles/${v.id}/set-default`);
                    await reload();
                  }} />
                </li>
              ),
            )}
            {adding && (
              <li>
                <VehicleForm
                  onCancel={() => setAdding(false)}
                  onSaved={async () => {
                    setAdding(false);
                    await reload();
                  }}
                />
              </li>
            )}
          </ul>
        )}
      </section>

      <AutoTopupSection />

      <PasswordForm />

      <button onClick={logout} className="btn-secondary w-full">
        Log out
      </button>
    </div>
  );
}

function VehicleRow({
  vehicle,
  onSetDefault,
}: {
  vehicle: Vehicle;
  onSetDefault: () => void | Promise<void>;
}) {
  const port = CHARGER_PORT_TYPES.find((p) => p.value === vehicle.charger_port_type);
  const vtype = VEHICLE_TYPES.find((p) => p.value === vehicle.vehicle_type);
  return (
    <div className="flex items-start gap-3">
      <div className="grid h-12 w-12 flex-shrink-0 place-items-center rounded-2xl bg-brand-50 text-2xl">
        {VEHICLE_EMOJI[vehicle.vehicle_type] || "🚗"}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate font-semibold text-gray-900">{vehicle.name}</p>
          {vehicle.is_default && (
            <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-brand-700">
              Default
            </span>
          )}
        </div>
        <p className="text-xs text-gray-500">
          {vtype?.label} · {port?.label || vehicle.charger_port_type}
          {vehicle.battery_kwh ? ` · ${vehicle.battery_kwh} kWh · charge to ${vehicle.target_charge_percent}%` : ""}
        </p>
        {vehicle.notes && <p className="mt-1 text-xs text-gray-500">{vehicle.notes}</p>}
      </div>
      {!vehicle.is_default && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            void onSetDefault();
          }}
          className="text-xs font-semibold text-brand-700"
        >
          Make default
        </button>
      )}
    </div>
  );
}

function BadgesSection({ badges }: { badges: Badge[] }) {
  return (
    <section>
      <div className="mb-2 flex items-center justify-between px-1">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500">
          Badges
        </h2>
        <span className="text-xs text-gray-500">
          {badges.filter((b) => b.earned).length} of {badges.length}
        </span>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {badges.map((b) => (
          <BadgeTile key={b.key} badge={b} />
        ))}
      </div>
    </section>
  );
}

const BADGE_EMOJI: Record<string, string> = {
  first_spark: "⚡",
  regular: "🔁",
  power_user: "💪",
  road_tripper: "🛣️",
  green: "🌱",
  multi_ev: "🚗",
  explorer: "🧭",
  centurion: "💯",
};

function BadgeTile({ badge }: { badge: Badge }) {
  return (
    <div
      className={`flex flex-col items-center rounded-2xl p-2.5 text-center ring-1 ${
        badge.earned
          ? "bg-brand-50 ring-brand-200"
          : "bg-gray-50 ring-gray-200"
      }`}
      title={badge.description}
    >
      <div
        className={`grid h-10 w-10 place-items-center rounded-full text-xl ${
          badge.earned ? "bg-white" : "bg-gray-100 grayscale opacity-40"
        }`}
      >
        {BADGE_EMOJI[badge.key] || "🏅"}
      </div>
      <p
        className={`mt-1.5 text-[11px] font-semibold leading-tight ${
          badge.earned ? "text-brand-800" : "text-gray-500"
        }`}
      >
        {badge.name}
      </p>
      {!badge.earned && (
        <p className="mt-0.5 text-[10px] tabular-nums text-gray-400">
          {badge.progress}/{badge.target}
        </p>
      )}
    </div>
  );
}

const VEHICLE_EMOJI: Record<string, string> = {
  SEDAN: "🚙",
  SUV: "🚙",
  TRUCK: "🛻",
  VAN: "🚐",
  MOTORCYCLE: "🏍️",
  OTHER: "🚗",
};

function VehicleForm({
  initial,
  onSaved,
  onCancel,
  onDelete,
}: {
  initial?: Vehicle;
  onSaved: () => void | Promise<void>;
  onCancel: () => void;
  onDelete?: () => void | Promise<void>;
}) {
  const [name, setName] = useState(initial?.name || "");
  const [vehicleType, setVehicleType] = useState<VehicleType>(initial?.vehicle_type || "SEDAN");
  const [portType, setPortType] = useState<ChargerPortType>(initial?.charger_port_type || "NACS");
  const [notes, setNotes] = useState(initial?.notes || "");
  const [batteryKwh, setBatteryKwh] = useState<string>(
    initial?.battery_kwh != null ? String(initial.battery_kwh) : "",
  );
  const [targetPct, setTargetPct] = useState<number>(initial?.target_charge_percent ?? 80);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const battery = batteryKwh ? parseInt(batteryKwh, 10) : null;
      const body: Record<string, unknown> = {
        name: name || "My EV",
        vehicle_type: vehicleType,
        charger_port_type: portType,
        notes: notes.trim() || null,
        battery_kwh: battery && !Number.isNaN(battery) ? battery : null,
        target_charge_percent: targetPct,
      };
      if (initial) {
        await api.patch<Vehicle>(`/users/me/vehicles/${initial.id}`, body);
      } else {
        await api.post<Vehicle>("/users/me/vehicles", body);
      }
      await onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-3">
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-gray-700">Nickname</span>
        <input
          required
          maxLength={64}
          placeholder="e.g. Tess"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="input"
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-gray-700">Type</span>
          <select
            value={vehicleType}
            onChange={(e) => setVehicleType(e.target.value as VehicleType)}
            className="input"
          >
            {VEHICLE_TYPES.map((v) => (
              <option key={v.value} value={v.value}>
                {v.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-gray-700">Port</span>
          <select
            value={portType}
            onChange={(e) => setPortType(e.target.value as ChargerPortType)}
            className="input"
          >
            {CHARGER_PORT_TYPES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-gray-700">Notes</span>
        <textarea
          rows={2}
          placeholder="e.g. white Model 3, plate XYZ-7"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="input"
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-gray-700">
            Battery <span className="text-gray-400">(kWh)</span>
          </span>
          <input
            type="number"
            min={10}
            max={300}
            placeholder="e.g. 60"
            value={batteryKwh}
            onChange={(e) => setBatteryKwh(e.target.value)}
            className="input"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-gray-700">
            Charge to
          </span>
          <select
            value={targetPct}
            onChange={(e) => setTargetPct(Number(e.target.value))}
            className="input"
          >
            {[60, 70, 80, 90, 100].map((p) => (
              <option key={p} value={p}>{p}%</option>
            ))}
          </select>
        </label>
      </div>
      <p className="-mt-1 text-[11px] text-gray-500">
        Unlocks battery-aware "charged to X%" estimates during sessions.
      </p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="btn-primary flex-1">
          {busy ? "Saving…" : initial ? "Save changes" : "Add vehicle"}
        </button>
        <button type="button" onClick={onCancel} className="btn-secondary">
          Cancel
        </button>
      </div>
      {onDelete && (
        <button type="button" onClick={onDelete} className="btn-danger w-full">
          Delete vehicle
        </button>
      )}
    </form>
  );
}

function PasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    setError(null);
    try {
      await api.post<void>("/users/me/password", {
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setMsg("Password changed.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't change password");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-4">
      <h2 className="font-semibold">Change password</h2>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-gray-700">
          Current password
        </span>
        <input
          type="password"
          required
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className="input"
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-gray-700">
          New password (min 8 chars)
        </span>
        <input
          type="password"
          required
          minLength={8}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className="input"
        />
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {msg && <p className="text-sm text-green-700">{msg}</p>}
      <button type="submit" disabled={busy} className="btn-primary">
        {busy ? "Saving…" : "Update password"}
      </button>
    </form>
  );
}
