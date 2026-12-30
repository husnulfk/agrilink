"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BarChart3,
  Check,
  Copy,
  Eye,
  Home,
  Layers,
  LayoutGrid,
  Lock,
  LogIn,
  MapPin,
  MessageCircle,
  PanelRightClose,
  Paperclip,
  RotateCcw,
  Search,
  ShoppingCart,
  Star,
  Store,
  Zap,
} from "lucide-react";
import { AgriMascot, type AgriMascotMood } from "@/components/AgriMascot";
import { AIMarkdownText } from "@/components/AIMarkdownText";
import { ClarificationCard } from "@/components/ClarificationCard";
import { FlappyMascotGame } from "@/components/FlappyMascotGame";
import {
  PromptBar,
  type PromptBarCommand,
  type PromptBarSendMeta,
  type PromptBarSource,
} from "@/components/PromptBar";
import { ThoughtLine } from "@/components/ThoughtLine";
import { gradeLabel } from "@/components/StatusBadges";
import {
  PENDING_AI_STEPS,
  useAIAssistant,
} from "@/context/AIAssistantContext";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { formatRupiah } from "@/lib/api";
import type {
  AgentRecommendationAPI,
  AgentUIActionAPI,
} from "@/types/api";

const STARTER_CARDS = [
  {
    id: "cheapest",
    title: "Cari Termurah",
    prompt: "Cari 100 kg cabai merah keriting di bawah 24rb",
    icon: Search,
    bgVar: "var(--md-sys-color-primary-container)",
    fgVar: "var(--md-sys-color-on-primary-container)",
  },
  {
    id: "pooling",
    title: "Gabung Stok",
    prompt: "Butuh 300 kg cabai merah keriting, budget 24rb/kg, cari kombinasi termurah",
    icon: Layers,
    bgVar: "var(--md-sys-color-tertiary-container)",
    fgVar: "var(--md-sys-color-on-tertiary-container)",
  },
  {
    id: "catering",
    title: "Belanja Katering",
    prompt: "Buat katering: 30 kg tomat, 20 kg cabai rawit, 50 kg beras medium. Total maksimal 2 juta",
    icon: ShoppingCart,
    bgVar: "var(--md-sys-color-secondary-container)",
    fgVar: "var(--md-sys-color-on-secondary-container)",
  },
  {
    id: "market_check",
    title: "Cek Harga Pasar",
    prompt: "Berapa harga wajar bawang merah hari ini dan siapa petani termurahnya?",
    icon: BarChart3,
    bgVar: "var(--md-sys-color-surface-container-highest)",
    fgVar: "var(--md-sys-color-primary)",
  },
] as const;

const CAPABILITY_PILLS = [
  { icon: BarChart3, label: "Acuan Bapanas" },
  { icon: Layers, label: "Gabung Stok" },
  { icon: ShoppingCart, label: "Otomatis Keranjang" },
] as const;

const PROMPT_SOURCES: PromptBarSource[] = [
  {
    key: "files",
    name: "Foto & lampiran",
    description: "Unggah gambar dari perangkat",
    icon: Paperclip,
    attach: true,
  },
  {
    key: "market_price",
    name: "Harga Bapanas",
    description: "Prioritaskan banding harga pasar",
    icon: BarChart3,
  },
  {
    key: "farmers_db",
    name: "Stok Petani Terdekat",
    description: "Utamakan stok siap kirim terdekat",
    icon: Store,
  },
];

const PROMPT_COMMANDS: PromptBarCommand[] = [
  {
    key: "cari",
    name: "/cari",
    description: "Cari di katalog & buka halaman pencarian",
    template: "Bukain pencarian ",
  },
  {
    key: "detail",
    name: "/detail",
    description: "Langsung buka halaman deskripsi produk terbaik",
    template: "Tampilkan halaman deskripsi ",
  },
  {
    key: "harga",
    name: "/harga",
    description: "Buka acuan harga pasar & cari paling hemat",
    template: "Cek acuan harga dan pemasok termurah untuk ",
  },
  {
    key: "keranjang",
    name: "/keranjang",
    description: "Tambahkan komoditas terbaik ke keranjang",
    template: "Masukkan ke keranjang 50 kg ",
  },
];

const FARMER_STARTER_CARDS = [
  {
    id: "quick_listing",
    title: "Listing Cepat",
    prompt: "Saya baru panen 150 kg tomat di Lembang, tolong buatkan produknya dengan harga bersaing",
    icon: Store,
    bgVar: "var(--md-sys-color-primary-container)",
    fgVar: "var(--md-sys-color-on-primary-container)",
  },
  {
    id: "market_price",
    title: "Cek Harga Pasar",
    prompt: "Berapa harga wajar cabai merah keriting hari ini biar cepat laku ke katering?",
    icon: BarChart3,
    bgVar: "var(--md-sys-color-tertiary-container)",
    fgVar: "var(--md-sys-color-on-tertiary-container)",
  },
  {
    id: "clearance_promo",
    title: "Promo Cuci Gudang",
    prompt: "Stok kentang sisa 80 kg harus habis besok, buatkan strategi diskon & teks promosinya",
    icon: Zap,
    bgVar: "var(--md-sys-color-secondary-container)",
    fgVar: "var(--md-sys-color-on-secondary-container)",
  },
  {
    id: "farmer_b2b_pitch",
    title: "Tawaran Rutin B2B",
    prompt: "Buatkan teks penawaran cabai rawit merah 50 kg untuk katering dan restoran",
    icon: MessageCircle,
    bgVar: "var(--md-sys-color-surface-container-highest)",
    fgVar: "var(--md-sys-color-primary)",
  },
] as const;

const FARMER_CAPABILITY_PILLS = [
  { icon: BarChart3, label: "Harga Bapanas" },
  { icon: Store, label: "Isi Form Otomatis" },
  { icon: Copy, label: "Teks Promosi WA" },
] as const;

const FARMER_COMMANDS: PromptBarCommand[] = [
  {
    key: "listing",
    name: "/listing",
    description: "Buat produk & isi form otomatis dari hasil panen",
    template: "Saya baru panen ",
  },
  {
    key: "harga",
    name: "/harga",
    description: "Cek harga wajar Bapanas & kompetitor hari ini",
    template: "Berapa harga wajar hari ini untuk ",
  },
  {
    key: "promo",
    name: "/promo",
    description: "Buat strategi diskon & teks promosi siap salin",
    template: "Buatkan strategi diskon dan teks promosi untuk ",
  },
];

const TOOL_LABELS: Record<string, string> = {
  get_market_price: "Harga Pasar DB",
  get_bapanas_price: "Harga Bapanas DB",
  autofill_product_form: "Isi Form Produk",
  generate_marketing_campaign: "Strategi Promo",
  search_farmers_db: "Stok Petani DB",
  calculate_pooling_plan: "Optimasi Gabungan",
  calculate_shopping_basket: "Kalkulator Belanja",
  get_buyer_segments: "Segmen Pembeli",
  display_recommended_products: "Tampilkan Rekomendasi",
  control_marketplace_ui: "Kontrol Layar",
};

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<SpeechRecognitionAlternativeLike>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface BerandaAIChatPanelProps {
  onClose: () => void;
}

