"use client";

import { gsap } from "gsap";
import { getLastPointerOrigin } from "@/components/MotionEffects";

export interface CartFlyOptions {
  sourceEl?: HTMLElement | null;
  originPoint?: { x: number; y: number };
  imageSrc?: string;
  label?: string;
  subLabel?: string;
  onLand?: () => void;
}

interface ResolvedCartTarget {
  x: number;
  y: number;
  containerEl: HTMLElement | null;
  iconEl: Element | null;
  isFallback: boolean;
}

const LAYER_ID = "agrilink-cart-flight-layer";

function getFlightLayer(): HTMLDivElement {
  let layer = document.getElementById(LAYER_ID) as HTMLDivElement | null;
  if (!layer) {
    layer = document.createElement("div");
    layer.id = LAYER_ID;
    layer.setAttribute("aria-hidden", "true");
    layer.className = "al-fly-layer";
    document.body.appendChild(layer);
  }
  return layer;
}

function isElementVisible(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  const style = window.getComputedStyle(el);
  return style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
}

function resolveCartTarget(): ResolvedCartTarget {
  const candidates = [
    ...Array.from(document.querySelectorAll<HTMLElement>('[data-cart-target="sidebar"]')),
    ...Array.from(document.querySelectorAll<HTMLElement>('[data-cart-target="mobile"]')),
  ];

  for (const el of candidates) {
    if (!isElementVisible(el)) continue;
    const iconEl = el.querySelector("svg");
    const anchorRect = (iconEl ?? el).getBoundingClientRect();
    if (anchorRect.width > 0 && anchorRect.height > 0) {
      return {
        x: anchorRect.left + anchorRect.width / 2,
        y: anchorRect.top + anchorRect.height / 2,
        containerEl: el,
        iconEl,
        isFallback: false,
      };
    }
  }

  // Fallback when viewing as a guest without the sidebar cart tab
  const sidebar = document.querySelector<HTMLElement>('aside[aria-label="Navigasi Utama"]');
  if (sidebar && isElementVisible(sidebar)) {
    const r = sidebar.getBoundingClientRect();
    return {
      x: r.left + Math.min(44, r.width / 2),
      y: Math.min(r.top + 156, window.innerHeight * 0.24),
      containerEl: null,
      iconEl: null,
      isFallback: true,
    };
  }

  return {
    x: Math.min(48, window.innerWidth * 0.12),
    y: Math.min(148, window.innerHeight * 0.2),
    containerEl: null,
    iconEl: null,
    isFallback: true,
  };
}

function restartClass(el: Element | null | undefined, className: string, durationMs: number) {
  if (!el) return;
  el.classList.remove(className);
  // Trigger reflow so rapid consecutive clicks cleanly replay the keyframe
  void (el as HTMLElement).getBoundingClientRect();
  el.classList.add(className);
  const timerKey = `__alTimer_${className}`;
  const host = el as unknown as Record<string, number | undefined>;
  if (host[timerKey]) {
    window.clearTimeout(host[timerKey]);
  }
  host[timerKey] = window.setTimeout(() => {
    el.classList.remove(className);
    delete host[timerKey];
  }, durationMs);
}

function evalQuadratic(
  u: number,
  x0: number,
  y0: number,
  xc: number,
  yc: number,
  x2: number,
  y2: number
) {
  const mt = 1 - u;
  const x = mt * mt * x0 + 2 * mt * u * xc + u * u * x2;
  const y = mt * mt * y0 + 2 * mt * u * yc + u * u * y2;
  const dx = 2 * mt * (xc - x0) + 2 * u * (x2 - xc);
  const dy = 2 * mt * (yc - y0) + 2 * u * (y2 - yc);
  return { x, y, dx, dy };
}

/**
 * Computes a sleek upright aerodynamic pitch/bank angle (never flips pill text upside-down).
 */
function computeBankDegrees(dx: number, dy: number): number {
  const horiz = Math.max(Math.abs(dx), 12);
  const rawRad = dx < 0 ? -Math.atan2(dy, horiz) : Math.atan2(dy, horiz);
  return Math.tanh(rawRad * 1.15) * 24;
}

