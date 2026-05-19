import { FormEvent, ReactNode, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { ApiError } from "../api/client";
import {
  CHARGER_PORT_TYPES,
  ChargerPortType,
  VEHICLE_TYPES,
  VehicleType,
} from "../api/types";
import { useAuth } from "../auth/useAuth";

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = params.get("next") || "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [vehicleName, setVehicleName] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleType>("SEDAN");
  const [portType, setPortType] = useState<ChargerPortType>("NACS");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await register({
        email,
        password,
        vehicle: {
          name: vehicleName || "My EV",
          vehicle_type: vehicleType,
          charger_port_type: portType,
          notes: notes.trim() || undefined,
        },
      });
      navigate(next, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Registration failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="py-6 text-center">
        <p className="text-3xl font-bold text-brand-700">Rollyy</p>
        <p className="mt-1 text-sm text-gray-500">Create your account</p>
      </div>

      <form onSubmit={onSubmit} className="space-y-5">
        <div className="card space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            Login
          </p>
          <Field label="Email">
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input"
            />
          </Field>
          <Field label="Password (min 8 chars)">
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input"
            />
          </Field>
        </div>

        <div className="card space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
            Your EV
          </p>
          <Field label="Nickname">
            <input
              type="text"
              required
              placeholder="e.g. Tess, Sparky"
              maxLength={64}
              value={vehicleName}
              onChange={(e) => setVehicleName(e.target.value)}
              className="input"
            />
          </Field>
          <Field label="Vehicle type">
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
          </Field>
          <Field label="Charging port">
            <select
              value={portType}
              onChange={(e) => setPortType(e.target.value as ChargerPortType)}
              className="input"
            >
              {CHARGER_PORT_TYPES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label} — {p.hint}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-gray-500">
              So we send the right adapter.
            </p>
          </Field>
          <Field label="Notes (optional)">
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="e.g. white Tesla Model 3, plate XYZ-7"
              className="input"
            />
          </Field>
        </div>

        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="submit" disabled={busy} className="btn-primary w-full">
          {busy ? "Creating…" : "Create account"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-gray-600">
        Already have an account?{" "}
        <Link
          to={`/login${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`}
          className="font-semibold text-brand-700"
        >
          Log in
        </Link>
      </p>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-gray-700">{label}</span>
      {children}
    </label>
  );
}