function shortModelLabel(
  provider?: string,
  isFallback?: boolean,
  cached?: boolean,
  model?: string
): string {
  if (isFallback) return "Mode Cepat SQL";
  let base = provider === "nvidia" ? "Nemotron 3.5" : "Gemma 4 26B";
  if (provider !== "nvidia" && model) {
    const low = model.toLowerCase();
    if (low.startsWith("@cf/")) base = "Gemma 4 26B · CF";
    else if (low.includes("gemini-3.5-flash-lite")) base = "Gemini 3.5 Flash-Lite";
    else if (low.includes("gemini-3.1-flash-lite")) base = "Gemini 3.1 Flash-Lite";
    else if (low.includes("gemini-3.5-flash")) base = "Gemini 3.5 Flash";
    else if (low.includes("gemma-4-31b")) base = "Gemma 4 31B";
  }
  return cached ? `${base} · Cache` : base;
}

function formatGreetingName(fullName?: string): string {
  const cleaned = (fullName || "").trim();
  if (!cleaned) return "";
  const parts = cleaned.split(/\s+/);
  const first = parts[0].toLowerCase();
  if (
    parts.length >= 2 &&
    ["katering", "restoran", "warung", "rumah", "dapur", "kedai", "toko", "cv", "pt", "poktan", "gapoktan"].includes(first)
  ) {
    return `${parts[0]} ${parts[1]}`;
  }
  return parts[0];
}

function cleanReasoningText(raw?: string): string {
  if (!raw) return "";
  return raw
    .replace(/\bMutu\s+GRADE_A\b/gi, "Mutu A")
    .replace(/\bMutu\s+GRADE_B\b/gi, "Mutu B")
    .replace(/\bMutu\s+GRADE_CURAH\b/gi, "Curah")
    .replace(/\bGRADE_A\b/g, "Mutu A")
    .replace(/\bGRADE_B\b/g, "Mutu B")
    .replace(/\bGRADE_CURAH\b/g, "Curah");
}

function renderActionIcon(type?: string) {
  switch (type) {
    case "DISPLAY_RECOMMENDED_PRODUCTS":
    case "OPEN_CATEGORIES":
      return <LayoutGrid className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case "OPEN_SEARCH":
      return <Search className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case "OPEN_PRODUCT":
      return <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case "AUTOFILL_PRODUCT_FORM":
    case "OPEN_FARMER":
      return <Store className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case "OPEN_PRICES":
      return <BarChart3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case "OPEN_CART":
    case "ADD_TO_CART":
    case "CONFIRM_ORDER":
      return <ShoppingCart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case "OPEN_HOME":
      return <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    default:
      return <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
  }
}

function actionFallbackLabel(act: AgentUIActionAPI): string {
  if (act.label) return act.label;
  switch (act.type) {
    case "DISPLAY_RECOMMENDED_PRODUCTS":
      return act.title || "Tampilkan rekomendasi produk pilihan AI";
    case "OPEN_PRODUCT":
      return "Buka halaman deskripsi produk";
    case "OPEN_SEARCH":
      return act.query ? `Buka pencarian "${act.query}"` : "Buka pencarian katalog";
    case "AUTOFILL_PRODUCT_FORM":
      return "Buka & isi otomatis form produk";
    case "OPEN_FARMER":
      return "Buka profil toko petani";
    case "OPEN_PRICES":
      return "Buka acuan harga pasar";
    case "OPEN_CATEGORIES":
      return "Buka semua kategori";
    case "OPEN_CART":
      return "Buka keranjang belanja";
    case "ADD_TO_CART":
      return "Tambahkan ke keranjang";
    case "CONFIRM_ORDER":
      return "Menunggu konfirmasi pesanan";
    case "OPEN_HOME":
      return "Kembali ke Beranda";
    default:
      return "Jalankan aksi layar";
  }
}

