import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api, ApiError } from "../api/client";
import type { AutoTopupSettings } from "../api/types";
import { formatCents } from "../util/money";

export default function AutoTopupSection() {
  const [settings, setSettings] = useState<AutoTopupSettings | null>(null);
  const [threshold, setThreshold] = useState<number>(5);
  const [amount, setAmount] = useState<number>(25);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState<boolean>(false);

  useEffect(() => {
    api.get<AutoTopupSettings>("/users/me/auto-topup").then((s) => {
      setSettings(s);
      setThreshold(s.threshold_cents / 100);
      setAmount(s.amount_cents / 100);
    });
  }, []);

  if (!settings) return null;

  async function patch(body: Partial<AutoTopupSettings>) {
    setBusy(true);
    setError(null);
    try {
      const next = await api.patch<AutoTopupSettings>("/users/me/auto-topup", body);
      setSettings(next);
      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1500);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (amount <= threshold) {
      setError("Top-up amount must be greater than the threshold.");
      return;
    }
    await patch({
      threshold_cents: Math.round(threshold * 100),
      amount_cents: Math.round(amount * 100),
    });
  }

  return (
    <section className="card space-y-3">
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-full bg-brand-100 text-xl">
          ⚙️
        </div>
        <div className="flex-1">
          <h2 className="font-semibold text-gray-900">Auto top-up</h2>
          <p className="text-xs text-gray-500">
            Never get stranded — we'll refill your wallet when it runs low.
          </p>
        </div>
        {settings.card_saved && (
          <button
            type="button"
            onClick={() => patch({ enabled: !settings.enabled })}
            disabled={busy}
            className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors ${
              settings.enabled ? "bg-brand-600" : "bg-gray-300"
            }`}
            aria-pressed={settings.enabled}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                settings.enabled ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        )}
      </div>

      {!settings.card_saved ? (
        <div className="rounded-xl border border-dashed border-gray-300 p-3 text-sm text-gray-600">
          <p>
            Save a payment method first.{" "}
            <Link to="/topup" className="font-semibold text-brand-700">
              Top up →
            </Link>{" "}
            and tick "Save card for auto top-ups".
          </p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-gray-700">
                When balance drops below
              </span>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">
                  $
                </span>
                <input
                  type="number"
                  min={2}
                  max={100}
                  step={1}
                  value={threshold}
                  onChange={(e) => setThreshold(Number(e.target.value))}
                  disabled={!settings.enabled}
                  className="input pl-7"
                />
              </div>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-gray-700">
                Charge me
              </span>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">
                  $
                </span>
                <input
                  type="number"
                  min={5}
                  max={500}
                  step={1}
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  disabled={!settings.enabled}
                  className="input pl-7"
                />
              </div>
            </label>
          </div>
          {settings.enabled && (
            <p className="text-[11px] text-gray-500">
              Topping up {formatCents(amount * 100)} when balance drops below {formatCents(threshold * 100)}.
            </p>
          )}
          {error && <p className="text-xs text-red-600">{error}</p>}
          {savedFlash && <p className="text-xs text-green-700">Saved.</p>}
          {settings.enabled && (
            <button
              type="submit"
              disabled={busy}
              className="btn-secondary w-full text-sm"
            >
              {busy ? "Saving…" : "Update"}
            </button>
          )}
        </form>
      )}
    </section>
  );
}
