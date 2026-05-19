import { Link } from "react-router-dom";

import { useAuth } from "../auth/useAuth";
import { formatCents } from "../util/money";

export default function BalanceBadge() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <Link
      to="/topup"
      className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5
                 text-sm font-semibold text-brand-700 active:bg-brand-100"
    >
      {formatCents(user.balance_cents)}
      <span className="text-xs text-brand-500" aria-hidden>+</span>
    </Link>
  );
}
