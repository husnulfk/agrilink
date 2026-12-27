"use client";

import React, {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Check, ChevronDown, Sparkles } from "lucide-react";
import "./ThoughtLine.css";

export type ThoughtLineGlyph = "sparkle" | "dot" | "none" | ReactNode;

export interface ThoughtLineProps {
  label?: string;
  doneLabel?: string;
  renderLabel?: (text: string, working: boolean) => ReactNode;
  glyph?: ThoughtLineGlyph;
  steps?: string[];
  detailNote?: string;
  collapsible?: boolean;
  collapseOnSettle?: boolean;
  color?: string;
  glyphColor?: string;
  fontSize?: number;
  breathPeriod?: number;
  breathDepth?: number;
  shimmer?: boolean;
  shimmerDuration?: number;
  settleDuration?: number;
  settleBlur?: number;
  working?: boolean;
  settleAfter?: number;
  elapsed?: number;
  showTimer?: boolean;
  onSettle?: (seconds: number) => void;
  className?: string;
  style?: CSSProperties;
}

const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const EASE_IN_OUT = "cubic-bezier(0.77, 0, 0.175, 1)";
const GLYPH_DONE = 0.62;
const EMPTY_STEPS: string[] = [];

const fmt = (ds: number) =>
  ds < 600
    ? `${(ds / 10).toFixed(1)}s`
    : `${Math.floor(ds / 600)}m ${((ds % 600) / 10).toFixed(1)}s`;

const spoken = (ds: number) =>
  ds < 600
    ? `${(ds / 10).toFixed(1)} detik`
    : `${Math.floor(ds / 600)} menit ${((ds % 600) / 10).toFixed(1)} detik`;

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    Promise.resolve().then(() => setReduced(mq.matches));
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return reduced;
}