function spawnShockwave(
  layer: HTMLDivElement,
  x: number,
  y: number,
  size: number,
  variant: "launch" | "impact-outer" | "impact-inner"
) {
  const ring = document.createElement("span");
  ring.className = `al-fly-ring al-fly-ring--${variant}`;
  ring.style.width = `${size}px`;
  ring.style.height = `${size}px`;
  layer.appendChild(ring);

  const duration =
    variant === "launch" ? 0.38 : variant === "impact-outer" ? 0.56 : 0.42;
  const endScale =
    variant === "launch" ? 2.2 : variant === "impact-outer" ? 2.6 : 1.85;

  gsap.fromTo(
    ring,
    {
      x,
      y,
      xPercent: -50,
      yPercent: -50,
      scale: 0.32,
      opacity: variant === "impact-inner" ? 0.92 : 0.72,
    },
    {
      scale: endScale,
      opacity: 0,
      duration,
      ease: "power2.out",
      onComplete: () => ring.remove(),
    }
  );
}

function spawnTrailDroplet(layer: HTMLDivElement, x: number, y: number, progress: number) {
  const dot = document.createElement("span");
  dot.className = "al-fly-droplet";
  const size = 4 + (1 - Math.abs(progress - 0.45)) * 4;
  dot.style.width = `${size}px`;
  dot.style.height = `${size}px`;
  layer.appendChild(dot);

  const driftX = (Math.random() - 0.5) * 22;
  const driftY = 8 + Math.random() * 14;

  gsap.fromTo(
    dot,
    {
      x,
      y,
      xPercent: -50,
      yPercent: -50,
      scale: 1,
      opacity: 0.85,
    },
    {
      x: x + driftX,
      y: y + driftY,
      scale: 0,
      opacity: 0,
      duration: 0.38,
      ease: "power2.out",
      onComplete: () => dot.remove(),
    }
  );
}

function spawnLaunchPropellant(
  layer: HTMLDivElement,
  x: number,
  y: number,
  dx: number,
  dy: number
) {
  const baseAngle = Math.atan2(-dy, -dx);
  for (let i = 0; i < 5; i++) {
    const spark = document.createElement("span");
    spark.className = "al-fly-spark";
    const size = 4 + Math.random() * 3.5;
    spark.style.width = `${size}px`;
    spark.style.height = `${size}px`;
    layer.appendChild(spark);

    const spread = baseAngle + (Math.random() - 0.5) * 1.45;
    const dist = 22 + Math.random() * 28;
    const tx = x + Math.cos(spread) * dist;
    const ty = y + Math.sin(spread) * dist + 6;

    gsap.fromTo(
      spark,
      {
        x,
        y,
        xPercent: -50,
        yPercent: -50,
        scale: 1,
        opacity: 0.9,
      },
      {
        x: tx,
        y: ty,
        scale: 0,
        opacity: 0,
        duration: 0.34 + Math.random() * 0.14,
        ease: "power2.out",
        onComplete: () => spark.remove(),
      }
    );
  }
}

