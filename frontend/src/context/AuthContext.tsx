"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AgriLinkIntroSplash,
  triggerAgriLinkIntro,
} from "@/components/AgriLinkIntroSplash";
import { authApi, clearTokens, getAccessToken, saveTokens } from "@/lib/api";
import type { UpdateProfilePayload, User, UserRole } from "@/types/api";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string, redirectTo?: string | null) => Promise<void>;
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
  updateProfile: (payload: UpdateProfilePayload) => Promise<User>;
  refreshUser: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    let active = true;
    const init = async () => {
      const token = getAccessToken();
      if (!token) {
        if (active) setLoading(false);
        return;
      }
      try {
        const res = await authApi.me();
        if (active) setUser(res.data);
      } catch {
        clearTokens();
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    void init();
    const onSessionExpired = () => {
      if (active) setUser(null);
    };
    window.addEventListener("agrilink-session-expired", onSessionExpired);
    return () => {
      active = false;
      window.removeEventListener("agrilink-session-expired", onSessionExpired);
    };
  }, []);

  const login = async (
    email: string,
    password: string,
    redirectTo?: string | null
  ) => {
    const res = await authApi.signIn(email.trim(), password);
    saveTokens(res.data.tokens.access_token, res.data.tokens.refresh_token);
    setUser(res.data.user);
    triggerAgriLinkIntro();
    if (redirectTo === null) return;
    if (redirectTo) {
      router.replace(redirectTo);
      return;
    }
    router.replace(res.data.user.role === "FARMER" ? "/farmer" : "/");
  };

  const register = async (payload: Parameters<AuthContextValue["register"]>[0]) => {
    const res = await authApi.signUp({
      ...payload,
      name: payload.name.trim(),
      email: payload.email.trim(),
      phone: payload.phone.trim(),
    });
    saveTokens(res.data.tokens.access_token, res.data.tokens.refresh_token);
    setUser(res.data.user);
    triggerAgriLinkIntro();
    router.replace(res.data.user.role === "FARMER" ? "/farmer" : "/buyer");
  };

  const updateProfile = async (payload: UpdateProfilePayload): Promise<User> => {
    const res = await authApi.updateMe(payload);
    setUser(res.data);
    return res.data;
  };

  const refreshUser = async () => {
    const token = getAccessToken();
    if (!token) return;
    try {
      const res = await authApi.me();
      setUser(res.data);
    } catch {
      // Ignore refresh failures
    }
  };

  const logout = () => {
    clearTokens();
    if (typeof window !== "undefined") {
      try {
        [
          "agrilink_m3_cart_v2",
          "agrilink_m3_chats_v1",
          "agrilink_m3_product_overrides_v1",
          "agrilink_m3_reviews_v1",
          "agrilink_m3_order_meta_v1",
          "agrilink_m3_farm_profile_v1",
          "agrilink_m3_bank_account_v1",
        ].forEach((k) => localStorage.removeItem(k));
        window.dispatchEvent(new Event("agrilink-logout"));
      } catch {
        // Ignore storage errors
      }
    }
    setUser(null);
    router.replace("/login");
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, updateProfile, refreshUser, logout }}
    >
      <AgriLinkIntroSplash />
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth harus dipakai di dalam AuthProvider");
  return ctx;
}
