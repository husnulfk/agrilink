"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  MotionEffects,
  getLastPointerOrigin,
} from "@/components/MotionEffects";

type ViewTransitionDoc = Document & {
  startViewTransition?: (cb: () => void) => { ready: Promise<void> };
};

function runThemeWarpTransition(applyDomChange: () => void) {
  if (typeof window === "undefined") {
    applyDomChange();
    return;
  }
  const doc = document as ViewTransitionDoc;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!doc.startViewTransition || reduced) {
    applyDomChange();
    return;
  }

  const { x, y } = getLastPointerOrigin();
  const maxRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  try {
    const transition = doc.startViewTransition(applyDomChange);
    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${maxRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 520,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            pseudoElement: "::view-transition-new(root)",
          }
        );
      })
      .catch(() => {});
  } catch {
    applyDomChange();
  }
}

export type DynamicPaletteId =
  | "agrilink"
  | "lembang"
  | "ciwidey"
  | "priangan"
  | "olive";

export interface ThemePreviewTokens {
  bg: string;
  card: string;
  accent: string;
  onAccent: string;
  line1: string;
  line2: string;
  border: string;
}

export interface PalettePreset {
  id: DynamicPaletteId;
  name: string;
  hex: string;
  preview: {
    light: ThemePreviewTokens;
    dark: ThemePreviewTokens;
  };
}

export const DYNAMIC_PALETTES: PalettePreset[] = [
  {
    id: "agrilink",
    name: "AgriLink",
    hex: "#B4DF6A",
    preview: {
      light: {
        bg: "#F4F5EF",
        card: "#E5E8DD",
        accent: "#165B33",
        onAccent: "#FFFFFF",
        line1: "#414B42",
        line2: "#9AA597",
        border: "#C0C8BA",
      },
      dark: {
        bg: "#141D17",
        card: "#202C24",
        accent: "#B4DF6A",
        onAccent: "#141D17",
        line1: "#C0CBC1",
        line2: "#5C6D60",
        border: "#344238",
      },
    },
  },
  {
    id: "lembang",
    name: "Hijau Lembang",
    hex: "#1B6B3A",
    preview: {
      light: {
        bg: "#F1F5F0",
        card: "#E1E8E0",
        accent: "#1B6B3A",
        onAccent: "#FFFFFF",
        line1: "#414942",
        line2: "#98A49A",
        border: "#BFC8BE",
      },
      dark: {
        bg: "#101411",
        card: "#1C211D",
        accent: "#86DA9E",
        onAccent: "#00391A",
        line1: "#C1C9C0",
        line2: "#556157",
        border: "#364038",
      },
    },
  },
  {
    id: "ciwidey",
    name: "Daun Teh Ciwidey",
    hex: "#006A60",
    preview: {
      light: {
        bg: "#EFF4F2",
        card: "#E0E8E6",
        accent: "#006A60",
        onAccent: "#FFFFFF",
        line1: "#3F4947",
        line2: "#93A3A0",
        border: "#BEC9C6",
      },
      dark: {
        bg: "#101413",
        card: "#1B2120",
        accent: "#7AD7C9",
        onAccent: "#003731",
        line1: "#BEC9C6",
        line2: "#52605E",
        border: "#34403E",
      },
    },
  },
  {
    id: "priangan",
    name: "Tanah Priangan",
    hex: "#386A20",
    preview: {
      light: {
        bg: "#F2F5ED",
        card: "#E3E9DC",
        accent: "#386A20",
        onAccent: "#FFFFFF",
        line1: "#43483E",
        line2: "#98A190",
        border: "#C3C8BC",
      },
      dark: {
        bg: "#11140F",
        card: "#1D211B",
        accent: "#9DD67D",
        onAccent: "#103800",
        line1: "#C3C8BC",
        line2: "#575F52",
        border: "#384034",
      },
    },
  },
  {
    id: "olive",
    name: "Olive Panen",
    hex: "#4D662A",
    preview: {
      light: {
        bg: "#F2F4EC",
        card: "#E3E6DC",
        accent: "#4D662A",
        onAccent: "#FFFFFF",
        line1: "#44483D",
        line2: "#9AA08F",
        border: "#C5C8BA",
      },
      dark: {
        bg: "#12140E",
        card: "#1E201A",
        accent: "#B3D188",
        onAccent: "#213600",
        line1: "#C5C8BA",
        line2: "#5B6051",
        border: "#3B3F33",
      },
    },
  },
];

