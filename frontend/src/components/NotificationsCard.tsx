import { useEffect, useState } from "react";

import {
  PushSupportState,
  getCurrentState,
  isPushSupported,
  subscribe,
  unsubscribe,
} from "../util/push";

export default function NotificationsCard() {
  const [state, setState] = useState<PushSupportState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<boolean>(
    () => localStorage.getItem("rollyy:notify-dismissed") === "1",
  );

  useEffect(() => {
    if (!isPushSupported()) {
      setState({ supported: false, permission: "unsupported", subscribed: false });
      return;
    }
    void getCurrentState().then(setState);
  }, []);

  if (!state) return null;
  if (!state.supported) return null;
  // If already subscribed (i.e. permission granted + push subscription exists),
  // show a small confirmation pill instead of the full card.
  if (state.subscribed) {
    return (
      <div className="flex items-center gap-2 rounded-2xl bg-brand-50 px-4 py-2.5 text-sm text-brand-800">
        <span className="text-base" aria-hidden>🔔</span>
        <span className="flex-1 font-medium">Notifications on</span>
        <button
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              setState(await unsubscribe());
            } catch (err) {
              setError(err instanceof Error ? err.message : "Couldn't disable");
            } finally {
              setBusy(false);
            }
          }}
          disabled={busy}
          className="text-xs font-semibold text-brand-700 underline-offset-2 hover:underline"
        >
          Turn off
        </button>
      </div>
    );
  }
  if (state.permission === "denied") {
    // The browser permission is blocked — there's no JS-recoverable path from
    // here; the user has to flip it in browser settings.
    if (dismissed) return null;
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <div className="flex items-start gap-3">
          <span className="text-lg" aria-hidden>🔕</span>
          <div className="flex-1">
            <p className="font-medium">Notifications are blocked</p>
            <p className="mt-0.5 text-xs text-amber-900/80">
              Enable them in your browser site settings to get arrival + complete alerts.
            </p>
          </div>
          <button
            onClick={() => {
              localStorage.setItem("rollyy:notify-dismissed", "1");
              setDismissed(true);
            }}
            className="text-xs text-amber-900"
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      </div>
    );
  }
  if (dismissed) return null;

  return (
    <div className="rounded-2xl border border-brand-200 bg-gradient-to-br from-white to-brand-50 p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-full bg-brand-100 text-xl">
          🔔
        </div>
        <div className="flex-1">
          <p className="font-semibold text-gray-900">Get alerts on your phone</p>
          <p className="mt-0.5 text-xs text-gray-600">
            We'll ping you when the robot connects and when your car is ready.
          </p>
        </div>
        <button
          onClick={() => {
            localStorage.setItem("rollyy:notify-dismissed", "1");
            setDismissed(true);
          }}
          className="text-gray-400"
          aria-label="Dismiss"
        >
          ×
        </button>
      </div>
      {error && <p className="mt-3 text-xs text-red-600">{error}</p>}
      <button
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            setState(await subscribe());
          } catch (err) {
            setError(err instanceof Error ? err.message : "Couldn't enable");
          } finally {
            setBusy(false);
          }
        }}
        disabled={busy}
        className="btn-primary mt-3 w-full"
      >
        {busy ? "Enabling…" : "Turn on notifications"}
      </button>
    </div>
  );
}
