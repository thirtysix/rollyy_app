import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, Stripe } from "@stripe/stripe-js";
import { FormEvent, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { api, ApiError } from "../api/client";
import type { CreateIntentOut } from "../api/types";
import { useAuth } from "../auth/useAuth";
import { formatCents } from "../util/money";

const PRESETS = [1000, 2500, 5000];

export default function TopUpPage() {
  const [params] = useSearchParams();
  const required = Number(params.get("required") || 0);
  const next = params.get("next") || "/";

  const initialAmount = required
    ? PRESETS.find((p) => p >= required) ?? required
    : PRESETS[0];

  const [amount, setAmount] = useState<number>(initialAmount);
  const [saveCard, setSaveCard] = useState<boolean>(false);
  const [intent, setIntent] = useState<CreateIntentOut | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stripePromise, setStripePromise] = useState<Promise<Stripe | null> | null>(null);

  async function startIntent(amountCents: number) {
    setError(null);
    setIntent(null);
    try {
      const result = await api.post<CreateIntentOut>("/payments/create-intent", {
        amount_cents: amountCents,
        save_card: saveCard,
      });
      setIntent(result);
      setStripePromise(loadStripe(result.publishable_key));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't start payment");
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Top up</h1>
      {required > 0 && (
        <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
          You need at least {formatCents(required)} to call the robot.
        </p>
      )}

      {!intent && (
        <div className="space-y-4 card">
          <div className="flex gap-2">
            {PRESETS.map((p) => (
              <button
                key={p}
                onClick={() => setAmount(p)}
                className={`flex-1 rounded-md border px-3 py-2 text-sm font-medium ${
                  amount === p
                    ? "border-brand-600 bg-brand-50 text-brand-700"
                    : "border-gray-300 text-gray-700"
                }`}
              >
                {formatCents(p)}
              </button>
            ))}
          </div>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-gray-700">
              Amount (USD)
            </span>
            <input
              type="number"
              min={5}
              max={500}
              step={1}
              value={(amount / 100).toFixed(2)}
              onChange={(e) => setAmount(Math.round(Number(e.target.value) * 100))}
              className="input"
            />
          </label>
          <label className="flex items-start gap-3 rounded-xl bg-gray-50 p-3">
            <input
              type="checkbox"
              checked={saveCard}
              onChange={(e) => setSaveCard(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
            />
            <span className="text-sm text-gray-700">
              <span className="font-medium">Save card for auto top-ups</span>
              <span className="ml-1 block text-xs text-gray-500">
                We can refill your wallet automatically when it runs low.
              </span>
            </span>
          </label>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            onClick={() => startIntent(amount)}
            disabled={amount < 500}
            className="btn-primary w-full"
          >
            Continue
          </button>
        </div>
      )}

      {intent && stripePromise && (
        <Elements
          stripe={stripePromise}
          options={{ clientSecret: intent.client_secret }}
        >
          <PayForm amountCents={intent.amount_cents} next={next} />
        </Elements>
      )}
    </div>
  );
}

function PayForm({ amountCents, next }: { amountCents: number; next: string }) {
  const stripe = useStripe();
  const elements = useElements();
  const { refreshMe } = useAuth();
  const navigate = useNavigate();

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // After confirmPayment succeeds the webhook may take a moment. Poll /me until
  // the balance reflects the credit, then bounce to `next`.
  useEffect(() => {
    if (!success) return;
    let cancelled = false;
    let attempts = 0;
    const tick = async () => {
      attempts += 1;
      await refreshMe();
      if (cancelled) return;
      if (attempts < 10) {
        setTimeout(tick, 1000);
      } else {
        navigate(next, { replace: true });
      }
    };
    tick();
    return () => {
      cancelled = true;
    };
  }, [success, refreshMe, navigate, next]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    setError(null);
    const { error: stripeError, paymentIntent } = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
    });
    if (stripeError) {
      setError(stripeError.message || "Payment failed");
      setBusy(false);
      return;
    }
    if (paymentIntent?.status === "succeeded") {
      setSuccess(true);
    } else {
      setError(`Unexpected payment status: ${paymentIntent?.status}`);
      setBusy(false);
    }
  }

  if (success) {
    return (
      <div className="rounded-xl bg-white p-6 text-center shadow-sm">
        <div className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-full bg-green-100 text-2xl text-green-600">
          ✓
        </div>
        <p className="font-medium">Payment received</p>
        <p className="mt-1 text-sm text-gray-600">
          Crediting {formatCents(amountCents)} to your balance…
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-4 card"
    >
      <PaymentElement
        options={{
          layout: "tabs",
          wallets: { applePay: "auto", googlePay: "auto" },
        }}
      />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={!stripe || busy}
        className="btn-primary w-full"
      >
        {busy ? "Processing…" : `Pay ${formatCents(amountCents)}`}
      </button>
    </form>
  );
}