interface SnackState {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface ThemeContextValue {
  dark: boolean;
  toggleDark: () => void;
  palette: DynamicPaletteId;
  setPalette: (id: DynamicPaletteId) => void;
  railExpanded: boolean;
  toggleRailExpanded: () => void;
  showSnack: (
    message: string,
    actionLabel?: string,
    onAction?: () => void
  ) => void;
}

const THEME_KEY = "agrilink_m3_theme";
const PALETTE_KEY = "agrilink_m3_palette";
const RAIL_KEY = "agrilink_m3_rail_expanded";

const ThemeContext = createContext<ThemeContextValue | null>(null);

function isValidPalette(val: string | null): val is DynamicPaletteId {
  return (
    val === "agrilink" ||
    val === "lembang" ||
    val === "ciwidey" ||
    val === "priangan" ||
    val === "olive"
  );
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [dark, setDark] = useState(false);
  const [palette, setPaletteState] = useState<DynamicPaletteId>("agrilink");
  const [railExpanded, setRailExpanded] = useState(false);
  const [snack, setSnack] = useState<SnackState | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem(THEME_KEY);
      const savedPalette = localStorage.getItem(PALETTE_KEY);
      const savedRail = localStorage.getItem(RAIL_KEY);
      const isDark = savedTheme === "dark";
      const nextPalette: DynamicPaletteId = isValidPalette(savedPalette)
        ? savedPalette
        : "agrilink";

      document.documentElement.setAttribute(
        "data-theme",
        isDark ? "dark" : "light"
      );
      document.documentElement.setAttribute("data-palette", nextPalette);
      document.documentElement.classList.toggle("m3-dark", isDark);
      document.documentElement.classList.toggle("m3-light", !isDark);

      Promise.resolve().then(() => {
        setDark(isDark);
        setPaletteState(nextPalette);
        if (savedRail === "true") setRailExpanded(true);
      });
    } catch {
      document.documentElement.setAttribute("data-theme", "light");
      document.documentElement.setAttribute("data-palette", "agrilink");
      document.documentElement.classList.add("m3-light");
    }
  }, []);

  const toggleDark = useCallback(() => {
    setDark((prev) => {
      const next = !prev;
      runThemeWarpTransition(() => {
        document.documentElement.setAttribute(
          "data-theme",
          next ? "dark" : "light"
        );
        document.documentElement.classList.toggle("m3-dark", next);
        document.documentElement.classList.toggle("m3-light", !next);
      });
      try {
        localStorage.setItem(THEME_KEY, next ? "dark" : "light");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const setPalette = useCallback((id: DynamicPaletteId) => {
    setPaletteState(id);
    runThemeWarpTransition(() => {
      document.documentElement.setAttribute("data-palette", id);
    });
    try {
      localStorage.setItem(PALETTE_KEY, id);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleRailExpanded = useCallback(() => {
    setRailExpanded((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(RAIL_KEY, next ? "true" : "false");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const hideSnack = useCallback(() => {
    setSnack(null);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const showSnack = useCallback(
    (message: string, actionLabel?: string, onAction?: () => void) => {
      setSnack({ message, actionLabel, onAction });
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setSnack(null);
        timerRef.current = null;
      }, 3600);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        dark,
        toggleDark,
        palette,
        setPalette,
        railExpanded,
        toggleRailExpanded,
        showSnack,
      }}
    >
      <div className={`m3-root ${dark ? "m3-dark" : "m3-light"}`}>
        <MotionEffects />
        {children}
        {snack ? (
          <div
            key={snack.message}
            role="status"
            aria-live="polite"
            className="m3-snack-enter fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-[80] flex items-center gap-4 px-5 py-3 rounded-[16px] text-sm sm:text-base max-w-md w-[calc(100%-2rem)]"
            style={{
              backgroundColor: "var(--md-sys-color-inverse-surface)",
              color: "var(--md-sys-color-inverse-on-surface)",
              boxShadow: "0 12px 32px rgba(0, 0, 0, 0.28)",
            }}
          >
            <span className="flex-1">{snack.message}</span>
            {snack.actionLabel && snack.onAction ? (
              <button
                type="button"
                onClick={() => {
                  const fn = snack.onAction;
                  hideSnack();
                  fn?.();
                }}
                className="font-display bg-transparent border-none text-sm font-bold cursor-pointer shrink-0"
                style={{ color: "var(--md-sys-color-inverse-primary)" }}
              >
                {snack.actionLabel}
              </button>
            ) : (
              <button
                type="button"
                onClick={hideSnack}
                className="font-display bg-transparent border-none text-sm font-bold cursor-pointer shrink-0"
                style={{ color: "var(--md-sys-color-inverse-primary)" }}
              >
                Tutup
              </button>
            )}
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
