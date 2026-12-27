"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw, Trophy, Volume2, VolumeX, X } from "lucide-react";
import { useTheme } from "@/context/ThemeContext";

interface FlappyMascotGameProps {
  onClose: () => void;
}

type GamePhase = "ready" | "playing" | "gameover";

interface BambooPipe {
  x: number;
  gapY: number;
  gapH: number;
  width: number;
  passed: boolean;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface FloatingScore {
  x: number;
  y: number;
  life: number;
}

const HIGH_SCORE_KEY = "agrilink_flappy_tunas_best";

function readBestScore(): number {
  if (typeof window === "undefined") return 0;
  try {
    const v = Number(localStorage.getItem(HIGH_SCORE_KEY) || "0");
    return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
  } catch {
    return 0;
  }
}

function writeBestScore(score: number): void {
  try {
    localStorage.setItem(HIGH_SCORE_KEY, String(score));
  } catch {
    // Ignore storage quota errors
  }
}

function getRankBadge(score: number): string {
  if (score >= 25) return "Sultan Kebun Jabar";
  if (score >= 15) return "Juragan Panen";
  if (score >= 8) return "Pemetik Gesit";
  if (score >= 3) return "Tunas Tangguh";
  return "Tunas Baru";
}

// Crisp zero-dependency Web Audio retro chimes (silent if muted or blocked)
function playTone(
  ctxRef: React.MutableRefObject<AudioContext | null>,
  muted: boolean,
  kind: "flap" | "score" | "hit"
) {
  if (muted || typeof window === "undefined") return;
  try {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtor) return;
    if (!ctxRef.current) {
      ctxRef.current = new AudioCtor();
    }
    const ctx = ctxRef.current;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === "flap") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(580, now + 0.085);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (kind === "score") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(990, now + 0.065);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.21);
    } else {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(72, now + 0.22);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.start(now);
      osc.stop(now + 0.25);
    }
  } catch {
    // Ignore audio errors on restricted devices
  }
}