function spawnImpactCelebration(
  layer: HTMLDivElement,
  x: number,
  y: number,
  label?: string
) {
  spawnShockwave(layer, x, y, 28, "impact-outer");
  spawnShockwave(layer, x, y, 20, "impact-inner");

  // 8 radial micro-sparks (alternating glowing orbs & botanical leaf diamonds)
  const sparkCount = 8;
  for (let i = 0; i < sparkCount; i++) {
    const spark = document.createElement("span");
    const isLeaf = i % 2 === 0;
    spark.className = isLeaf ? "al-fly-spark al-fly-spark--leaf" : "al-fly-spark";
    const size = isLeaf ? 7 : 5;
    spark.style.width = `${size}px`;
    spark.style.height = `${size}px`;
    layer.appendChild(spark);

    const angle = (Math.PI * 2 * i) / sparkCount + (Math.random() - 0.5) * 0.32;
    const radius = 26 + Math.random() * 24;
    const midX = x + Math.cos(angle) * radius * 0.65;
    const midY = y + Math.sin(angle) * radius * 0.65 - 4;
    const endX = x + Math.cos(angle) * radius;
    const endY = y + Math.sin(angle) * radius + 10;

    gsap
      .timeline({ onComplete: () => spark.remove() })
      .set(spark, {
        x,
        y,
        xPercent: -50,
        yPercent: -50,
        scale: 0.3,
        rotation: (angle * 180) / Math.PI,
        opacity: 1,
      })
      .to(spark, {
        x: midX,
        y: midY,
        scale: 1.15,
        duration: 0.18,
        ease: "power2.out",
      })
      .to(spark, {
        x: endX,
        y: endY,
        scale: 0,
        opacity: 0,
        rotation: "+=65",
        duration: 0.34,
        ease: "power2.in",
      });
  }

  // Floating arrival chip (+10 kg) lifting above the sidebar cart icon
  if (label) {
    const chip = document.createElement("span");
    chip.className = "al-fly-arrive-chip";
    chip.textContent = label;
    layer.appendChild(chip);

    gsap
      .timeline({ onComplete: () => chip.remove() })
      .set(chip, {
        x: Math.max(40, x),
        y: y - 10,
        xPercent: -50,
        yPercent: -50,
        scale: 0.55,
        opacity: 0,
      })
      .to(chip, {
        y: y - 34,
        scale: 1.06,
        opacity: 1,
        duration: 0.24,
        ease: "back.out(2.2)",
      })
      .to(chip, {
        y: y - 48,
        scale: 0.92,
        opacity: 0,
        duration: 0.38,
        delay: 0.2,
        ease: "power2.in",
      });
  }
}

function buildFlyingPill(imageSrc?: string, label?: string, subLabel?: string): {
  pillEl: HTMLDivElement;
  metaEl: HTMLSpanElement;
} {
  const pill = document.createElement("div");
  pill.className = "al-fly-pill";

  const sheen = document.createElement("span");
  sheen.className = "al-fly-pill-sheen";
  pill.appendChild(sheen);

  const thumb = document.createElement("span");
  thumb.className = "al-fly-pill-thumb";

  if (imageSrc) {
    const img = document.createElement("img");
    img.src = imageSrc;
    img.alt = "";
    img.decoding = "async";
    img.onerror = () => {
      img.remove();
      thumb.innerHTML =
        '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>';
    };
    thumb.appendChild(img);
  } else {
    thumb.innerHTML =
      '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>';
  }
  pill.appendChild(thumb);

  const meta = document.createElement("span");
  meta.className = "al-fly-pill-meta";

  const qtySpan = document.createElement("span");
  qtySpan.className = "al-fly-pill-qty";
  qtySpan.textContent = label || "+1";
  meta.appendChild(qtySpan);

  if (subLabel) {
    const nameSpan = document.createElement("span");
    nameSpan.className = "al-fly-pill-name";
    nameSpan.textContent = subLabel;
    meta.appendChild(nameSpan);
  }

  pill.appendChild(meta);
  return { pillEl: pill, metaEl: meta };
}

