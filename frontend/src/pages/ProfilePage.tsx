import { FormEvent, useState } from "react";

import { api, ApiError } from "../api/client";
import { VEHICLE_TYPES, VehicleType, User } from "../api/types";
import { useAuth } from "../auth/useAuth";

export default function ProfilePage() {
  const { user, refreshMe } = useAuth();
  if (!user) return null;
  const { logout } = useAuth();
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
      <VehicleForm user={user} onSaved={refreshMe} />
      <PasswordForm />
      <button onClick={logout} className="btn-secondary w-full">
        Log out
      </button>
    </div>
  );
}

function VehicleForm({ user, onSaved }: { user: User; onSaved: () => Promise<void> }) {
  const [vehicleType, setVehicleType] = useState<VehicleType>(user.vehicle_type);
  const [vehicleNotes, setVehicleNotes] = useState(user.vehicle_notes || "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    setError(null);
    try {
      await api.patch<User>("/users/me", {
        vehicle_type: vehicleType,
        vehicle_notes: vehicleNotes,
      });
      await onSaved();
      setMsg("Saved.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={onSubmit}
      className="card space-y-4"
    >
      <h2 className="font-semibold">Vehicle</h2>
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
        <span className="mb-1 block text-sm font-medium text-gray-700">
          Notes (optional)
        </span>
        <textarea
          rows={3}
          value={vehicleNotes}
          onChange={(e) => setVehicleNotes(e.target.value)}
          className="input"
          placeholder="e.g. white Tesla Model 3, license ABC-123"
        />
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {msg && <p className="text-sm text-green-700">{msg}</p>}
      <button type="submit" disabled={busy} className="btn-primary">
        {busy ? "Saving…" : "Save"}
      </button>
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
    <form
      onSubmit={onSubmit}
      className="card space-y-4"
    >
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
