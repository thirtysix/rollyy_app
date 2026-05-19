import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { api } from "../api/client";
import type { Order, OrderStatus } from "../api/types";
import { formatCents } from "../util/money";

const STATUS_STYLES: Record<OrderStatus, string> = {
  REQUESTED: "bg-brand-50 text-brand-700",
  DISPATCHED: "bg-emerald-50 text-emerald-700",
  COMPLETED: "bg-gray-100 text-gray-700",
  CANCELLED: "bg-amber-50 text-amber-700",
};

const STATUS_LABEL: Record<OrderStatus, string> = {
  REQUESTED: "En route",
  DISPATCHED: "Charging",
  COMPLETED: "Complete",
  CANCELLED: "Cancelled",
};

export default function HistoryPage() {
  const [orders, setOrders] = useState<Order[] | null>(null);

  useEffect(() => {
    api.get<Order[]>("/orders").then(setOrders).catch(() => setOrders([]));
  }, []);

  if (orders === null) {
    return <p className="text-sm text-gray-500">Loading…</p>;
  }
  if (orders.length === 0) {
    return (
      <div className="card text-center">
        <p className="text-gray-600">No calls yet.</p>
        <p className="mt-1 text-sm text-gray-500">
          Scan a parking-spot QR code to dispatch a robot.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <h1 className="text-xl font-bold">History</h1>
      <ul className="space-y-2">
        {orders.map((o) => (
          <li key={o.id}>
            <Link
              to={`/order/${o.id}`}
              className="flex items-center justify-between rounded-xl bg-white p-4 shadow-sm
                         ring-1 ring-gray-100 active:bg-gray-50"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-gray-900">
                  {o.spot_location_name || o.spot_label || o.spot_id}
                </p>
                <p className="text-xs text-gray-500">
                  Spot {o.spot_id} · {new Date(o.created_at + "Z").toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                </p>
              </div>
              <div className="ml-3 flex flex-col items-end gap-1">
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${STATUS_STYLES[o.status]}`}
                >
                  {STATUS_LABEL[o.status]}
                </span>
                <span className="font-mono text-sm text-gray-700">
                  {formatCents(o.price_cents)}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
