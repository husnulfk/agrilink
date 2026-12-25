"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

const INTRO_EVENT = "agrilink-play-intro";
const LETTERS = [
  { ch: "a", delay: "1.00s" },
  { ch: "g", delay: "1.06s" },
  { ch: "r", delay: "1.12s" },
  { ch: "i", delay: "1.18s" },
  { ch: "l", delay: "1.24s" },
  { ch: "i", delay: "1.30s" },
  { ch: "n", delay: "1.36s" },
  { ch: "k", delay: "1.42s" },
];

export function triggerAgriLinkIntro(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(INTRO_EVENT));
}

export function AgriLinkIntroSplash() {
  const [playId, setPlayId] = useState(0);
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);
  const autoTimerRef = useRef<number | null>(null);
  const removeTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (autoTimerRef.current) {
      window.clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
    if (removeTimerRef.current) {
      window.clearTimeout(removeTimerRef.current);
      removeTimerRef.current = null;
    }
  }, []);

  const dismiss = useCallback(() => {
    clearTimers();
    setExiting(true);
    removeTimerRef.current = window.setTimeout(() => {
      setVisible(false);
      setExiting(false);
    }, 700);
  }, [clearTimers]);

  useEffect(() => {
    const onPlay = () => {
      clearTimers();
      setExiting(false);
      setVisible(true);
      setPlayId((n) => n + 1);

      const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
      autoTimerRef.current = window.setTimeout(
        dismiss,
        reducedMotion ? 900 : 2800
      );
    };

    window.addEventListener(INTRO_EVENT, onPlay);
    return () => {
      window.removeEventListener(INTRO_EVENT, onPlay);
      clearTimers();
    };
  }, [clearTimers, dismiss]);

  if (!visible) return null;

  return (
    <div
      key={playId}
      id="al-splash"
      role="status"
      aria-label="AgriLink — Pasar hasil tani untuk bisnis"
      className={exiting ? "al-keluar" : undefined}
      onClick={dismiss}
      title="Ketuk untuk lewati"
    >
      <div className="al-stage">
        <div className="al-lockup">
          <svg className="al-mark" viewBox="0 0 200 200" aria-hidden="true">
            <path
              className="al-daun"
              d="M0 96A96 96 0 0 1 96 0A96 96 0 0 1 0 96Z"
              fill="#17603A"
            />
            <g className="al-tomat">
              <circle cx="152" cy="52" r="44" fill="#E04E39" />
            </g>
            <path
              className="al-tangkai"
              d="M152 18A24 24 0 0 1 176 0A24 24 0 0 1 152 18Z"
              fill="#17603A"
            />
            <path
              className="al-garis al-garis2"
              d="M0 152A48 48 0 0 1 96 152Z"
              fill="#F4B63F"
            />
            <path
              className="al-garis"
              d="M0 200A48 48 0 0 1 96 200Z"
              fill="#F4B63F"
            />
            <rect
              className="al-kotak"
              x="104"
              y="104"
              width="96"
              height="96"
              rx="20"
              fill="#B9DD6B"
            />
            <g
              className="al-arah"
              fill="none"
              stroke="#142019"
              strokeWidth="12"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path
                className="al-panah"
                pathLength={1}
                d="M130 174L170 134"
              />
              <path
                className="al-panah al-panah2"
                pathLength={1}
                d="M140 132H172V164"
              />
            </g>
          </svg>
          <div className="al-word" aria-label="agrilink">
            {LETTERS.map((item, idx) => (
              <span
                key={`${item.ch}-${idx}`}
                aria-hidden="true"
                style={{ "--d": item.delay } as React.CSSProperties}
              >
                {item.ch}
              </span>
            ))}
          </div>
        </div>
        <p className="al-tag">Pasar hasil tani untuk bisnis</p>
      </div>
    </div>
  );
}
