"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

interface ThemeContextValue {
  dark: boolean;
  toggleDark: () => void;
  showSnack: (message: string) => void;
}

const THEME_KEY = "agrilink_m3_theme";

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [dark, setDark] = useState(false);
  const [snackMsg, setSnackMsg] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === "dark") {
        document.documentElement.classList.add("m3-dark");
        document.documentElement.classList.remove("m3-light");
        Promise.resolve().then(() => setDark(true));
      } else {
        document.documentElement.classList.add("m3-light");
        document.documentElement.classList.remove("m3-dark");
      }
    } catch {
      document.documentElement.classList.add("m3-light");
    }
  }, []);

  const toggleDark = useCallback(() => {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("m3-dark", next);
      document.documentElement.classList.toggle("m3-light", !next);
      try {
        localStorage.setItem(THEME_KEY, next ? "dark" : "light");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const hideSnack = useCallback(() => {
    setSnackMsg(null);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const showSnack = useCallback((message: string) => {
    setSnackMsg(message);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setSnackMsg(null);
      timerRef.current = null;
    }, 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  return (
    <ThemeContext.Provider value={{ dark, toggleDark, showSnack }}>
      <div className={`m3-root ${dark ? "m3-dark" : "m3-light"}`}>
        {children}
        {snackMsg ? (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-[70] flex items-center gap-4 px-5 py-3.5 rounded-xl text-base max-w-md w-[calc(100%-2rem)]"
            style={{
              backgroundColor: "var(--m3-inverse)",
              color: "var(--m3-on-inverse)",
              boxShadow: "var(--m3-elev-3)",
            }}
          >
            <span className="flex-1">{snackMsg}</span>
            <button
              type="button"
              onClick={hideSnack}
              className="bg-transparent border-none text-sm font-medium cursor-pointer shrink-0"
              style={{ color: "var(--m3-inverse-primary)" }}
            >
              Tutup
            </button>
          </div>
        ) : null}
      </div>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme harus dipakai di dalam ThemeProvider");
  return ctx;
}
