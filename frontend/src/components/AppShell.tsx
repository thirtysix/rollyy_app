import { Link, Outlet } from "react-router-dom";

import BalanceBadge from "./BalanceBadge";
import BottomNav from "./BottomNav";

export default function AppShell() {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col">
      <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/95 backdrop-blur safe-pt">
        <div className="flex items-center justify-between px-4 py-3">
          <Link to="/" className="text-lg font-bold tracking-tight text-brand-700">
            Rollyy
          </Link>
          <BalanceBadge />
        </div>
      </header>
      <main className="flex-1 px-4 pt-4 pb-24">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
