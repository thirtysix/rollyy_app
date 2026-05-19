import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";

import { api, ApiError } from "../api/client";
import type { ChargerPortType, TokenPair, User, VehicleType } from "../api/types";

interface AuthContextValue {
  token: string | null;
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (body: {
    email: string;
    password: string;
    vehicle: {
      name: string;
      vehicle_type: VehicleType;
      charger_port_type: ChargerPortType;
      notes?: string;
    };
  }) => Promise<void>;
  logout: () => void;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem("access_token"));
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshMe = useCallback(async () => {
    if (!localStorage.getItem("access_token")) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await api.get<User>("/auth/me");
      setUser(me);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        localStorage.removeItem("access_token");
        localStorage.removeItem("refresh_token");
        setToken(null);
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const storeTokens = (pair: TokenPair) => {
    localStorage.setItem("access_token", pair.access_token);
    localStorage.setItem("refresh_token", pair.refresh_token);
    setToken(pair.access_token);
  };

  const login = useCallback(
    async (email: string, password: string) => {
      const pair = await api.post<TokenPair>("/auth/login", { email, password });
      storeTokens(pair);
      await refreshMe();
    },
    [refreshMe],
  );

  const register = useCallback<AuthContextValue["register"]>(
    async (body) => {
      const pair = await api.post<TokenPair>("/auth/register", body);
      storeTokens(pair);
      await refreshMe();
    },
    [refreshMe],
  );

  const logout = useCallback(() => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ token, user, loading, login, register, logout, refreshMe }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