export function BerandaAIChatPanel({ onClose }: BerandaAIChatPanelProps) {
  const { user } = useAuth();
  const { openOrCreateChat } = useMarketplace();
  const { showSnack } = useTheme();
  const router = useRouter();
  const {
    autoNavigate,
    setAutoNavigate,
    draft,
    setDraft,
    attachments,
    setAttachments,
    messages,
    hoveredStockId,
    setHoveredStockId,
    busy,
    isGuest,
    guestLimitReached,
    clearMessages,
    markMessageRevealed,
    confirmOrderMessage,
    cancelOrderMessage,
    submitClarificationAnswers,
    sendPrompt,
    stopPrompt,
    executeUIAction,
    applyFarmerAutofill,
  } = useAIAssistant();

  const isFarmer = user?.role === "FARMER";
  const activeStarterCards = isFarmer ? FARMER_STARTER_CARDS : STARTER_CARDS;
  const activeCapabilityPills = isFarmer ? FARMER_CAPABILITY_PILLS : CAPABILITY_PILLS;
  const activeCommands = isFarmer ? FARMER_COMMANDS : PROMPT_COMMANDS;

  const [listening, setListening] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [jumpCoords, setJumpCoords] = useState<{
    startX: number;
    startY: number;
    ctrlX: number;
    ctrlY: number;
    endX: number;
    endY: number;
  } | null>(null);
  const [justLanded, setJustLanded] = useState(false);
  const [celebrateHappy, setCelebrateHappy] = useState(false);
  const [mascotBoop, setMascotBoop] = useState<0 | 1 | 2>(0);
  const [flappyOpen, setFlappyOpen] = useState(false);
  const isJumping = jumpCoords !== null;
  const mascotTapRef = useRef<{ count: number; timer: number | null }>({
    count: 0,
    timer: null,
  });

  const handleMascotEasterEggClick = () => {
    const tap = mascotTapRef.current;
    if (tap.timer !== null) {
      window.clearTimeout(tap.timer);
      tap.timer = null;
    }
    const next = tap.count + 1;
    if (next >= 3) {
      tap.count = 0;
      setMascotBoop(0);
      setFlappyOpen(true);
      return;
    }
    tap.count = next;
    setMascotBoop(next as 1 | 2);
    tap.timer = window.setTimeout(() => {
      tap.count = 0;
      tap.timer = null;
      setMascotBoop(0);
    }, 950);
  };

  const handleCopyReply = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      showSnack("Jawaban AI berhasil disalin");
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 1800);
    } catch {
      showSnack("Gagal menyalin teks");
    }
  };

  const panelRef = useRef<HTMLDivElement | null>(null);
  const headerLeftRef = useRef<HTMLDivElement | null>(null);
  const heroMascotRef = useRef<HTMLDivElement | null>(null);
  const flyWrapRef = useRef<HTMLDivElement | null>(null);
  const sparkRef0 = useRef<HTMLSpanElement | null>(null);
  const sparkRef1 = useRef<HTMLSpanElement | null>(null);
  const sparkRef2 = useRef<HTMLSpanElement | null>(null);
  const prevBusyRef = useRef(busy);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const speechRef = useRef<SpeechRecognitionLike | null>(null);

  // Trigger brief joyful facial expression right after AI finishes answering
  useEffect(() => {
    const wasBusy = prevBusyRef.current;
    prevBusyRef.current = busy;
    if (!wasBusy || busy || messages.length === 0) return;

    const latest = messages[messages.length - 1];
    if (latest?.role !== "assistant" || latest.error) return;

    const onTimer = window.setTimeout(() => setCelebrateHappy(true), 0);
    const offTimer = window.setTimeout(() => setCelebrateHappy(false), 2600);
    return () => {
      window.clearTimeout(onTimer);
      window.clearTimeout(offTimer);
    };
  }, [busy, messages]);

  // Run 60fps quadratic Bézier parabolic arc flight from empty-state hero to header avatar slot
  useEffect(() => {
    if (!jumpCoords) return;
    const flyEl = flyWrapRef.current;
    if (!flyEl) {
      const doneTimer = window.setTimeout(() => setJumpCoords(null), 0);
      return () => window.clearTimeout(doneTimer);
    }

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      const doneTimer = window.setTimeout(() => setJumpCoords(null), 0);
      return () => window.clearTimeout(doneTimer);
    }

    const { startX, startY, ctrlX, ctrlY, endX, endY } = jumpCoords;
    const sparks = [sparkRef0.current, sparkRef1.current, sparkRef2.current];
    const duration = 700;
    const t0 = performance.now();
    let rafId = 0;
    let landTimer: number | null = null;

    const evalQuad = (u: number) => {
      const inv = 1 - u;
      return {
        x: inv * inv * startX + 2 * inv * u * ctrlX + u * u * endX,
        y: inv * inv * startY + 2 * inv * u * ctrlY + u * u * endY,
      };
    };

    const easeInOutCubic = (x: number) =>
      x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);

      let x = startX;
      let y = startY;
      let sx = 1;
      let sy = 1;
      let rot = 0;

      if (p < 0.14) {
        // Anticipation crouch before liftoff
        const c = Math.sin((p / 0.14) * Math.PI * 0.5);
        sx = 1 + 0.16 * c;
        sy = 1 - 0.18 * c;
        y = startY + 4 * c;
        rot = -4 * c;
      } else {
        const flightRaw = Math.min(1, (p - 0.14) / 0.86);
        const u = easeInOutCubic(flightRaw);
        const pos = evalQuad(u);
        x = pos.x;
        y = pos.y;

        // Shrink smoothly from hero 56px -> header 36px (scale 1.0 -> 0.643)
        const baseScale = 1 - 0.357 * u;
        const stretch = Math.sin(u * Math.PI);
        sx = baseScale * (1 - 0.08 * stretch);
        sy = baseScale * (1 + 0.11 * stretch);
        rot = Math.sin(u * Math.PI * 1.15) * -18;

        // Position fading lime sparkle trail along previous parabolic points
        sparks.forEach((sp, idx) => {
          if (!sp) return;
          const lagU = u - (idx + 1) * 0.075;
          if (lagU <= 0.02 || lagU >= 0.96) {
            sp.style.opacity = "0";
            return;
          }
          const spPos = evalQuad(lagU);
          const fade = Math.max(0, 1 - idx * 0.25) * Math.sin(u * Math.PI);
          const spScale = Math.max(0.35, 1 - idx * 0.24);
          sp.style.opacity = fade.toFixed(2);
          sp.style.transform = `translate3d(${(spPos.x - 3.5).toFixed(1)}px, ${(
            spPos.y - 3.5
          ).toFixed(1)}px, 0) scale(${spScale})`;
        });
      }

      flyEl.style.transform = `translate3d(${(x - 28).toFixed(1)}px, ${(
        y - 28
      ).toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg) scale(${sx.toFixed(
        3
      )}, ${sy.toFixed(3)})`;

      if (p < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setJumpCoords(null);
        setJustLanded(true);
        landTimer = window.setTimeout(() => setJustLanded(false), 460);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (landTimer !== null) window.clearTimeout(landTimer);
    };
  }, [jumpCoords]);

  const handleSendWithJump = (
    rawText: string,
    meta?: Partial<PromptBarSendMeta>
  ) => {
    const trimmed = rawText.trim();
    const hasFiles = Boolean(meta?.attachments?.length || attachments.length);
    if ((!trimmed && !hasFiles) || busy) return;

    if (messages.length === 0 && panelRef.current && heroMascotRef.current) {
      const panelRect = panelRef.current.getBoundingClientRect();
      const heroRect = heroMascotRef.current.getBoundingClientRect();
      const headerRect = headerLeftRef.current?.getBoundingClientRect();

      const startX = heroRect.left - panelRect.left + heroRect.width / 2;
      const startY = heroRect.top - panelRect.top + heroRect.height / 2;
      const endX = headerRect
        ? headerRect.left - panelRect.left + 18
        : 34;
      const endY = headerRect
        ? headerRect.top - panelRect.top + headerRect.height / 2
        : 28;

      const ctrlX = Math.min(
        panelRect.width - 36,
        startX + Math.max(44, (startX - endX) * 0.35)
      );
      const ctrlY = Math.max(10, endY - 18);

      setJumpCoords({ startX, startY, ctrlX, ctrlY, endX, endY });
    }

    void sendPrompt(rawText, meta);
  };

  const latestMsg = messages[messages.length - 1];
  const heroMascotMood: AgriMascotMood =
    mascotBoop === 2 ? "happy" : mascotBoop === 1 ? "curious" : "idle";
  const headerMascotMood: AgriMascotMood = isJumping
    ? "jumping"
    : mascotBoop === 2
    ? "happy"
    : mascotBoop === 1
    ? "curious"
    : busy
    ? "thinking"
    : latestMsg?.role === "assistant" &&
      latestMsg.clarificationStatus === "pending"
    ? "curious"
    : celebrateHappy
    ? "happy"
    : "idle";

  const showHeaderMascotSlot = messages.length > 0 || isJumping;

  useEffect(() => {
    const tapState = mascotTapRef.current;
    return () => {
      speechRef.current?.stop();
      if (tapState.timer !== null) {
        window.clearTimeout(tapState.timer);
      }
    };
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  const handlePickFiles = () => {
    fileInputRef.current?.click();
  };

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      showSnack("Ukuran berkas maksimal 4 MB ya");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl =
        typeof reader.result === "string" ? reader.result : undefined;
      setAttachments((prev) => [
        ...prev.slice(-2),
        {
          id: `att-${Date.now()}`,
          name: file.name,
          previewUrl: file.type.startsWith("image/") ? dataUrl : undefined,
          dataUrl,
        },
      ]);
    };
    reader.readAsDataURL(file);
  };

  const handleDictate = () => {
    if (listening) {
      speechRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      showSnack("Browser ini belum mendukung dikte suara");
      return;
    }

    try {
      const rec = new SR();
      rec.lang = "id-ID";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const spoken = ev.results?.[0]?.[0]?.transcript?.trim();
        if (spoken) {
          setDraft((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
        }
      };
      rec.onerror = () => {
        setListening(false);
        showSnack("Mikrofon tidak terdeteksi atau izin ditolak");
      };
      rec.onend = () => {
        setListening(false);
      };
      speechRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      showSnack("Gagal memulai dikte suara");
    }
  };

  const handleOpenProduct = (rec: AgentRecommendationAPI) => {
    executeUIAction(
      {
        type: "OPEN_PRODUCT",
        stock_id: rec.stock_id,
        commodity_slug: rec.commodity_slug,
        farmer_id: rec.farmer_id,
        label: `Membuka detail ${rec.commodity || "produk"} — ${rec.farmer_name}`,
      },
      { fromUserClick: true }
    );
  };

  const handleChatFarmer = async (rec: AgentRecommendationAPI) => {
    await openOrCreateChat({
      slug: rec.commodity_slug || "cabai_merah_keriting",
      stockId: rec.stock_id,
      farmerId: rec.farmer_id,
      farmerName: rec.farmer_name,
      farmerArea: rec.origin || "Jawa Barat",
      buyerName: user?.name || "Pembeli Bisnis",
      buyerId: user?.user_id || "guest",
      buyerArea: user?.regency || "Kota Bandung",
    });
    router.push("/chat");
  };

  return (
    <div
      ref={panelRef}
      className="relative flex flex-col h-full min-h-0 overflow-hidden"
    >
      {/* EASTER EGG: FLAPPY TUNAS (triggered by triple-clicking the AgriLink AI mascot) */}
      {flappyOpen ? (
        <FlappyMascotGame onClose={() => setFlappyOpen(false)} />
      ) : null}

      {/* PARABOLIC FLIGHT OVERLAY (Center Hero -> Header Slot on first chat) */}
      {jumpCoords ? (
        <>
          <span
            ref={sparkRef0}
            className="ai-mascot-spark"
            style={{ opacity: 0 }}
            aria-hidden="true"
          />
          <span
            ref={sparkRef1}
            className="ai-mascot-spark"
            style={{ opacity: 0 }}
            aria-hidden="true"
          />
          <span
            ref={sparkRef2}
            className="ai-mascot-spark"
            style={{ opacity: 0 }}
            aria-hidden="true"
          />
          <div
            ref={flyWrapRef}
            className="ai-mascot-fly-overlay ai-empty-mascot-badge"
            style={{
              width: 56,
              height: 56,
              animation: "none",
              transform: `translate3d(${(jumpCoords.startX - 28).toFixed(
                1
              )}px, ${(jumpCoords.startY - 28).toFixed(1)}px, 0)`,
            }}
            aria-hidden="true"
          >
            <AgriMascot mood="jumping" size={38} />
          </div>
        </>
      ) : null}

      {/* PINNED COMPACT HEADER */}
      <div
        className="px-4 py-3 shrink-0 flex items-center justify-between gap-2"
        style={{
          borderBottom:
            "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 36%, transparent)",
        }}
      >
        <div ref={headerLeftRef} className="flex items-center min-w-0">
          <div
            onClick={showHeaderMascotSlot ? handleMascotEasterEggClick : undefined}
            className={`shrink-0 inline-flex items-center justify-center rounded-2xl overflow-hidden transition-[width,margin,opacity,transform] duration-300 ${
              showHeaderMascotSlot ? "cursor-pointer active:scale-90" : ""
            } ${justLanded ? "ai-mascot-landed" : ""}`}
            style={{
              width: showHeaderMascotSlot ? 36 : 0,
              height: 36,
              marginRight: showHeaderMascotSlot ? 10 : 0,
              opacity: showHeaderMascotSlot && !isJumping ? 1 : 0,
              backgroundColor: "var(--md-sys-color-surface-container)",
              transform:
                mascotBoop === 2
                  ? "scale(1.12) rotate(-6deg)"
                  : mascotBoop === 1
                  ? "scale(1.06) rotate(4deg)"
                  : undefined,
            }}
            aria-hidden={!showHeaderMascotSlot}
          >
            {showHeaderMascotSlot ? (
              <AgriMascot mood={headerMascotMood} size={26} interactive />
            ) : null}
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-sm font-extrabold m-0 truncate">
              {isFarmer ? "Asisten Jualan AI" : "Asisten AI AgriLink"}
            </h2>
            <p
              className="text-[11.5px] m-0 truncate"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              {isFarmer
                ? "Bantu harga Bapanas, katalog & promo"
                : "Bisa cari & buka produk otomatis"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              const next = !autoNavigate;
              setAutoNavigate(next);
              showSnack(
                next
                  ? "Kontrol layar AI aktif, AI bisa buka pencarian & detail otomatis"
                  : "Kontrol layar otomatis dijeda, klik kartu untuk buka manual"
              );
            }}
            aria-pressed={autoNavigate}
            aria-label={
              autoNavigate
                ? "Nonaktifkan kontrol layar otomatis AI"
                : "Aktifkan kontrol layar otomatis AI"
            }
            title={
              autoNavigate
                ? "Kontrol layar otomatis: Aktif (klik untuk jeda)"
                : "Kontrol layar otomatis: Nonaktif (klik untuk aktifkan)"
            }
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full font-display text-[11px] font-bold border-none cursor-pointer transition-colors"
            style={{
              backgroundColor: autoNavigate
                ? "color-mix(in srgb, var(--md-sys-color-primary-container) 58%, var(--md-sys-color-surface-container))"
                : "var(--md-sys-color-surface-container)",
              color: autoNavigate
                ? "var(--md-sys-color-primary)"
                : "var(--md-sys-color-on-surface-variant)",
            }}
          >
            <Zap className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{autoNavigate ? "Auto" : "Manual"}</span>
          </button>

          {messages.length > 0 && !(isGuest && guestLimitReached) ? (
            <button
              type="button"
              onClick={clearMessages}
              aria-label="Reset & hapus sesi chat lama"
              title="Reset percakapan dari nol (hapus sesi lama)"
              className="android-icon-btn"
              style={{ width: 34, height: 34 }}
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel Asisten AI"
            title="Tutup panel"
            className="android-icon-btn"
            style={{ width: 34, height: 34 }}
          >
            <PanelRightClose className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* SCROLLABLE CHAT MESSAGES */}
      <div
        ref={scrollRef}
        className={`flex-1 min-h-0 overflow-y-auto overscroll-y-contain px-4 py-4 ${
          messages.length === 0 ? "flex flex-col" : "space-y-4"
        }`}
      >
        {messages.length === 0 ? (
          <div className="ai-empty-canvas m3-view-enter">
            {/* CENTERED EXPRESSIVE BOTANICAL HERO */}
            <div className="flex-1 flex flex-col items-center justify-center text-center px-3 py-6">
              <div className="relative mb-4">
                <div className="ai-empty-mascot-glow" aria-hidden="true" />
                <div
                  ref={heroMascotRef}
                  role="button"
                  tabIndex={0}
                  onClick={handleMascotEasterEggClick}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleMascotEasterEggClick();
                    }
                  }}
                  aria-label="Maskot Asisten AI AgriLink"
                  className="ai-empty-mascot-badge cursor-pointer select-none transition-transform duration-150 active:scale-90"
                  style={{
                    transform:
                      mascotBoop === 2
                        ? "scale(1.12) rotate(-6deg)"
                        : mascotBoop === 1
                        ? "scale(1.06) rotate(5deg)"
                        : undefined,
                  }}
                >
                  <AgriMascot mood={heroMascotMood} size={38} interactive />
                </div>
              </div>

              <div
                className="font-display text-[12px] font-bold tracking-wide mb-1.5"
                style={{ color: "var(--md-sys-color-primary)" }}
              >
                Halo{user?.name ? `, ${formatGreetingName(user.name)}` : ""}!
              </div>

              <h3
                className="font-display text-[20px] font-extrabold tracking-[-0.02em] leading-[1.24] m-0 max-w-[300px] text-balance"
                style={{ color: "var(--md-sys-color-on-surface)" }}
              >
                {isFarmer
                  ? "Mau jual panen apa hari ini?"
                  : "Mau belanja panen apa hari ini?"}
              </h3>

              <p
                className="text-[12.5px] leading-[1.58] mt-2.5 mb-5 max-w-[320px] text-balance"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                {isFarmer
                  ? "Ceritakan hasil panen, stok sisa, atau target penjualan. Aku cek harga Bapanas, isi form produk, dan buatkan promosinya."
                  : "Tulis komoditas, jumlah, atau budgetmu. Aku bantu carikan petani termurah terdekat sampai masuk keranjang."}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 px-2">
                {activeCapabilityPills.map((cap, idx) => {
                  const Icon = cap.icon;
                  return (
                    <React.Fragment key={cap.label}>
                      {idx > 0 ? (
                        <span
                          aria-hidden="true"
                          className="hidden sm:inline text-[10px] opacity-35"
                          style={{
                            color: "var(--md-sys-color-on-surface-variant)",
                          }}
                        >
                          •
                        </span>
                      ) : null}
                      <span
                        className="inline-flex items-center gap-1.5 text-[11px] font-semibold"
                        style={{
                          color: "var(--md-sys-color-on-surface-variant)",
                        }}
                      >
                        <Icon
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: "var(--md-sys-color-primary)" }}
                          aria-hidden="true"
                        />
                        <span>{cap.label}</span>
                      </span>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>

            {/* CONTAINER-RESPONSIVE STARTER CARDS DOCKED ABOVE PROMPT BAR */}
            <div className="space-y-2 pb-1">
              <div className="flex items-center justify-between px-1">
                <span
                  className="font-display text-[11px] font-extrabold uppercase tracking-wider"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
                  Coba mulai dari sini
                </span>
                <span
                  className="text-[10.5px] font-medium"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
                  Ketik <code className="font-mono opacity-90">/</code> untuk perintah
                </span>
              </div>

              <div className="ai-empty-grid">
                {activeStarterCards.map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      disabled={busy || guestLimitReached}
                      onClick={() => handleSendWithJump(card.prompt)}
                      className="ai-starter-card group"
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-6 h-6 rounded-lg inline-flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: card.bgVar,
                              color: card.fgVar,
                            }}
                          >
                            <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                          <span className="font-display text-[12px] font-extrabold truncate">
                            {card.title}
                          </span>
                        </div>
                        <ArrowUpRight
                          className="w-3.5 h-3.5 shrink-0 opacity-45 transition-transform duration-200 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                          aria-hidden="true"
                        />
                      </div>
                      <span
                        className="text-[11.5px] leading-snug line-clamp-2"
                        style={{
                          color: "var(--md-sys-color-on-surface-variant)",
                        }}
                      >
                        {card.prompt}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) =>
            msg.role === "user" ? (
              <div key={msg.id} className="flex flex-col items-end gap-1.5">
                {msg.attachments?.length ? (
                  <div className="flex flex-wrap justify-end gap-1">
                    {msg.attachments.map((att) => (
                      <span
                        key={att.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-display font-bold"
                        style={{
                          backgroundColor:
                            "var(--md-sys-color-surface-container-high)",
                          color: "var(--md-sys-color-on-surface-variant)",
                        }}
                      >
                        <Paperclip className="w-3 h-3" aria-hidden="true" />
                        <span className="max-w-[140px] truncate">{att.name}</span>
                      </span>
                    ))}
                  </div>
                ) : null}
                <div
                  className="max-w-[88%] px-3.5 py-2.5 rounded-[18px] rounded-br-md text-xs sm:text-[13px] leading-relaxed font-medium"
                  style={{
                    backgroundColor: "var(--md-sys-color-primary-container)",
                    color: "var(--md-sys-color-on-primary-container)",
                  }}
                >
                  {msg.text}
                </div>
              </div>
            ) : (
              <div key={msg.id} className="space-y-2.5">
                {msg.error ? (
                  <div
                    role="alert"
                    className="p-3 rounded-[16px] m3-guard-red text-xs font-medium leading-relaxed"
                  >
                    {msg.error}
                  </div>
                ) : (
                  <>
                    {/* SINGLE MOUNTED THOUGHTLINE: clean at top of assistant turn (working -> settled in-place) */}
                    {msg.steps?.length || msg.working ? (
                      <div className="px-1">
                        <ThoughtLine
                          working={Boolean(msg.working)}
                          label={`${
                            msg.provider === "nvidia"
                              ? "Nemotron 3.5"
                              : "Gemma 4 26B"
                          } sedang berpikir…`}
                          doneLabel="Berpikir selama"
                          elapsed={msg.working ? undefined : msg.elapsedSec}
                          showTimer={true}
                          steps={msg.steps || PENDING_AI_STEPS.slice(0, 1)}
                          detailNote={msg.response?.thinking}
                          collapsible={true}
                          collapseOnSettle={true}
                          fontSize={13.5}
                        />
                      </div>
                    ) : null}

                    {!msg.working && msg.response ? (
                      <div className="space-y-3 m3-view-enter">
                        {/* INTERACTIVE AI HANDS ACTION PILL (skip when interactive confirmation card is rendered below) */}
                        {msg.response.ui_action &&
                        msg.response.ui_action.type &&
                        msg.response.ui_action.type !== "NONE" &&
                        msg.response.ui_action.type !== "CONFIRM_ORDER" ? (
                          <button
                            type="button"
                            onClick={() =>
                              executeUIAction(msg.response!.ui_action!, {
                                fromUserClick: true,
                                alreadyExecuted: Boolean(msg.actionExecuted),
                                messageId: msg.id,
                              })
                            }
                            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[14px] border-none cursor-pointer text-left transition-opacity hover:opacity-90"
                            style={{
                              backgroundColor:
                                "var(--md-sys-color-secondary-container)",
                              color:
                                "var(--md-sys-color-on-secondary-container)",
                            }}
                          >
                            <span className="inline-flex items-center gap-2 min-w-0 font-display text-[11.5px] font-extrabold">
                              {renderActionIcon(msg.response.ui_action.type)}
                              <span className="truncate">
                                {actionFallbackLabel(msg.response.ui_action)}
                              </span>
                            </span>
                            <ArrowUpRight
                              className="w-3.5 h-3.5 shrink-0 opacity-80"
                              aria-hidden="true"
                            />
                          </button>
                        ) : null}

                        {/* NATURAL CONVERSATIONAL AI PROSE (EDITORIAL FLOW) */}
                        <div className="px-1 space-y-2.5">
                          <AIMarkdownText
                            text={msg.text}
                            animate={Boolean(msg.animateText)}
                            onDone={() => markMessageRevealed(msg.id)}
                          />

                          {/* QUIET ATTRIBUTION & COPY FOOTER (NO HEAVY PILL CLUTTER) */}
                          <div
                            className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t"
                            style={{
                              borderColor:
                                "color-mix(in srgb, var(--md-sys-color-outline-variant) 22%, transparent)",
                            }}
                          >
                            <div
                              className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-medium"
                              style={{
                                color: "var(--md-sys-color-on-surface-variant)",
                              }}
                            >
                              <span className="inline-flex items-center gap-1 font-semibold">
                                <Zap
                                  className="w-3 h-3"
                                  style={{
                                    color: msg.response.is_fallback
                                      ? "var(--md-sys-color-tertiary)"
                                      : "var(--md-sys-color-primary)",
                                  }}
                                  aria-hidden="true"
                                />
                                <span>
                                  {shortModelLabel(
                                    msg.response.provider || msg.provider,
                                    msg.response.is_fallback,
                                    msg.response.cached,
                                    msg.response.model
                                  )}
                                </span>
                              </span>
                              {(msg.response.tools_used || []).map((t) => (
                                <React.Fragment key={t}>
                                  <span aria-hidden="true" className="opacity-40">
                                    ·
                                  </span>
                                  <span className="opacity-85">
                                    {TOOL_LABELS[t] || t}
                                  </span>
                                </React.Fragment>
                              ))}
                            </div>

                            <button
                              type="button"
                              onClick={() => void handleCopyReply(msg.id, msg.text)}
                              aria-label="Salin jawaban AI"
                              title="Salin jawaban"
                              className="inline-flex items-center gap-1 h-6 px-2 rounded-lg border-none bg-transparent cursor-pointer font-display text-[11px] font-semibold transition-colors hover:bg-[var(--md-sys-color-surface-container)]"
                              style={{
                                color: "var(--md-sys-color-on-surface-variant)",
                              }}
                            >
                              {copiedId === msg.id ? (
                                <Check
                                  className="w-3 h-3"
                                  style={{ color: "var(--md-sys-color-primary)" }}
                                  aria-hidden="true"
                                />
                              ) : (
                                <Copy className="w-3 h-3" aria-hidden="true" />
                              )}
                              <span>{copiedId === msg.id ? "Tersalin" : "Salin"}</span>
                            </button>
                          </div>
                        </div>

                        {/* FARMER AUTOFILL PRODUCT FORM CARD */}
                        {msg.response.autofill_form ? (
                          <div
                            className="rounded-[18px] p-3.5 space-y-2.5"
                            style={{
                              backgroundColor:
                                "var(--md-sys-color-surface-container-high)",
                              border:
                                "1px solid color-mix(in srgb, var(--md-sys-color-primary) 42%, transparent)",
                            }}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-display text-[13px] font-extrabold truncate">
                                  {msg.response.autofill_form.name}
                                </div>
                                <div
                                  className="text-[11px] font-semibold mt-0.5 num"
                                  style={{
                                    color:
                                      "var(--md-sys-color-on-surface-variant)",
                                  }}
                                >
                                  Stok {msg.response.autofill_form.stock_kg} kg
                                  {msg.response.autofill_form.promo_label
                                    ? ` · ${msg.response.autofill_form.promo_label}`
                                    : ""}
                                </div>
                              </div>
                              <div
                                className="font-display text-[14px] font-extrabold num shrink-0"
                                style={{ color: "var(--md-sys-color-primary)" }}
                              >
                                {formatRupiah(
                                  msg.response.autofill_form.price_per_kg
                                )}
                                <span className="text-[10.5px] font-semibold opacity-75">
                                  /kg
                                </span>
                              </div>
                            </div>
                            <p
                              className="text-[11.5px] leading-relaxed m-0"
                              style={{
                                color:
                                  "var(--md-sys-color-on-surface-variant)",
                              }}
                            >
                              {msg.response.autofill_form.description}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                applyFarmerAutofill(
                                  msg.response!.autofill_form!
                                )
                              }
                              className="m3-btn m3-btn-filled m3-btn-sm w-full"
                              style={{ minHeight: 34, fontSize: 12 }}
                            >
                              <Store
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                              <span>Buka &amp; Review Form Produk</span>
                            </button>
                          </div>
                        ) : null}

                        {/* FARMER MARKETING CAMPAIGN / PROMO COPY CARD */}
                        {msg.response.campaign ? (
                          <div
                            className="rounded-[18px] p-3.5 space-y-2.5"
                            style={{
                              backgroundColor:
                                "var(--md-sys-color-surface-container-high)",
                              border:
                                "1px solid color-mix(in srgb, var(--md-sys-color-tertiary) 45%, transparent)",
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className="font-display text-[11px] font-extrabold px-2 py-0.5 rounded-full"
                                style={{
                                  backgroundColor:
                                    "var(--md-sys-color-tertiary-container)",
                                  color:
                                    "var(--md-sys-color-on-tertiary-container)",
                                }}
                              >
                                {msg.response.campaign.goal === "clearance"
                                  ? `Cuci Gudang · Diskon ${msg.response.campaign.discount_percent}%`
                                  : `Penawaran B2B · Diskon ${msg.response.campaign.discount_percent}%`}
                              </span>
                              <span
                                className="font-display text-[13.5px] font-extrabold num"
                                style={{ color: "var(--md-sys-color-primary)" }}
                              >
                                {formatRupiah(
                                  msg.response.campaign.promo_price_per_kg
                                )}
                                /kg
                              </span>
                            </div>
                            <p
                              className="text-[11.5px] m-0 leading-relaxed"
                              style={{
                                color:
                                  "var(--md-sys-color-on-surface-variant)",
                              }}
                            >
                              {msg.response.campaign.strategy}
                            </p>
                            <div
                              className="p-2.5 rounded-xl text-[11.5px] leading-relaxed whitespace-pre-line"
                              style={{
                                backgroundColor:
                                  "var(--md-sys-color-surface-container)",
                                color: "var(--md-sys-color-on-surface)",
                              }}
                            >
                              {msg.response.campaign.promo_copy}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyReply(
                                  `camp-${msg.id}`,
                                  msg.response!.campaign!.promo_copy
                                )
                              }
                              className="m3-btn m3-btn-primary-tonal m3-btn-sm w-full"
                              style={{ minHeight: 34, fontSize: 12 }}
                            >
                              {copiedId === `camp-${msg.id}` ? (
                                <Check
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Copy
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                              )}
                              <span>
                                {copiedId === `camp-${msg.id}`
                                  ? "Teks Promo Tersalin"
                                  : "Copy Teks Promo"}
                              </span>
                            </button>
                          </div>
                        ) : null}

                        {/* INTERACTIVE CLARIFICATION CHOICES + ALWAYS-ON MANUAL INPUT */}
                        {msg.response.clarifications?.length ? (
                          <ClarificationCard
                            questions={msg.response.clarifications}
                            status={msg.clarificationStatus}
                            summary={msg.clarificationSummary}
                            disabled={busy || guestLimitReached}
                            onSubmit={(summaryItems, composedPrompt) =>
                              void submitClarificationAnswers(
                                msg.id,
                                summaryItems,
                                composedPrompt
                              )
                            }
                          />
                        ) : null}

                        {/* INTERACTIVE ORDER CONFIRMATION CARD (SCENARIO 9: HUMAN-IN-THE-LOOP BEFORE ACTION) */}
                        {msg.response.confirmation?.items?.length ? (
                          <div
                            className="rounded-[18px] p-3.5 space-y-2.5"
                            style={{
                              backgroundColor:
                                "var(--md-sys-color-surface-container-high)",
                              border:
                                "1.5px solid color-mix(in srgb, var(--md-sys-color-primary) 55%, transparent)",
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className="inline-flex items-center gap-1.5 font-display text-[11.5px] font-extrabold"
                                style={{ color: "var(--md-sys-color-primary)" }}
                              >
                                <ShoppingCart
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                                <span>Ringkasan Konfirmasi Pesanan</span>
                              </span>
                              <span
                                className="font-display text-[10px] font-bold px-2 py-0.5 rounded-full"
                                style={{
                                  backgroundColor:
                                    "var(--md-sys-color-tertiary-container)",
                                  color:
                                    "var(--md-sys-color-on-tertiary-container)",
                                }}
                              >
                                Belum termasuk ongkir
                              </span>
                            </div>

                            <div className="space-y-1.5">
                              {msg.response.confirmation.items.map((it, idx) => (
                                <div
                                  key={`${it.stock_id}-${idx}`}
                                  className="flex items-start justify-between gap-2 text-[12px] py-1.5 px-2.5 rounded-xl"
                                  style={{
                                    backgroundColor:
                                      "var(--md-sys-color-surface-container)",
                                  }}
                                >
                                  <div className="min-w-0">
                                    <div className="font-display font-bold truncate">
                                      {it.commodity} · {it.quantity_kg} kg
                                    </div>
                                    <div
                                      className="text-[11px] truncate"
                                      style={{
                                        color:
                                          "var(--md-sys-color-on-surface-variant)",
                                      }}
                                    >
                                      {it.farmer_name} ·{" "}
                                      {formatRupiah(it.price_per_kg)}/kg
                                    </div>
                                  </div>
                                  <div
                                    className="font-display font-extrabold num shrink-0"
                                    style={{
                                      color: "var(--md-sys-color-primary)",
                                    }}
                                  >
                                    {formatRupiah(it.subtotal_rp)}
                                  </div>
                                </div>
                              ))}
                            </div>

                            <div
                              className="flex items-center justify-between pt-1.5 border-t text-[12.5px]"
                              style={{
                                borderColor:
                                  "color-mix(in srgb, var(--md-sys-color-outline-variant) 40%, transparent)",
                              }}
                            >
                              <span
                                className="font-semibold"
                                style={{
                                  color:
                                    "var(--md-sys-color-on-surface-variant)",
                                }}
                              >
                                Total barang ({msg.response.confirmation.total_kg} kg)
                              </span>
                              <span
                                className="font-display text-[15px] font-extrabold num"
                                style={{ color: "var(--md-sys-color-primary)" }}
                              >
                                {formatRupiah(
                                  msg.response.confirmation.subtotal_rp
                                )}
                              </span>
                            </div>

                            <p
                              className="text-[11px] m-0 leading-relaxed"
                              style={{
                                color: "var(--md-sys-color-on-surface-variant)",
                              }}
                            >
                              {msg.response.confirmation.note}
                            </p>

                            {msg.confirmationStatus === "confirmed" ? (
                              <div
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-display text-[11.5px] font-extrabold"
                                style={{
                                  backgroundColor:
                                    "var(--md-sys-color-primary-container)",
                                  color:
                                    "var(--md-sys-color-on-primary-container)",
                                }}
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Dikonfirmasi & masuk keranjang</span>
                              </div>
                            ) : msg.confirmationStatus === "cancelled" ? (
                              <div
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-display text-[11.5px] font-bold"
                                style={{
                                  backgroundColor:
                                    "var(--md-sys-color-surface-container)",
                                  color:
                                    "var(--md-sys-color-on-surface-variant)",
                                }}
                              >
                                <span>Pesanan dibatalkan</span>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2 pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => confirmOrderMessage(msg.id)}
                                  className="m3-btn m3-btn-filled m3-btn-sm flex-1"
                                  style={{ minHeight: 36, fontSize: 12 }}
                                >
                                  <Check
                                    className="w-3.5 h-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Ya, Masukkan Keranjang</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => cancelOrderMessage(msg.id)}
                                  className="m3-btn m3-btn-tonal m3-btn-sm"
                                  style={{ minHeight: 36, fontSize: 12 }}
                                >
                                  <span>Batal</span>
                                </button>
                              </div>
                            )}
                          </div>
                        ) : null}

                        {msg.response.recommendations?.length ? (() => {
                          const uniqueCommodities = new Set(
                            msg.response.recommendations
                              .map((r) => r.commodity_slug || r.commodity)
                              .filter(Boolean)
                          ).size;
                          const isMultiCommodity = uniqueCommodities > 1;
                          return (
                          <div className="space-y-2">
                            {msg.response.recommendations.map((rec, idx) => {
                              const isSingleHero = idx === 0 && !isMultiCommodity;
                              const isSyncedHover = Boolean(
                                hoveredStockId &&
                                  (rec.stock_id === hoveredStockId ||
                                    rec.commodity_slug === hoveredStockId)
                              );
                              return (
                              <article
                                key={`${rec.farmer_id}-${rec.stock_id || idx}`}
                                onMouseEnter={() =>
                                  setHoveredStockId(
                                    rec.stock_id || rec.commodity_slug || null
                                  )
                                }
                                onMouseLeave={() => setHoveredStockId(null)}
                                className="rounded-[18px] p-3.5 space-y-2.5 transition-all duration-200"
                                style={{
                                  backgroundColor:
                                    "var(--md-sys-color-surface-container)",
                                  border: isSyncedHover
                                    ? "1px solid color-mix(in srgb, var(--md-sys-color-primary) 72%, transparent)"
                                    : isSingleHero
                                    ? "1px solid color-mix(in srgb, var(--md-sys-color-primary) 34%, transparent)"
                                    : "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 22%, transparent)",
                                  boxShadow: isSyncedHover
                                    ? "0 8px 20px -12px color-mix(in srgb, var(--md-sys-color-primary) 45%, transparent)"
                                    : undefined,
                                }}
                              >
                                {/* LAYER 1: SUBTLE RANK TAG + RATING (LEFT) & PRICE (RIGHT) */}
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span
                                      className="font-display text-[11px] font-extrabold px-2 py-0.5 rounded-lg truncate"
                                      style={{
                                        backgroundColor:
                                          isSingleHero || isMultiCommodity
                                            ? "color-mix(in srgb, var(--md-sys-color-primary-container) 48%, var(--md-sys-color-surface-container-high))"
                                            : "var(--md-sys-color-surface-container-high)",
                                        color:
                                          isSingleHero || isMultiCommodity
                                            ? "var(--md-sys-color-primary)"
                                            : "var(--md-sys-color-on-surface-variant)",
                                      }}
                                    >
                                      {isMultiCommodity
                                        ? `#${idx + 1} · ${rec.commodity || "Termurah"}`
                                        : idx === 0
                                        ? "#1 Paling Cocok"
                                        : `Pilihan #${idx + 1}`}
                                    </span>
                                    {rec.rating ? (
                                      <span
                                        className="inline-flex items-center gap-0.5 text-[11.5px] font-bold num shrink-0"
                                        style={{
                                          color: "var(--md-sys-color-on-surface-variant)",
                                        }}
                                      >
                                        <Star
                                          className="w-3 h-3 fill-current"
                                          style={{ color: "#EAB308" }}
                                          aria-hidden="true"
                                        />
                                        {rec.rating.toFixed(1)}
                                      </span>
                                    ) : null}
                                  </div>

                                  <div className="shrink-0 num leading-none">
                                    <span
                                      className="font-display text-[15px] font-extrabold tracking-tight"
                                      style={{
                                        color: "var(--md-sys-color-primary)",
                                      }}
                                    >
                                      {formatRupiah(rec.price_per_kg)}
                                    </span>
                                    <span
                                      className="text-[11px] font-medium ml-0.5"
                                      style={{
                                        color:
                                          "var(--md-sys-color-on-surface-variant)",
                                      }}
                                    >
                                      /kg
                                    </span>
                                  </div>
                                </div>

                                {/* LAYER 2: FARMER IDENTITY + CLEAN REASONING */}
                                <div className="space-y-1.5">
                                  <div className="min-w-0">
                                    <div
                                      className="font-display text-[13.5px] font-extrabold leading-snug truncate"
                                      style={{
                                        color: "var(--md-sys-color-on-surface)",
                                      }}
                                    >
                                      {rec.farmer_name}
                                    </div>
                                    <div
                                      className="text-[11.5px] mt-0.5 flex items-center gap-1.5 flex-wrap"
                                      style={{
                                        color:
                                          "var(--md-sys-color-on-surface-variant)",
                                      }}
                                    >
                                      {!isMultiCommodity && rec.commodity ? (
                                        <>
                                          <span className="font-semibold">
                                            {rec.commodity}
                                          </span>
                                          {rec.origin ? (
                                            <span aria-hidden="true" className="opacity-45">
                                              ·
                                            </span>
                                          ) : null}
                                        </>
                                      ) : null}
                                      {rec.origin ? (
                                        <span className="inline-flex items-center gap-1">
                                          <MapPin
                                            className="w-3 h-3 shrink-0 opacity-75"
                                            aria-hidden="true"
                                          />
                                          <span>{rec.origin}</span>
                                        </span>
                                      ) : null}
                                    </div>
                                  </div>

                                  {rec.reasoning ? (
                                    <p
                                      className="text-[12px] leading-[1.52] m-0"
                                      style={{
                                        color:
                                          "var(--md-sys-color-on-surface-variant)",
                                      }}
                                    >
                                      {cleanReasoningText(rec.reasoning)}
                                    </p>
                                  ) : null}
                                </div>

                                {/* LAYER 3: QUIET SPECS (LEFT) & COMPACT ACTIONS (RIGHT) */}
                                <div
                                  className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t"
                                  style={{
                                    borderColor:
                                      "color-mix(in srgb, var(--md-sys-color-outline-variant) 22%, transparent)",
                                  }}
                                >
                                  <div
                                    className="flex items-center gap-1.5 text-[11px] font-semibold num"
                                    style={{
                                      color:
                                        "var(--md-sys-color-on-surface-variant)",
                                    }}
                                  >
                                    <span>Stok {rec.available_stock_kg} kg</span>
                                    {rec.quality_grade ? (
                                      <>
                                        <span aria-hidden="true" className="opacity-40">
                                          ·
                                        </span>
                                        <span>{gradeLabel(rec.quality_grade)}</span>
                                      </>
                                    ) : null}
                                  </div>

                                  <div className="flex items-center gap-1.5 ml-auto">
                                    <button
                                      type="button"
                                      onClick={() => void handleChatFarmer(rec)}
                                      aria-label={`Chat ${rec.farmer_name}`}
                                      className="m3-btn m3-btn-tonal m3-btn-sm"
                                      style={{
                                        minHeight: 30,
                                        padding: "0 10px",
                                        fontSize: 11.5,
                                      }}
                                    >
                                      <MessageCircle
                                        className="w-3.5 h-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>Chat</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleOpenProduct(rec)}
                                      className={`m3-btn m3-btn-sm ${
                                        isSingleHero
                                          ? "m3-btn-filled"
                                          : "m3-btn-primary-tonal"
                                      }`}
                                      style={{
                                        minHeight: 30,
                                        padding: "0 12px",
                                        fontSize: 11.5,
                                      }}
                                    >
                                      <span>Lihat Produk</span>
                                      <ArrowUpRight
                                        className="w-3.5 h-3.5"
                                        aria-hidden="true"
                                      />
                                    </button>
                                  </div>
                                </div>
                              </article>
                              );
                            })}
                          </div>
                          );
                        })() : null}
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            )
          )
        )}
      </div>

      {/* HIDDEN FILE INPUT FOR ATTACHMENTS */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.pdf,.csv"
        onChange={handleFilesSelected}
        className="sr-only"
        aria-hidden="true"
      />

      {/* PINNED EXPRESSIVE PROMPTBAR OR GUEST LOGIN GATE */}
      <div
        className="p-3 shrink-0 space-y-2"
        style={{
          backgroundColor: "var(--md-sys-color-surface)",
        }}
      >
        {isGuest && guestLimitReached && !busy ? (
          <div
            className="rounded-[20px] p-4 space-y-3"
            style={{
              backgroundColor: "var(--md-sys-color-surface-container-high)",
            }}
          >
            <div className="flex items-start gap-2.5">
              <span
                className="w-8 h-8 rounded-xl shrink-0 inline-flex items-center justify-center mt-0.5"
                style={{
                  backgroundColor: "var(--md-sys-color-primary-container)",
                  color: "var(--md-sys-color-on-primary-container)",
                }}
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <div
                  className="font-display text-[13px] font-extrabold leading-snug"
                  style={{ color: "var(--md-sys-color-on-surface)" }}
                >
                  Batas 1x pesan AI mode tanpa login tercapai
                </div>
                <p
                  className="text-[11.5px] leading-relaxed m-0"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
                  Masuk atau daftar akun AgriLink untuk lanjut ngobrol bebas dengan Asisten AI dan simpan riwayat chat kamu.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== "undefined" && window.innerWidth < 1024) {
                    onClose();
                  }
                  router.push("/login");
                }}
                className="m3-btn m3-btn-filled m3-btn-sm flex-1"
                style={{ minHeight: 36 }}
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Masuk untuk Lanjut</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== "undefined" && window.innerWidth < 1024) {
                    onClose();
                  }
                  router.push("/register");
                }}
                className="m3-btn m3-btn-tonal m3-btn-sm"
                style={{ minHeight: 36, padding: "0 14px" }}
              >
                <span>Daftar</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {isGuest && !guestLimitReached ? (
              <div
                className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl text-[11px] font-medium"
                style={{
                  backgroundColor: "var(--md-sys-color-surface-container-low)",
                  color: "var(--md-sys-color-on-surface-variant)",
                }}
              >
                <span>Mode tanpa login · Tersisa 1x kirim pesan AI</span>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      typeof window !== "undefined" &&
                      window.innerWidth < 1024
                    ) {
                      onClose();
                    }
                    router.push("/login");
                  }}
                  className="font-display font-bold bg-transparent border-none p-0 cursor-pointer shrink-0"
                  style={{ color: "var(--md-sys-color-primary)" }}
                >
                  Masuk
                </button>
              </div>
            ) : null}
            <PromptBar
              value={draft}
              onValueChange={setDraft}
              placeholder={
                isFarmer
                  ? "Ceritakan panen atau minta teks promo... (ketik /)"
                  : "Suruh AI cari atau buka produk... (ketik /)"
              }
              sources={PROMPT_SOURCES}
              commands={activeCommands}
              busy={busy}
              listening={listening}
              attachments={attachments}
              onRemoveAttachment={(id) =>
                setAttachments((prev) => prev.filter((a) => a.id !== id))
              }
              onSend={handleSendWithJump}
              onStop={stopPrompt}
              onAttach={handlePickFiles}
              onDictate={handleDictate}
              radius={22}
              maxRows={5}
              morphDuration={240}
              squash={0.12}
              tilt={8}
              pressScale={0.96}
            />
          </>
        )}
      </div>
    </div>
  );
}
