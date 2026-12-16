"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authApi, clearTokens, getAccessToken, saveTokens } from "@/lib/api";
import type { User, UserRole } from "@/types/api";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
    role: UserRole;
    district: string;
    regency: string;
    lat: number;
    lng: number;
  }) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const token = getAccessToken();
    if (!token) {
      setLoading(false);
      return;
    }
    authApi
      .me()
      .then((res) => setUser(res.data))
      .catch(() => {
        clearTokens();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const res = await authApi.signIn(email, password);
    saveTokens(res.data.tokens.access_token, res.data.tokens.refresh_token);
    setUser(res.data.user);
    router.push(res.data.user.role === "FARMER" ? "/farmer" : "/buyer");
  };

  const register = async (payload: Parameters<AuthContextValue["register"]>[0]) => {
    const res = await authApi.signUp(payload);
    saveTokens(res.data.tokens.access_token, res.data.tokens.refresh_token);
    setUser(res.data.user);
    router.push(res.data.user.role === "FARMER" ? "/farmer" : "/buyer");
  };

  const logout = () => {
    clearTokens();
    setUser(null);
    router.push("/login");
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam AuthProvider");
  return ctx;
}