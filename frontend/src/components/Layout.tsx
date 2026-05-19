import { Link, NavLink, Outlet } from "react-router-dom";

import { useAuth } from "../auth/useAuth";
import BalanceBadge from "./BalanceBadge";

export default function Layout() {
  const { token, logout } = useAuth();

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-xl font-bold text-brand-700">
            Rollyy
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            {token ? (
              <>
                <BalanceBadge />
                <NavLink
                  to="/topup"
                  className={({ isActive }) =>
                    isActive ? "text-brand-700 font-medium" : "text-gray-600 hover:text-gray-900"
                  }
                >
                  Top up
                </NavLink>
                <NavLink
                  to="/profile"
                  className={({ isActive }) =>
                    isActive ? "text-brand-700 font-medium" : "text-gray-600 hover:text-gray-900"
                  }
                >
                  Profile
                </NavLink>
                <button
                  onClick={logout}
                  className="text-gray-500 hover:text-gray-900"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login" className="text-gray-600 hover:text-gray-900">
                  Log in
                </NavLink>
                <NavLink
                  to="/register"
                  className="rounded-md bg-brand-600 px-3 py-1.5 text-white hover:bg-brand-700"
                >
                  Sign up
                </NavLink>
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="flex-1">
        <div className="mx-auto max-w-3xl px-4 py-6">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