export const ThoughtLine: React.FC<ThoughtLineProps> = ({
  label = "Berpikir…",
  doneLabel = "",
  renderLabel,
  glyph = "sparkle",
  steps = EMPTY_STEPS,
  detailNote,
  collapsible = true,
  collapseOnSettle = true,
  color = "var(--md-sys-color-on-surface)",
  glyphColor = "var(--md-sys-color-primary)",
  fontSize = 13,
  breathPeriod = 1.6,
  breathDepth = 0.45,
  shimmer = true,
  shimmerDuration = 1.8,
  settleDuration = 350,
  settleBlur = 2,
  working = true,
  settleAfter = 0,
  elapsed,
  showTimer = true,
  onSettle,
  className = "",
  style,
}) => {
  const reduce = usePrefersReducedMotion();
  const [autoSettled, setAutoSettled] = useState(false);
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  const [prevWorkingProp, setPrevWorkingProp] = useState(working);

  // Idiomatic React 19 state reset when `working` prop changes (no setState inside useEffect)
  if (working !== prevWorkingProp) {
    setPrevWorkingProp(working);
    if (working) {
      setAutoSettled(false);
    }
    setUserOpen(null);
  }

  const isWorking = working && !autoSettled;
  const open = !collapsible
    ? true
    : userOpen !== null
    ? userOpen
    : isWorking
    ? true
    : !collapseOnSettle;

  const doneText = doneLabel || (showTimer ? "Selesai dalam" : "Selesai");
  const hasTrace = steps.length > 0;
  const depth = reduce ? 0 : breathDepth;
  const periodMs = (reduce ? breathPeriod * 1.5 : breathPeriod) * 1000;
  const trough = 1 - depth;
  const sheen = shimmer && !reduce;

  const glyphRef = useRef<HTMLSpanElement>(null);
  const breathRef = useRef<HTMLSpanElement>(null);
  const chevronRef = useRef<HTMLSpanElement>(null);
  const timerRef = useRef<HTMLSpanElement>(null);
  const stackRef = useRef<HTMLSpanElement>(null);
  const workRef = useRef<HTMLSpanElement>(null);
  const doneRef = useRef<HTMLSpanElement>(null);
  const dsRef = useRef(elapsed != null ? Math.round(elapsed * 10) : 0);
  const prevWorkingRef = useRef(isWorking);
  const onSettleRef = useRef(onSettle);

  useEffect(() => {
    onSettleRef.current = onSettle;
  }, [onSettle]);

  // Breathing opacity animations via native Web Animations API
  useEffect(() => {
    const glyphEl = glyphRef.current;
    const breathEl = breathRef.current;
    if (!breathEl) return;

    const anims: Animation[] = [];
    let cancelled = false;

    const runLoop = (el: HTMLElement, delayMs: number) => {
      if (typeof el.animate !== "function") return;
      const a = el.animate(
        [{ opacity: trough }, { opacity: 1 }, { opacity: trough }],
        {
          duration: periodMs,
          easing: EASE_IN_OUT,
          iterations: Infinity,
          delay: delayMs,
        }
      );
      anims.push(a);
    };

    if (isWorking) {
      if (depth > 0) {
        if (sheen && typeof breathEl.animate === "function") {
          anims.push(
            breathEl.animate([{ opacity: 1 }], {
              duration: 200,
              easing: EASE_OUT,
              fill: "forwards",
            })
          );
        }
        if (glyphEl && typeof glyphEl.animate === "function") {
          const lead = glyphEl.animate([{ opacity: trough }], {
            duration: 200,
            easing: EASE_OUT,
            fill: "forwards",
          });
          anims.push(lead);
          lead.finished
            .then(() => {
              if (cancelled) return;
              runLoop(glyphEl, 0);
              if (!sheen) runLoop(breathEl, 140);
            })
            .catch(() => {});
        } else if (!sheen) {
          runLoop(breathEl, 140);
        }
      } else {
        if (glyphEl) glyphEl.style.opacity = "1";
        breathEl.style.opacity = "1";
      }
    } else {
      if (glyphEl && typeof glyphEl.animate === "function") {
        anims.push(
          glyphEl.animate([{ opacity: GLYPH_DONE }], {
            duration: settleDuration,
            easing: EASE_OUT,
            fill: "forwards",
          })
        );
      }
      if (typeof breathEl.animate === "function") {
        anims.push(
          breathEl.animate([{ opacity: 1 }], {
            duration: settleDuration,
            easing: EASE_OUT,
            fill: "forwards",
          })
        );
      }
    }

    return () => {
      cancelled = true;
      anims.forEach((a) => a.cancel());
    };
  }, [isWorking, periodMs, depth, trough, settleDuration, glyph, sheen]);

  // Live 0.1s timer painted directly to DOM ref (zero re-renders per tick)
  useLayoutEffect(() => {
    const paint = (ds: number) => {
      dsRef.current = ds;
      if (timerRef.current) timerRef.current.textContent = fmt(ds);
    };

    if (elapsed != null) {
      paint(Math.round(elapsed * 10));
      return;
    }
    if (!isWorking) {
      paint(dsRef.current);
      return;
    }
    const startedAt = performance.now();
    paint(0);
    const id = window.setInterval(() => {
      const ds = Math.floor((performance.now() - startedAt) / 100);
      paint(ds);
      if (settleAfter > 0 && ds >= Math.round(settleAfter * 10)) {
        setAutoSettled(true);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [isWorking, elapsed, settleAfter]);

  // Glide timer & chevron horizontally to align tightly with active label width
  useLayoutEffect(() => {
    const t = timerRef.current;
    const stack = stackRef.current;
    const chevron = chevronRef.current;
    if ((!t && !chevron) || !stack) return;

    const place = (glide: boolean) => {
      const active = isWorking ? workRef.current : doneRef.current;
      if (!active) return;
      const shift = active.offsetWidth - stack.offsetWidth;
      if (chevron) {
        if (!glide) chevron.style.transition = "none";
        chevron.style.translate = `${shift}px`;
        if (!glide) {
          void chevron.offsetWidth;
          chevron.style.transition = "";
        }
      }
      if (!t) return;
      if (!glide) t.style.transition = "none";
      t.style.transform = `translateX(${shift}px)`;
      if (!glide) {
        void t.offsetWidth;
        t.style.transition = "";
      }
    };

    place(prevWorkingRef.current !== isWorking);
    prevWorkingRef.current = isWorking;

    let width = stack.offsetWidth;
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            if (width === stack.offsetWidth) return;
            width = stack.offsetWidth;
            place(false);
          })
        : null;
    if (ro) {
      if (workRef.current) ro.observe(workRef.current);
      if (doneRef.current) ro.observe(doneRef.current);
    }
    return () => ro?.disconnect();
  }, [isWorking, label, doneText, fontSize, showTimer, collapsible]);

  // Fire onSettle callback when transitioning out of working state
  useEffect(() => {
    if (!isWorking) {
      onSettleRef.current?.(dsRef.current / 10);
    }
  }, [isWorking]);

  const announce = isWorking
    ? label
    : showTimer
    ? `${doneText} ${spoken(elapsed != null ? Math.round(elapsed * 10) : 0)}`
    : doneText;

  const toggle = hasTrace && collapsible;
  const initialTimerText =
    elapsed != null ? fmt(Math.round(elapsed * 10)) : "0.0s";

  const head = (
    <>
      {glyph !== "none" ? (
        <span ref={glyphRef} className="thought-line__glyph" aria-hidden="true">
          {glyph === "sparkle" ? (
            <Sparkles className="w-full h-full" strokeWidth={2.2} />
          ) : glyph === "dot" ? (
            <span className="thought-line__dot" />
          ) : (
            glyph
          )}
        </span>
      ) : null}

      <span ref={stackRef} className="thought-line__label" aria-hidden="true">
        <span
          ref={workRef}
          className="thought-line__text"
          data-active={isWorking ? "" : undefined}
        >
          <span
            ref={breathRef}
            className="thought-line__breath"
            data-shimmer={sheen ? "" : undefined}
          >
            {renderLabel ? renderLabel(label, true) : label}
          </span>
        </span>
        <span
          ref={doneRef}
          className="thought-line__text thought-line__text--done"
          data-active={isWorking ? undefined : ""}
        >
          {renderLabel ? renderLabel(doneText, false) : doneText}
        </span>
      </span>

      {showTimer ? (
        <span
          ref={timerRef}
          className="thought-line__timer"
          data-done={isWorking ? undefined : ""}
          aria-hidden="true"
        >
          {initialTimerText}
        </span>
      ) : null}

      {collapsible ? (
        <span
          className="thought-line__chevron"
          ref={chevronRef}
          data-on={hasTrace ? "" : undefined}
          aria-hidden="true"
        >
          <ChevronDown className="w-full h-full" strokeWidth={2.3} />
        </span>
      ) : null}

      <span className="thought-line__sr" role="status">
        {announce}
      </span>
    </>
  );

  return (
    <div
      className={`thought-line${className ? ` ${className}` : ""}`}
      data-working={isWorking ? "" : undefined}
      data-open={open && hasTrace ? "" : undefined}
      style={
        {
          "--tl-font": `${fontSize}px`,
          "--tl-color": color,
          "--tl-glyph": glyphColor || color,
          "--tl-settle": `${settleDuration}ms`,
          "--tl-blur": `${settleBlur}px`,
          "--tl-shimmer": `${shimmerDuration}s`,
          ...style,
        } as CSSProperties
      }
    >
      {collapsible ? (
        <button
          type="button"
          className="thought-line__head font-display"
          data-toggle={toggle ? "" : undefined}
          aria-expanded={toggle ? open : undefined}
          tabIndex={toggle ? 0 : -1}
          onClick={() => {
            if (toggle) setUserOpen(!open);
          }}
        >
          {head}
        </button>
      ) : (
        <div className="thought-line__head font-display">{head}</div>
      )}

      {hasTrace ? (
        <div
          className="thought-line__trace"
          data-open={open ? "" : undefined}
          aria-hidden={!open}
        >
          <div className="thought-line__fold">
            <div className="thought-line__steps">
              {steps.map((text, i) => {
                const done = !isWorking || i < steps.length - 1;
                return (
                  <div
                    key={`${i}-${text}`}
                    className="thought-line__step"
                    data-done={done ? "" : undefined}
                  >
                    <span className="thought-line__mark" aria-hidden="true">
                      {done ? (
                        <Check className="w-3.5 h-3.5" strokeWidth={2.6} />
                      ) : (
                        <i className="thought-line__pulse" />
                      )}
                    </span>
                    <span className="thought-line__step-text">{text}</span>
                  </div>
                );
              })}
              {!isWorking && detailNote?.trim() ? (
                <div
                  className="mt-1.5 pt-1.5 text-[11px] leading-relaxed whitespace-pre-line opacity-80"
                  style={{
                    borderTop:
                      "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 30%, transparent)",
                    color: "var(--md-sys-color-on-surface-variant)",
                  }}
                >
                  {detailNote.trim()}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default ThoughtLine;