function buildBallisticArcSvg(
  x0: number,
  y0: number,
  xc: number,
  yc: number,
  x2: number,
  y2: number
) {
  const ns = "http://www.w3.org/2000/svg";
  const w = window.innerWidth;
  const h = window.innerHeight;
  const gradId = `al-arc-grad-${Math.random().toString(36).slice(2, 9)}`;

  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "al-fly-svg");
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
  svg.setAttribute("width", `${w}`);
  svg.setAttribute("height", `${h}`);

  const defs = document.createElementNS(ns, "defs");
  const grad = document.createElementNS(ns, "linearGradient");
  grad.setAttribute("id", gradId);
  grad.setAttribute("gradientUnits", "userSpaceOnUse");
  grad.setAttribute("x1", `${x0}`);
  grad.setAttribute("y1", `${y0}`);
  grad.setAttribute("x2", `${x2}`);
  grad.setAttribute("y2", `${y2}`);

  const stop0 = document.createElementNS(ns, "stop");
  stop0.setAttribute("offset", "0%");
  stop0.setAttribute("stop-color", "var(--md-sys-color-primary)");
  stop0.setAttribute("stop-opacity", "0.18");

  const stop50 = document.createElementNS(ns, "stop");
  stop50.setAttribute("offset", "55%");
  stop50.setAttribute("stop-color", "var(--md-sys-color-primary)");
  stop50.setAttribute("stop-opacity", "0.85");

  const stop100 = document.createElementNS(ns, "stop");
  stop100.setAttribute("offset", "100%");
  stop100.setAttribute("stop-color", "var(--md-sys-color-primary)");
  stop100.setAttribute("stop-opacity", "1");

  grad.appendChild(stop0);
  grad.appendChild(stop50);
  grad.appendChild(stop100);
  defs.appendChild(grad);
  svg.appendChild(defs);

  const d = `M ${x0.toFixed(1)} ${y0.toFixed(1)} Q ${xc.toFixed(1)} ${yc.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;

  const glowPath = document.createElementNS(ns, "path");
  glowPath.setAttribute("d", d);
  glowPath.setAttribute("fill", "none");
  glowPath.setAttribute("stroke", `url(#${gradId})`);
  glowPath.setAttribute("stroke-width", "8");
  glowPath.setAttribute("stroke-linecap", "round");
  glowPath.setAttribute("opacity", "0.24");

  const corePath = document.createElementNS(ns, "path");
  corePath.setAttribute("d", d);
  corePath.setAttribute("fill", "none");
  corePath.setAttribute("stroke", `url(#${gradId})`);
  corePath.setAttribute("stroke-width", "2.6");
  corePath.setAttribute("stroke-linecap", "round");
  corePath.setAttribute("opacity", "0.92");

  svg.appendChild(glowPath);
  svg.appendChild(corePath);

  return { svg, glowPath, corePath };
}

/**
 * Launches a creative, Material 3 Expressive ballistic pill along a timed-keyframe
 * parabolic trajectory from the clicked Add-to-Cart button straight into the
 * sidebar (or mobile nav) Keranjang icon, complete with ribbon trail, morph-to-orb
 * dive, cart catch wiggle, shockwave rings, sparks, and floating arrival chip.
 */
