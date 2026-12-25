"use client";

import { useEffect } from "react";

const RIPPLE_SELECTOR = [
  ".m3-btn",
  ".m3-chip",
  ".m3-fab",
  ".android-icon-btn",
  ".m3-drawer-btn",
  ".m3-prod-card",
  ".m3-harvest-card",
  ".m3-ticker-card",
  ".m3-add-squircle",
  ".m3-pill-step-btn",
  "a.m3-group-item",
  "button.m3-group-item",
].join(", ");

let lastPointer = { x: 0, y: 0, hasValue: false };

export function getLastPointerOrigin(): { x: number; y: number } {
  if (typeof window === "undefined") return { x: 0, y: 0 };
  if (lastPointer.hasValue) {
    return { x: lastPointer.x, y: lastPointer.y };
  }
  return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
}

/**
 * Global Material 3 Expressive tactile ink-wave ripple engine & pointer origin tracker.
 * Uses a single delegated listener and a non-clipping overlay so notification badges never clip.
 */
export function MotionEffects() {
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      lastPointer = { x: e.clientX, y: e.clientY, hasValue: true };

      if (e.button !== 0 && e.pointerType === "mouse") return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const rawTarget = e.target as HTMLElement | null;
      const host = rawTarget?.closest<HTMLElement>(RIPPLE_SELECTOR);
      if (!host) return;
      if (host.matches(":disabled") || host.getAttribute("aria-disabled") === "true") {
        return;
      }

      const rect = host.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      let clip = host.querySelector<HTMLSpanElement>(":scope > .m3-ripple-clip");
      if (!clip) {
        clip = document.createElement("span");
        clip.className = "m3-ripple-clip";
        clip.setAttribute("aria-hidden", "true");
        host.appendChild(clip);
      }

      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const maxX = Math.max(x, rect.width - x);
      const maxY = Math.max(y, rect.height - y);
      const diameter = Math.hypot(maxX, maxY) * 2.15;

      const wave = document.createElement("span");
      wave.className = "m3-ripple-wave";
      wave.style.left = `${x}px`;
      wave.style.top = `${y}px`;
      wave.style.width = `${diameter}px`;
      wave.style.height = `${diameter}px`;

      clip.appendChild(wave);
      window.setTimeout(() => {
        wave.remove();
        if (clip && clip.childElementCount === 0) {
          clip.remove();
        }
      }, 620);
    };

    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  return null;
}