// Draw the expressive AgriLink Sprout Mascot directly on Canvas
function drawAgriMascotSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  angle: number,
  flapTimer: number,
  phase: GamePhase,
  vy: number,
  elapsed: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  const s = (radius * 2.25) / 120;
  ctx.scale(s, s);
  ctx.translate(-60, -64);

  // Leaf flap angle (flaps downward briskly on jump like wings!)
  const flapPush = flapTimer > 0 ? Math.sin(flapTimer * Math.PI) * 0.52 : 0;
  const idleSway = Math.sin(elapsed * 5) * 0.08;

  // Left leaf
  ctx.save();
  ctx.translate(59, 31);
  ctx.rotate(-flapPush - idleSway);
  ctx.translate(-59, -31);
  ctx.beginPath();
  ctx.moveTo(59, 31);
  ctx.bezierCurveTo(53, 14, 37, 6, 27, 8);
  ctx.bezierCurveTo(28, 22, 42, 32, 59, 31);
  ctx.closePath();
  ctx.fillStyle = "#13552D";
  ctx.fill();
  ctx.restore();

  // Right leaf
  ctx.save();
  ctx.translate(61, 31);
  ctx.rotate(flapPush + idleSway);
  ctx.translate(-61, -31);
  ctx.beginPath();
  ctx.moveTo(61, 31);
  ctx.bezierCurveTo(67, 14, 83, 6, 93, 8);
  ctx.bezierCurveTo(92, 22, 78, 32, 61, 31);
  ctx.closePath();
  ctx.fillStyle = "#13552D";
  ctx.fill();
  ctx.restore();

  // Signature sprout-drop body
  ctx.beginPath();
  ctx.moveTo(19, 113);
  ctx.quadraticCurveTo(15, 113, 15, 109);
  ctx.lineTo(15, 72);
  ctx.bezierCurveTo(15, 44, 35.5, 29, 60, 29);
  ctx.bezierCurveTo(84.5, 29, 105, 44, 105, 72);
  ctx.bezierCurveTo(105, 95, 85, 113, 60, 113);
  ctx.closePath();
  ctx.fillStyle = "#B3DF64";
  ctx.fill();

  // Gloss highlight
  ctx.beginPath();
  ctx.moveTo(36, 44);
  ctx.bezierCurveTo(44, 36, 55, 34, 66, 36);
  ctx.strokeStyle = "rgba(216, 244, 158, 0.65)";
  ctx.lineWidth = 4.8;
  ctx.lineCap = "round";
  ctx.stroke();

  // Expressive face by state
  ctx.strokeStyle = "#141D18";
  ctx.fillStyle = "#141D18";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (phase === "gameover") {
    // Dizzy X X eyes + wavy mouth
    ctx.lineWidth = 5.5;
    const drawX = (cx: number, cy: number) => {
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy - 6);
      ctx.lineTo(cx + 6, cy + 6);
      ctx.moveTo(cx + 6, cy - 6);
      ctx.lineTo(cx - 6, cy + 6);
      ctx.stroke();
    };
    drawX(44, 70);
    drawX(76, 70);

    ctx.beginPath();
    ctx.moveTo(47, 92);
    ctx.quadraticCurveTo(54, 86, 60, 92);
    ctx.quadraticCurveTo(66, 98, 73, 92);
    ctx.stroke();

    // Spinning dizzy stars around top
    for (let i = 0; i < 3; i++) {
      const a = elapsed * 4.5 + (i * Math.PI * 2) / 3;
      const sx = 60 + Math.cos(a) * 34;
      const sy = 16 + Math.sin(a) * 8;
      ctx.fillStyle = "#FACC15";
      ctx.beginPath();
      ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (flapTimer > 0.12) {
    // Joyful ^ ^ flapping grin + rosy cheeks
    ctx.fillStyle = "rgba(240, 138, 108, 0.5)";
    ctx.beginPath();
    ctx.ellipse(31, 83, 7.5, 4.5, 0, 0, Math.PI * 2);
    ctx.ellipse(89, 83, 7.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(36, 73);
    ctx.quadraticCurveTo(44, 61, 52, 73);
    ctx.moveTo(68, 73);
    ctx.quadraticCurveTo(76, 61, 84, 73);
    ctx.stroke();

    ctx.fillStyle = "#141D18";
    ctx.beginPath();
    ctx.moveTo(44, 84);
    ctx.quadraticCurveTo(60, 103, 76, 84);
    ctx.closePath();
    ctx.fill();
  } else if (phase === "playing" && vy > 270) {
    // Falling fast -> surprised wide eyes & "o" mouth
    ctx.fillStyle = "#141D18";
    ctx.beginPath();
    ctx.arc(44, 70, 8.2, 0, Math.PI * 2);
    ctx.arc(76, 70, 8.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(46.5, 67, 2.5, 0, Math.PI * 2);
    ctx.arc(78.5, 67, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#141D18";
    ctx.beginPath();
    ctx.ellipse(60, 91, 6, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Friendly gliding / ready blinking eyes + signature smile
    const blinkCycle = elapsed % 3.6;
    const isBlink = blinkCycle > 3.45;
    ctx.fillStyle = "#141D18";
    if (isBlink) {
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(37, 71);
      ctx.lineTo(51, 71);
      ctx.moveTo(69, 71);
      ctx.lineTo(83, 71);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(44, 71, 7.4, 0, Math.PI * 2);
      ctx.arc(76, 71, 7.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(46.5, 68.5, 2.1, 0, Math.PI * 2);
      ctx.arc(78.5, 68.5, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.lineWidth = 6.8;
    ctx.beginPath();
    ctx.moveTo(44, 87);
    ctx.quadraticCurveTo(60, 99, 76, 87);
    ctx.stroke();
  }

  ctx.restore();
}

export function FlappyMascotGame({ onClose }: FlappyMascotGameProps) {
  const { dark } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [phase, setPhase] = useState<GamePhase>("ready");
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState<number>(() => readBestScore());
  const [isNewBest, setIsNewBest] = useState(false);
  const [muted, setMuted] = useState(false);

  const mutedRef = useRef(muted);
  const darkRef = useRef(dark);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);
  useEffect(() => {
    darkRef.current = dark;
  }, [dark]);

  const stateRef = useRef<{
    w: number;
    h: number;
    groundH: number;
    phase: GamePhase;
    birdX: number;
    birdY: number;
    vy: number;
    radius: number;
    flapTimer: number;
    pipes: BambooPipe[];
    particles: SparkParticle[];
    floats: FloatingScore[];
    score: number;
    best: number;
    elapsed: number;
    scrollX: number;
    shakeTimer: number;
    gameOverAt: number;
  }>({
    w: 380,
    h: 520,
    groundH: 52,
    phase: "ready",
    birdX: 108,
    birdY: 230,
    vy: 0,
    radius: 19,
    flapTimer: 0,
    pipes: [],
    particles: [],
    floats: [],
    score: 0,
    best: readBestScore(),
    elapsed: 0,
    scrollX: 0,
    shakeTimer: 0,
    gameOverAt: 0,
  });

  const spawnBurst = useCallback(
    (x: number, y: number, count: number, palette: string[]) => {
      const st = stateRef.current;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 125;
        st.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd - 25,
          vy: Math.sin(a) * spd - 20,
          life: 1,
          maxLife: 0.42 + Math.random() * 0.25,
          size: 2.5 + Math.random() * 3.5,
          color: palette[i % palette.length],
        });
      }
    },
    []
  );

  const resetGame = useCallback((autoFlap = false) => {
    const st = stateRef.current;
    st.phase = autoFlap ? "playing" : "ready";
    st.birdX = Math.max(82, Math.min(130, st.w * 0.28));
    st.birdY = (st.h - st.groundH) * 0.46;
    st.vy = autoFlap ? -355 : 0;
    st.flapTimer = autoFlap ? 1 : 0;
    st.pipes = [];
    st.particles = [];
    st.floats = [];
    st.score = 0;
    st.shakeTimer = 0;
    setScore(0);
    setIsNewBest(false);
    setPhase(st.phase);
    if (autoFlap) {
      playTone(audioCtxRef, mutedRef.current, "flap");
      spawnBurst(st.birdX - 8, st.birdY + 6, 5, ["#B3DF64", "#D8F49E", "#65D488"]);
    }
  }, [spawnBurst]);

  const triggerFlap = useCallback(() => {
    const st = stateRef.current;
    if (st.phase === "gameover") {
      // Short cooldown so rapid tapping doesn't accidentally dismiss score card
      if (performance.now() - st.gameOverAt > 360) {
        resetGame(true);
      }
      return;
    }
    if (st.phase === "ready") {
      st.phase = "playing";
      setPhase("playing");
    }
    st.vy = -355;
    st.flapTimer = 1;
    playTone(audioCtxRef, mutedRef.current, "flap");
    spawnBurst(st.birdX - 10, st.birdY + 8, 5, ["#B3DF64", "#D8F49E", "#4ADE80"]);
  }, [resetGame, spawnBurst]);

  // Keyboard controls (Space / ArrowUp / W to flap, Escape to exit)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.code === "Space" || e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
        e.preventDefault();
        triggerFlap();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, triggerFlap]);

  // Main HiDPI ResizeObserver + 60fps Delta-Time Game Loop
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(260, Math.floor(rect.width));
      const h = Math.max(360, Math.floor(rect.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const st = stateRef.current;
      st.w = w;
      st.h = h;
      st.birdX = Math.max(82, Math.min(130, w * 0.28));
      if (st.phase === "ready") {
        st.birdY = (h - st.groundH) * 0.46;
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;
    let lastTime = performance.now();

    const triggerGameOver = () => {
      const st = stateRef.current;
      if (st.phase === "gameover") return;
      st.phase = "gameover";
      st.shakeTimer = 0.22;
      st.gameOverAt = performance.now();
      playTone(audioCtxRef, mutedRef.current, "hit");
      spawnBurst(st.birdX, st.birdY, 14, ["#FACC15", "#B3DF64", "#F08A6C", "#FFFFFF"]);
      if (st.score > st.best) {
        st.best = st.score;
        writeBestScore(st.score);
        setBestScore(st.score);
        setIsNewBest(true);
      }
      setPhase("gameover");
    };

    const drawBambooPipe = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      w: number,
      h: number,
      capAtBottom: boolean,
      isDark: boolean
    ) => {
      if (h <= 0) return;
      const grad = ctx.createLinearGradient(x, 0, x + w, 0);
      if (isDark) {
        grad.addColorStop(0, "#14492B");
        grad.addColorStop(0.28, "#297D49");
        grad.addColorStop(0.6, "#1E663A");
        grad.addColorStop(1, "#0E361F");
      } else {
        grad.addColorStop(0, "#1E6E3E");
        grad.addColorStop(0.28, "#4BB86C");
        grad.addColorStop(0.65, "#2F9453");
        grad.addColorStop(1, "#185A32");
      }

      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);

      // Bamboo joint rings every 44px
      ctx.fillStyle = isDark
        ? "rgba(179, 223, 100, 0.16)"
        : "rgba(255, 255, 255, 0.22)";
      for (let ny = y + 32; ny < y + h - 24; ny += 44) {
        ctx.fillRect(x + 2, ny, w - 4, 3);
      }

      // Glossy rim cap at the gap opening
      const capH = 22;
      const capX = x - 4;
      const capW = w + 8;
      const capY = capAtBottom ? y + h - capH : y;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(capX, capY, capW, capH, 7);
      ctx.fill();

      ctx.strokeStyle = isDark
        ? "rgba(179, 223, 100, 0.28)"
        : "rgba(19, 85, 45, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const st = stateRef.current;
      const isDark = darkRef.current;
      st.elapsed += dt;
      if (st.flapTimer > 0) {
        st.flapTimer = Math.max(0, st.flapTimer - dt * 4.2);
      }
      if (st.shakeTimer > 0) {
        st.shakeTimer = Math.max(0, st.shakeTimer - dt);
      }

      const playH = st.h - st.groundH;
      const speed = 138 + Math.min(58, st.score * 2.5);

      if (st.phase === "ready") {
        st.scrollX = (st.scrollX + 60 * dt) % 48;
        st.birdY = playH * 0.45 + Math.sin(st.elapsed * 3.6) * 8;
      } else if (st.phase === "playing") {
        st.scrollX = (st.scrollX + speed * dt) % 48;
        st.vy += 1040 * dt;
        st.birdY += st.vy * dt;

        // Generous horizontal pipe spacing (~285–340px center-to-center -> ~235–285px clear air gap)
        const pipeSpacing = Math.max(285, Math.min(340, st.w * 0.78));
        const lastPipe = st.pipes[st.pipes.length - 1];
        if (!lastPipe || st.w - lastPipe.x >= pipeSpacing) {
          const gapH = Math.max(132, 152 - Math.min(18, st.score * 0.9));
          const minTop = 58;
          const maxTop = Math.max(minTop + 20, playH - gapH - 58);
          let gapY = minTop + Math.random() * (maxTop - minTop);
          // Clamp vertical jump between consecutive pipes so transitions always feel smooth & fair
          if (lastPipe) {
            const maxDelta = 128;
            gapY = Math.max(
              minTop,
              Math.min(maxTop, Math.max(lastPipe.gapY - maxDelta, Math.min(lastPipe.gapY + maxDelta, gapY)))
            );
          }
          st.pipes.push({
            x: st.w + 48,
            gapY,
            gapH,
            width: 54,
            passed: false,
          });
        }

        const hitR = st.radius * 0.78;
        for (let i = st.pipes.length - 1; i >= 0; i--) {
          const p = st.pipes[i];
          p.x -= speed * dt;

          // Score check
          if (!p.passed && p.x + p.width < st.birdX) {
            p.passed = true;
            st.score += 1;
            setScore(st.score);
            playTone(audioCtxRef, mutedRef.current, "score");
            st.floats.push({ x: st.birdX + 8, y: st.birdY - 26, life: 1 });
            spawnBurst(st.birdX + 12, st.birdY - 12, 7, ["#FACC15", "#B3DF64", "#4ADE80"]);
          }

          // Fair circular vs AABB collision check
          const inX = st.birdX + hitR > p.x && st.birdX - hitR < p.x + p.width;
          if (inX) {
            if (
              st.birdY - hitR < p.gapY ||
              st.birdY + hitR > p.gapY + p.gapH
            ) {
              triggerGameOver();
            }
          }

          if (p.x + p.width < -24) {
            st.pipes.splice(i, 1);
          }
        }

        // Floor / ceiling collision
        if (st.birdY + hitR >= playH) {
          st.birdY = playH - hitR;
          triggerGameOver();
        } else if (st.birdY - hitR < 4) {
          st.birdY = 4 + hitR;
          st.vy = Math.max(0, st.vy);
        }
      } else if (st.phase === "gameover") {
        if (st.birdY + st.radius * 0.85 < playH) {
          st.vy += 1200 * dt;
          st.birdY = Math.min(playH - st.radius * 0.85, st.birdY + st.vy * dt);
        }
      }

      // Update particles & floating +1 labels
      for (let i = st.particles.length - 1; i >= 0; i--) {
        const pt = st.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 260 * dt;
        pt.life -= dt / pt.maxLife;
        if (pt.life <= 0) st.particles.splice(i, 1);
      }
      for (let i = st.floats.length - 1; i >= 0; i--) {
        const fl = st.floats[i];
        fl.y -= 42 * dt;
        fl.life -= dt * 1.35;
        if (fl.life <= 0) st.floats.splice(i, 1);
      }

      // ===== RENDER FRAME =====
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const dpr = canvas.width / st.w;
        ctx.save();
        ctx.scale(dpr, dpr);

        if (st.shakeTimer > 0) {
          const amp = (st.shakeTimer / 0.22) * 5;
          ctx.translate(
            (Math.random() - 0.5) * amp * 2,
            (Math.random() - 0.5) * amp * 2
          );
        }

        // Sky backdrop (Priangan dusk / morning)
        const sky = ctx.createLinearGradient(0, 0, 0, playH);
        if (isDark) {
          sky.addColorStop(0, "#0C1510");
          sky.addColorStop(0.55, "#112018");
          sky.addColorStop(1, "#182D20");
        } else {
          sky.addColorStop(0, "#DCEFD9");
          sky.addColorStop(0.65, "#EEF8EB");
          sky.addColorStop(1, "#F7FBF3");
        }
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, st.w, st.h);

        // Subtle fireflies / stars in dark mode or soft clouds in light mode
        for (let i = 0; i < 12; i++) {
          const sx = ((i * 73 + st.elapsed * (isDark ? 9 : 14)) % (st.w + 40)) - 20;
          const sy = 36 + ((i * 47) % Math.max(80, Math.floor(playH * 0.45)));
          if (isDark) {
            const pulse = 0.25 + 0.55 * Math.abs(Math.sin(st.elapsed * 2 + i));
            ctx.fillStyle = `rgba(179, 223, 100, ${pulse.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(sx, sy, i % 3 === 0 ? 2 : 1.3, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
            ctx.beginPath();
            ctx.ellipse(sx, sy, 22, 9, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Parallax Priangan rolling hills silhouette
        const drawHills = (
          offset: number,
          amp: number,
          baseY: number,
          color: string
        ) => {
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.moveTo(0, playH);
          for (let hx = 0; hx <= st.w + 16; hx += 16) {
            const hy =
              baseY +
              Math.sin((hx + offset) * 0.011) * amp +
              Math.cos((hx + offset) * 0.022) * (amp * 0.4);
            ctx.lineTo(hx, hy);
          }
          ctx.lineTo(st.w, playH);
          ctx.closePath();
          ctx.fill();
        };
        drawHills(
          st.elapsed * 18,
          24,
          playH - 72,
          isDark ? "rgba(24, 54, 36, 0.55)" : "rgba(128, 194, 134, 0.32)"
        );
        drawHills(
          st.elapsed * 34 + 90,
          16,
          playH - 38,
          isDark ? "rgba(28, 70, 44, 0.65)" : "rgba(92, 168, 105, 0.36)"
        );

        // Bamboo pipes
        for (const p of st.pipes) {
          drawBambooPipe(ctx, p.x, 0, p.width, p.gapY, true, isDark);
          drawBambooPipe(
            ctx,
            p.x,
            p.gapY + p.gapH,
            p.width,
            playH - (p.gapY + p.gapH),
            false,
            isDark
          );
        }

        // Ground soil + scrolling lime grass strip
        ctx.fillStyle = isDark ? "#131C16" : "#D6E8CE";
        ctx.fillRect(0, playH, st.w, st.groundH);

        ctx.fillStyle = isDark ? "#2D7A47" : "#44A863";
        ctx.fillRect(0, playH, st.w, 10);

        ctx.fillStyle = isDark ? "#B3DF64" : "#84CC46";
        for (let gx = -st.scrollX; gx < st.w + 48; gx += 24) {
          ctx.fillRect(gx, playH + 2, 12, 4);
        }

        // Sparkle particles
        for (const pt of st.particles) {
          ctx.globalAlpha = Math.max(0, pt.life);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size * pt.life, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // AgriLink Mascot Sprite
        const targetAngle =
          st.phase === "ready"
            ? Math.sin(st.elapsed * 3.6) * 0.08
            : Math.max(-0.46, Math.min(1.05, st.vy / 460));
        drawAgriMascotSprite(
          ctx,
          st.birdX,
          st.birdY,
          st.radius,
          targetAngle,
          st.flapTimer,
          st.phase,
          st.vy,
          st.elapsed
        );

        // Floating +1 score pops
        for (const fl of st.floats) {
          ctx.globalAlpha = Math.max(0, fl.life);
          ctx.font = "800 15px system-ui, sans-serif";
          ctx.fillStyle = "#B3DF64";
          ctx.textAlign = "center";
          ctx.fillText("+1", fl.x, fl.y);
        }
        ctx.globalAlpha = 1;

        ctx.restore();
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [spawnBurst]);

  return (
    <div
      className="absolute inset-0 z-50 flex flex-col m3-view-enter select-none"
      style={{ backgroundColor: "var(--md-sys-color-surface)" }}
      role="dialog"
      aria-label="Easter Egg Game Flappy Tunas AgriLink"
    >
      {/* COMPACT GAME HEADER */}
      <div
        className="px-4 py-2.5 shrink-0 flex items-center justify-end gap-2"
        style={{
          borderBottom:
            "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 34%, transparent)",
        }}
      >
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-display text-[11px] font-extrabold num"
            style={{
              backgroundColor: "var(--md-sys-color-surface-container)",
              color: "var(--md-sys-color-on-surface-variant)",
            }}
            title="Skor tertinggi"
          >
            <Trophy
              className="w-3 h-3"
              style={{ color: "#EAB308" }}
              aria-hidden="true"
            />
            <span>{bestScore}</span>
          </span>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? "Aktifkan suara game" : "Bisukan suara game"}
            title={muted ? "Suara nonaktif" : "Suara aktif"}
            className="android-icon-btn"
            style={{ width: 32, height: 32 }}
          >
            {muted ? (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup game dan kembali ke chat"
            title="Kembali ke chat (Esc)"
            className="android-icon-btn"
            style={{ width: 32, height: 32 }}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* INTERACTIVE GAME STAGE */}
      <div
        ref={containerRef}
        onPointerDown={(e) => {
          // Only trigger flap when clicking canvas directly, not overlay buttons
          if ((e.target as HTMLElement).closest("button")) return;
          triggerFlap();
        }}
        className="relative flex-1 min-h-0 w-full overflow-hidden cursor-pointer touch-manipulation"
      >
        <canvas ref={canvasRef} className="block w-full h-full" />

        {/* LIVE BIG SCORE HUD */}
        {phase !== "ready" ? (
          <div className="pointer-events-none absolute top-5 left-0 right-0 flex justify-center">
            <span
              className="font-display text-[42px] font-extrabold leading-none num"
              style={{
                color: dark ? "#F7FBF3" : "#11301E",
                textShadow: dark
                  ? "0 4px 16px rgba(0, 0, 0, 0.55)"
                  : "0 3px 12px rgba(255, 255, 255, 0.85)",
              }}
            >
              {score}
            </span>
          </div>
        ) : null}

        {/* READY PROMPT OVERLAY */}
        {phase === "ready" ? (
          <div className="pointer-events-none absolute inset-x-4 bottom-16 flex flex-col items-center text-center gap-2">
            <div
              className="px-4 py-2.5 rounded-2xl backdrop-blur-md space-y-1"
              style={{
                backgroundColor: dark
                  ? "rgba(18, 28, 22, 0.78)"
                  : "rgba(255, 255, 255, 0.86)",
                border:
                  "1px solid color-mix(in srgb, var(--md-sys-color-primary) 38%, transparent)",
              }}
            >
              <div className="font-display text-[13.5px] font-extrabold">
                Ketuk layar atau tekan Spasi!
              </div>
              <div
                className="text-[11.5px]"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                Bantu Si Tunas lewati batang bambu kebun Jabar
              </div>
            </div>
          </div>
        ) : null}

        {/* GAME OVER CARD */}
        {phase === "gameover" ? (
          <div className="absolute inset-0 flex items-center justify-center p-5 bg-black/35 backdrop-blur-[2px]">
            <div
              className="w-full max-w-[290px] rounded-[24px] p-5 text-center space-y-4 m3-view-enter"
              style={{
                backgroundColor: "var(--md-sys-color-surface-container-high)",
                border:
                  "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 42%, transparent)",
                boxShadow: "0 20px 44px -16px rgba(0, 0, 0, 0.55)",
              }}
            >
              <div className="space-y-1">
                <div
                  className="font-display text-[11px] font-extrabold uppercase tracking-wider"
                  style={{
                    color: isNewBest
                      ? "#EAB308"
                      : "var(--md-sys-color-primary)",
                  }}
                >
                  {isNewBest ? "Rekor Baru!" : getRankBadge(score)}
                </div>
                <h3 className="font-display text-[20px] font-extrabold m-0">
                  Aduh, Nyangkut!
                </h3>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div
                  className="rounded-2xl py-2.5 px-3"
                  style={{
                    backgroundColor: "var(--md-sys-color-surface-container)",
                  }}
                >
                  <div
                    className="text-[10.5px] font-semibold"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    Skor Kamu
                  </div>
                  <div
                    className="font-display text-[24px] font-extrabold num"
                    style={{ color: "var(--md-sys-color-primary)" }}
                  >
                    {score}
                  </div>
                </div>
                <div
                  className="rounded-2xl py-2.5 px-3"
                  style={{
                    backgroundColor: "var(--md-sys-color-surface-container)",
                  }}
                >
                  <div
                    className="text-[10.5px] font-semibold"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    Terbaik
                  </div>
                  <div className="font-display text-[24px] font-extrabold num">
                    {bestScore}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => resetGame(true)}
                  className="m3-btn m3-btn-filled w-full"
                  style={{ minHeight: 38, fontSize: 13 }}
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Main Lagi</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="m3-btn m3-btn-tonal w-full"
                  style={{ minHeight: 36, fontSize: 12.5 }}
                >
                  <span>Kembali ke Chat AI</span>
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