export function launchCartBallisticPill(options: CartFlyOptions): void {
  if (typeof window === "undefined") {
    options.onLand?.();
    return;
  }

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const target = resolveCartTarget();

  if (reduced) {
    if (target.containerEl) {
      restartClass(target.containerEl, "al-cart-catch-pill", 460);
      const badge = target.containerEl
        .closest("a")
        ?.querySelector("[data-cart-badge]");
      restartClass(badge, "al-cart-badge-pop", 420);
    }
    options.onLand?.();
    return;
  }

  // Tactile recoil on the launch button itself
  if (options.sourceEl) {
    restartClass(options.sourceEl, "al-btn-launch-recoil", 440);
  }

  // Determine exact launch point
  let x0: number;
  let y0: number;
  if (options.sourceEl) {
    const rect = options.sourceEl.getBoundingClientRect();
    x0 = rect.left + rect.width / 2;
    y0 = rect.top + rect.height / 2;
  } else if (options.originPoint) {
    x0 = options.originPoint.x;
    y0 = options.originPoint.y;
  } else {
    const pt = getLastPointerOrigin();
    x0 = pt.x;
    y0 = pt.y;
  }

  const x2 = target.x;
  const y2 = target.y;
  const dist = Math.hypot(x2 - x0, y2 - y0);

  // Subtle random arc variance makes rapid multi-clicks look like a lively harvest volley
  const jitterX = (Math.random() - 0.5) * 26;
  const jitterY = (Math.random() - 0.5) * 32;
  const lift = Math.min(275, Math.max(115, dist * 0.35)) + jitterY;
  const xc = x0 * 0.42 + x2 * 0.58 + jitterX;
  const yc = Math.max(28, Math.min(y0, y2) - lift);

  const layer = getFlightLayer();
  const { svg, glowPath, corePath } = buildBallisticArcSvg(x0, y0, xc, yc, x2, y2);
  const { pillEl, metaEl } = buildFlyingPill(
    options.imageSrc,
    options.label,
    options.subLabel
  );

  layer.appendChild(svg);
  layer.appendChild(pillEl);

  const pathLength = Math.max(1, corePath.getTotalLength());
  const updateRibbon = (headU: number, tailU: number) => {
    const clampedHead = Math.min(1, Math.max(0, headU));
    const clampedTail = Math.min(clampedHead, Math.max(0, tailU));
    const segLen = Math.max(0, (clampedHead - clampedTail) * pathLength);
    const dashArray = `${segLen.toFixed(1)} ${(pathLength + 40).toFixed(1)}`;
    const dashOffset = `${(-clampedTail * pathLength).toFixed(1)}`;
    corePath.setAttribute("stroke-dasharray", dashArray);
    corePath.setAttribute("stroke-dashoffset", dashOffset);
    glowPath.setAttribute("stroke-dasharray", dashArray);
    glowPath.setAttribute("stroke-dashoffset", dashOffset);
  };
  updateRibbon(0, 0);

  // Initial launch burst right at the button
  const initialTangent = evalQuadratic(0, x0, y0, xc, yc, x2, y2);
  spawnShockwave(layer, x0, y0, 30, "launch");
  spawnLaunchPropellant(layer, x0, y0, initialTangent.dx, initialTangent.dy);

  // Motion proxy driven by explicit ballistic time keyframes
  const motion = {
    u: 0,
    tail: 0,
    scaleX: 0.58,
    scaleY: 0.58,
    yOffset: 6,
    opacity: 0,
  };

  let lastDropletU = 0.04;
  let preWarmed = false;

  const syncFrame = () => {
    const pos = evalQuadratic(motion.u, x0, y0, xc, yc, x2, y2);
    const bankDeg = computeBankDegrees(pos.dx, pos.dy);

    // Visual elevation cue: shadow expands and softens near the parabolic apex (u ≈ 0.5)
    const altitude = Math.sin(Math.min(1, Math.max(0, motion.u)) * Math.PI);
    const shadowY = 8 + altitude * 20;
    const shadowBlur = 16 + altitude * 24;
    const shadowAlpha = 0.24 + altitude * 0.22;

    pillEl.style.transform = `translate3d(${pos.x.toFixed(2)}px, ${(pos.y + motion.yOffset).toFixed(2)}px, 0) translate(-50%, -50%) rotate(${bankDeg.toFixed(2)}deg) scale(${motion.scaleX.toFixed(3)}, ${motion.scaleY.toFixed(3)})`;
    pillEl.style.opacity = motion.opacity.toFixed(3);
    pillEl.style.boxShadow = `0 ${shadowY.toFixed(1)}px ${shadowBlur.toFixed(1)}px -6px rgba(0, 0, 0, ${shadowAlpha.toFixed(2)}), 0 0 ${(10 + altitude * 14).toFixed(1)}px color-mix(in srgb, var(--md-sys-color-primary) ${Math.round(35 + altitude * 30)}%, transparent)`;

    updateRibbon(motion.u, motion.tail);

    // Emit luminous comet droplets along the parabolic flight
    if (motion.u >= 0.08 && motion.u <= 0.9 && motion.u - lastDropletU >= 0.085) {
      lastDropletU = motion.u;
      spawnTrailDroplet(layer, pos.x, pos.y, motion.u);
    }

    // Pre-warm the sidebar cart target right before impact
    if (!preWarmed && motion.u >= 0.72) {
      preWarmed = true;
      const liveTarget = resolveCartTarget();
      if (liveTarget.containerEl) {
        restartClass(liveTarget.containerEl, "al-cart-prewarm", 360);
      }
    }
  };

  // Capture natural label width so we can morph smoothly from wide pill -> glowing orb on dive
  const metaNaturalWidth = Math.max(metaEl.scrollWidth + 8, 60);
  metaEl.style.maxWidth = `${metaNaturalWidth}px`;
  syncFrame();

  const tl = gsap.timeline({
    onUpdate: syncFrame,
    onComplete: () => {
      pillEl.remove();
      svg.remove();
    },
  });

  // KEYFRAME 1 (0.00s -> 0.07s): Slingshot anticipation squash right on the button
  tl.to(
    motion,
    {
      scaleX: 1.2,
      scaleY: 0.76,
      yOffset: 9,
      opacity: 1,
      duration: 0.075,
      ease: "power2.out",
    },
    0
  );

  // KEYFRAME 2 (0.075s -> 0.29s): Explosive ballistic launch & upward stretch ascent
  tl.to(
    motion,
    {
      u: 0.36,
      scaleX: 1.07,
      scaleY: 0.96,
      yOffset: 0,
      duration: 0.215,
      ease: "power2.out",
    },
    0.075
  );

  // KEYFRAME 3 (0.29s -> 0.49s): Weightless parabolic apex hang-time & prominence swell
  tl.to(
    motion,
    {
      u: 0.59,
      scaleX: 1.13,
      scaleY: 1.13,
      duration: 0.2,
      ease: "sine.inOut",
    },
    0.29
  );

  // KEYFRAME 4 (0.49s -> 0.76s): Gravity-accelerated plunge toward sidebar cart
  tl.to(
    motion,
    {
      u: 0.94,
      scaleX: 0.86,
      scaleY: 0.94,
      duration: 0.27,
      ease: "power2.in",
    },
    0.49
  );

  // Seamless Pill -> Glowing Orb morph as it tips over the apex and plunges
  tl.to(
    metaEl,
    {
      maxWidth: 0,
      opacity: 0,
      marginLeft: 0,
      duration: 0.2,
      ease: "power2.inOut",
    },
    0.44
  );
  tl.to(
    pillEl,
    {
      paddingLeft: 4,
      paddingRight: 4,
      duration: 0.2,
      ease: "power2.inOut",
    },
    0.46
  );

  // KEYFRAME 5 (0.76s -> 0.83s): Magnetic snap-in dock directly into the cart icon
  tl.to(
    motion,
    {
      u: 1,
      scaleX: 0.34,
      scaleY: 0.34,
      opacity: 0,
      duration: 0.075,
      ease: "power3.in",
    },
    0.76
  );

  // Ribbon trail chases smoothly behind the pill and zips completely into the cart
  tl.to(
    motion,
    {
      tail: 0.16,
      duration: 0.22,
      ease: "power1.in",
    },
    0.1
  );
  tl.to(
    motion,
    {
      tail: 0.48,
      duration: 0.22,
      ease: "none",
    },
    0.32
  );
  tl.to(
    motion,
    {
      tail: 1,
      duration: 0.36,
      ease: "power2.in",
    },
    0.54
  );

  // KEYFRAME 6 (0.83s): IMPACT — cart catch wiggle, badge pop, shockwave, sparks & arrival chip!
  tl.call(
    () => {
      const liveTarget = resolveCartTarget();
      const impactX = liveTarget.isFallback ? x2 : liveTarget.x;
      const impactY = liveTarget.isFallback ? y2 : liveTarget.y;

      if (liveTarget.containerEl) {
        restartClass(liveTarget.containerEl, "al-cart-catch-pill", 620);
        if (liveTarget.iconEl) {
          restartClass(liveTarget.iconEl, "al-cart-catch-icon", 640);
        }
        const badge = liveTarget.containerEl
          .closest("a")
          ?.querySelector("[data-cart-badge]");
        restartClass(badge, "al-cart-badge-pop", 560);
      }

      spawnImpactCelebration(layer, impactX, impactY, options.label);
      options.onLand?.();
    },
    undefined,
    0.83
  );

  // Fade SVG out gently once the ribbon tail has fully zipped into the cart
  tl.to(
    svg,
    {
      opacity: 0,
      duration: 0.12,
      ease: "power1.out",
    },
    0.88
  );
}
