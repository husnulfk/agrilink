"use client";

import React, { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { formatRupiah } from "@/lib/api";

export type CountUpFormatMode = "currency" | "integer" | "percent";

interface CountUpProps {
  value: number;
  from?: number;
  mode?: CountUpFormatMode;
  prefix?: string;
  suffix?: string;
  duration?: number;
  updateDuration?: number;
  delay?: number;
  animateFromPrevious?: boolean;
  startWhenVisible?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

function formatNumber(
  n: number,
  mode: CountUpFormatMode,
  prefix: string,
  suffix: string
): string {
  const rounded = Math.round(n);
  let core: string;
  if (mode === "currency") {
    core = formatRupiah(rounded);
  } else if (mode === "percent") {
    core = `${rounded}%`;
  } else {
    core = new Intl.NumberFormat("id-ID").format(rounded);
  }
  return `${prefix}${core}${suffix}`;
}

export function CountUp({
  value,
  from = 0,
  mode = "integer",
  prefix = "",
  suffix = "",
  duration = 0.85,
  updateDuration = 0.45,
  delay = 0,
  animateFromPrevious = true,
  startWhenVisible = true,
  className = "",
  style,
}: CountUpProps) {
  const safeTarget = Number.isFinite(value) ? value : 0;
  const spanRef = useRef<HTMLSpanElement | null>(null);
  const proxyRef = useRef<{ val: number }>({ val: from });
  const hasPlayedRef = useRef(false);
  const tweenRef = useRef<gsap.core.Tween | null>(null);

  useEffect(() => {
    const el = spanRef.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const write = (v: number) => {
      el.textContent = formatNumber(v, mode, prefix, suffix);
    };

    if (prefersReduced) {
      proxyRef.current.val = safeTarget;
      hasPlayedRef.current = true;
      write(safeTarget);
      return;
    }

    const runTween = () => {
      const isFirst = !hasPlayedRef.current;
      const startVal =
        isFirst || !animateFromPrevious ? from : proxyRef.current.val;
      const dur = isFirst ? duration : updateDuration;
      const dly = isFirst ? delay : 0;

      tweenRef.current?.kill();
      proxyRef.current.val = startVal;
      write(startVal);

      if (startVal === safeTarget) {
        return;
      }

      hasPlayedRef.current = true;
      tweenRef.current = gsap.to(proxyRef.current, {
        val: safeTarget,
        duration: dur,
        delay: dly,
        ease: "power3.out",
        onUpdate: () => write(proxyRef.current.val),
        onComplete: () => {
          proxyRef.current.val = safeTarget;
          write(safeTarget);
        },
      });
    };

    if (!hasPlayedRef.current && startWhenVisible && typeof IntersectionObserver !== "undefined") {
      // Set initial visual to starting number before scrolling into view
      write(from);
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer.disconnect();
            runTween();
          }
        },
        { threshold: 0.15 }
      );
      observer.observe(el);
      return () => {
        observer.disconnect();
        tweenRef.current?.kill();
      };
    }

    runTween();
    return () => {
      tweenRef.current?.kill();
    };
  }, [
    safeTarget,
    from,
    mode,
    prefix,
    suffix,
    duration,
    updateDuration,
    delay,
    animateFromPrevious,
    startWhenVisible,
  ]);

  return (
    <span
      ref={spanRef}
      className={`num ${className}`.trim()}
      style={style}
    >
      {formatNumber(safeTarget, mode, prefix, suffix)}
    </span>
  );
}
