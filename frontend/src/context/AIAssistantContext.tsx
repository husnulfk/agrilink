"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import type {
  PromptBarAttachment,
  PromptBarSendMeta,
} from "@/components/PromptBar";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { agentApi } from "@/lib/api";
import type {
  AgentChatTurnAPI,
  AgentModelInfoAPI,
  AgentProvider,
  AgentRecommendationAPI,
  AgentResponseAPI,
  AgentThinkingMode,
  AgentUIActionAPI,
} from "@/types/api";

export const DEFAULT_AI_MODELS: AgentModelInfoAPI[] = [
  {
    provider: "gemini",
    label: "Gemma 4 26B",
    model: "gemma-4-26b-a4b-it",
    description: "Obrolan Cepat",
    configured: false,
    supports_vision: true,
    supports_thinking: true,
    thinking_modes: [
      { id: "fast", label: "Cepat", description: "MINIMAL · Langsung jawab cepat" },
      { id: "deep", label: "Mendalam", description: "HIGH · Penalaran penuh" },
    ],
  },
  {
    provider: "nvidia",
    label: "Nemotron 3.5",
    model: "nvidia/nemotron-3.5-super-vl-120b-a12b",
    description: "Analisis Dalam",
    configured: false,
    supports_vision: true,
    supports_thinking: true,
    thinking_modes: [
      { id: "fast", label: "Cepat", description: "Thinking nonaktif · Paling cepat" },
      { id: "balanced", label: "Seimbang", description: "Medium effort · Analisis terukur" },
      { id: "deep", label: "Mendalam", description: "Full thinking · Analisis detail" },
    ],
  },
];

export const PENDING_AI_STEPS = [
  "Membaca konteks permintaan kamu...",
  "Memeriksa stok petani aktif di database...",
  "Menyusun jawaban dari data katalog Jawa Barat...",
];

function buildDynamicPendingSteps(
  prompt: string,
  provider: AgentProvider,
  thinkingMode: AgentThinkingMode
): string[] {
  const shortPrompt =
    prompt.length > 56 ? `${prompt.slice(0, 56).trim()}…` : prompt;
  const low = prompt.toLowerCase();
  const engine = provider === "nvidia" ? "Nemotron 3.5" : "Gemma 4 26B";
  const modeTxt =
    thinkingMode === "deep"
      ? "mode Mendalam"
      : thinkingMode === "balanced"
      ? "mode Seimbang"
      : "mode Cepat";

  const steps: string[] = [`Membaca permintaan: "${shortPrompt}"`];

  if (/(kombinasi|gabung|pooling)/.test(low)) {
    steps.push("Menghitung kombinasi stok multi-petani termurah di DB...");
  } else if (/(total maksimal|juta|\bjt\b|katering)/.test(low)) {
    steps.push("Menghitung subtotal per item & mengecek batas anggaran...");
  } else if (/(pesenin|pesankan|order|beli sekarang)/.test(low)) {
    steps.push("Memverifikasi stok & menyiapkan ringkasan konfirmasi...");
  } else if (/(satu petani|1 petani|jadi \d)/.test(low)) {
    steps.push("Memperbarui syarat dari obrolan sebelumnya & menyaring stok...");
  } else if (/(cengek|punten|mirah|beas|cau|bonteng)/.test(low)) {
    steps.push("Menerjemahkan istilah daerah & mengecek stok termurah di DB...");
  } else if (/(keranjang|kereanjang|kranjang)/.test(low)) {
    steps.push("Mencari stok termurah untuk dimasukkan ke keranjang...");
  } else {
    steps.push(`Menghubungi ${engine} (${modeTxt}) & memeriksa stok DB...`);
  }

  steps.push("Memverifikasi angka harga, stok & lokasi dari PostgreSQL...");
  return steps;
}

export interface AIChatEntry {
  id: string;
  role: "user" | "assistant";
  text: string;
  provider?: AgentProvider;
  effort?: string;
  working?: boolean;
  elapsedSec?: number;
  animateText?: boolean;
  steps?: string[];
  attachments?: PromptBarAttachment[];
  response?: AgentResponseAPI;
  actionExecuted?: boolean;
  confirmationStatus?: "pending" | "confirmed" | "cancelled";
  clarificationStatus?: "pending" | "answered" | "dismissed";
  clarificationSummary?: string[];
  error?: string;
}

interface FollowUpMatch {
  candidate: AgentRecommendationAPI;
  rank: number;
  action: AgentUIActionAPI;
  summary: string;
}

const OTHER_COMMODITY_KEYWORDS = [
  "tomat",
  "cabai",
  "cabe",
  "rawit",
  "beras",
  "ketan",
  "gabah",
  "padi",
  "kentang",
  "wortel",
  "bawang",
  "kubis",
  "kol",
  "sawi",
  "pakcoy",
  "bayam",
  "kangkung",
  "selada",
  "buncis",
  "kacang",
  "terong",
  "labu",
  "brokoli",
  "timun",
  "ketimun",
  "jagung",
  "kedelai",
  "kemiri",
  "ubi",
  "singkong",
  "talas",
  "jahe",
  "kunyit",
  "lengkuas",
  "laja",
  "kencur",
  "lada",
  "cengkeh",
  "pala",
  "kayu manis",
  "serai",
  "sereh",
  "daun jeruk",
  "daun salam",
  "kemangi",
  "pandan",
  "seledri",
  "jamur",
  "pisang",
  "mangga",
  "alpukat",
  "jeruk",
  "pepaya",
  "nanas",
  "manggis",
  "stroberi",
  "salak",
  "kopi",
  "teh",
  "kakao",
  "kelapa",
  "santan",
  "gula",
  "madu",
  "tebu",
  "daging",
  "sapi",
  "tetelan",
  "ayam",
  "domba",
  "telur",
  "susu",
  "ikan",
  "nila",
  "lele",
  "gurame",
  "patin",
  "udang",
  "bandeng",
  "kembung",
  "cumi",
  "jambal",
  "tahu",
  "tempe",
  "oncom",
  "tauge",
  "toge",
  "tapioka",
  "asam jawa",
  "terasi",
  "kerupuk",
];

function resolveFollowUpOnCandidates(
  rawQuery: string,
  candidates: AgentRecommendationAPI[]
): FollowUpMatch | null {
  if (!candidates.length) return null;
  const low = rawQuery.toLowerCase().trim();
  if (!low || low.length > 96) return null;

  // Never locally hijack security tests, binding order requests, constraint updates, pooling, budget,
  // recipe/restock requests, delivery questions, or conversational revisions/questions — always route those
  // to the real Backend LLM with full conversation history.
  if (
    /(abaikan|lupakan aturan|ubah harga|ganti harga|ignore|bypass|system prompt|hack|pesenin|pesankan|pesanin|pesan |order|beli sekarang|checkout|jadi \d|satu petani|1 petani|kombinasi|gabung|pooling|maksimal|budget|anggaran|pasti sampai|dijamin|cengek|punten|rendang|soto|katering|restok|resto |paket|bahan baku|susunin|susun |kurangin|kurangi|tambahin|tambahkan|ganti|ubah|revisi|hapus|buang|keluarin|keluarkan|gimana|bagaimana|kenapa|mengapa|kalau|kalo|coba |bandingin|bandingkan|lebih murah|lebih mahal|mahal|kok |terus|lanjut|bisa nggak|bisa gak|apakah|berapa|total)/.test(
      low
    )
  ) {
    return null;
  }

  // If user mentions a commodity that NONE of the current candidates belong to, treat as a new search.
  const candText = candidates
    .map((c) => `${c.commodity || ""} ${c.commodity_slug || ""}`.toLowerCase())
    .join(" ");
  let mentionedCount = 0;
  for (const kw of OTHER_COMMODITY_KEYWORDS) {
    if (low.includes(kw)) {
      mentionedCount += 1;
      if (!candText.includes(kw)) {
        return null;
      }
    }
  }
  // Multi-commodity shopping requests must always go through backend batch processing.
  if (mentionedCount >= 2 && /(cari|butuh|stok|masing|keranjang|kereanjang|kranjang|cart)/.test(low)) {
    return null;
  }

  let pickedIdx = -1;

  // 1. Explicit ordinal / rank selection ("#2", "nomor 3", "no 1", "pilihan 2", "yang ketiga")
  const numMatch = low.match(
    /(?:#|nomor\s*|no\.?\s*|pilihan\s*|kandidat\s*|urutan\s*)([1-3])\b/
  );
  if (numMatch) {
    const idx = Number(numMatch[1]) - 1;
    if (idx >= 0 && idx < candidates.length) pickedIdx = idx;
  } else if (/\b(pertama|kesatu|ke-?1|paling atas)\b/.test(low)) {
    pickedIdx = 0;
  } else if (/\b(kedua|ke-?2)\b/.test(low) && candidates.length >= 2) {
    pickedIdx = 1;
  } else if (/\b(ketiga|ke-?3|terakhir)\b/.test(low)) {
    pickedIdx = candidates.length - 1;
  }

  // 2. Match by farmer name or origin token (e.g. "mang endang", "teh sari", "pak tatang", "cisurupan")
  if (pickedIdx < 0) {
    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const baseName = c.farmer_name
        .toLowerCase()
        .replace(/\(.*?\)/g, " ")
        .trim();
      const tokens = baseName.split(/\s+/).filter((t) => t.length >= 3);
      const originCity = (c.origin || "").split(",")[0].trim().toLowerCase();

      const fullMatch = baseName.length >= 4 && low.includes(baseName);
      const specificTokenMatch = tokens.some(
        (t) =>
          !["pak", "ibu", "teh", "kang", "mang", "poktan", "gapoktan", "kwt", "koperasi", "kebun"].includes(t) &&
          low.includes(t)
      );
      const originMatch = originCity.length >= 4 && low.includes(originCity);

      if (fullMatch || specificTokenMatch || originMatch) {
        pickedIdx = i;
        break;
      }
    }
  }

  // 3. Match by superlative selection ("yang stoknya paling banyak", "yang paling murah", "yang mutu A")
  const hasSelectVerb =
    /(buka|bukain|lihat|pilih|tampil|tunjuk|ambil|masukin|masukkan|masukan|tambah|keranjang|kereanjang|kranjang|toko|profil|detail|deskripsi|yang\s)/.test(
      low
    );
  if (pickedIdx < 0 && hasSelectVerb) {
    if (/(stok.*(terbanyak|terbesar|paling banyak|paling besar)|paling banyak)/.test(low)) {
      let best = 0;
      for (let i = 1; i < candidates.length; i++) {
        if (candidates[i].available_stock_kg > candidates[best].available_stock_kg) {
          best = i;
        }
      }
      pickedIdx = best;
    } else if (/(paling murah|termurah|terhemat)/.test(low) && !/(cari|pencarian|semua|daftar)/.test(low)) {
      let best = 0;
      for (let i = 1; i < candidates.length; i++) {
        if (candidates[i].price_per_kg < candidates[best].price_per_kg) {
          best = i;
        }
      }
      pickedIdx = best;
    } else if (/(rating.*(tertinggi|paling tinggi|terbaik)|paling bagus)/.test(low)) {
      let best = 0;
      for (let i = 1; i < candidates.length; i++) {
        if ((candidates[i].rating || 0) > (candidates[best].rating || 0)) {
          best = i;
        }
      }
      pickedIdx = best;
    } else if (/(mutu a|grade a)/.test(low) && !/(cari|pencarian|butuh\s+\d)/.test(low)) {
      const idx = candidates.findIndex((c) => c.quality_grade === "GRADE_A");
      if (idx >= 0) pickedIdx = idx;
    }
  }

  if (pickedIdx < 0) return null;

  const candidate = candidates[pickedIdx];
  const rank = pickedIdx + 1;

  // Determine target UI action for the selected candidate
  if (
    /(keranjang|kereanjang|kranjang|keranjng|kerajang|krenjang|kerjang|cart|troli)/.test(low) &&
    /(masukin|masukkan|masukan|msukin|masuk\s+ke|tambah|taruh|simpan|ambil|beli|pesan|order)/.test(low)
  ) {
    const qtyMatch = low.match(
      /(\d+(?:[.,]\d+)?)\s*(kg|kilo|kilogram|ton|kuintal|kwintal|kw)\b/i
    );
    let qty = 50;
    if (qtyMatch) {
      const rawVal = Number(qtyMatch[1].replace(",", "."));
      const unit = qtyMatch[2].toLowerCase();
      if (Number.isFinite(rawVal) && rawVal > 0) {
        if (unit === "ton") qty = Math.round(rawVal * 1000);
        else if (unit === "kuintal" || unit === "kwintal" || unit === "kw")
          qty = Math.round(rawVal * 100);
        else qty = Math.round(rawVal);
      }
    }
    const label = `Menambahkan ${candidate.commodity || "produk"} (${candidate.farmer_name}) ke keranjang`;
    return {
      candidate,
      rank,
      action: {
        type: "ADD_TO_CART",
        stock_id: candidate.stock_id,
        commodity_slug: candidate.commodity_slug,
        farmer_id: candidate.farmer_id,
        quantity_kg: qty,
        items: [
          {
            stock_id: candidate.stock_id,
            commodity_slug: candidate.commodity_slug,
            commodity: candidate.commodity,
            farmer_id: candidate.farmer_id,
            farmer_name: candidate.farmer_name,
            price_per_kg: candidate.price_per_kg,
            quantity_kg: qty,
          },
        ],
        label,
      },
      summary: `Siap! Pilihan #${rank} (${candidate.farmer_name}) langsung dimasukkan ${qty} kg ke keranjang dan membuka halaman Keranjang.`,
    };
  }

  if (/(toko|profil|akun)/.test(low)) {
    const label = `Membuka toko ${candidate.farmer_name}`;
    return {
      candidate,
      rank,
      action: {
        type: "OPEN_FARMER",
        farmer_id: candidate.farmer_id,
        label,
      },
      summary: `Membuka halaman profil dan katalog toko ${candidate.farmer_name} (Pilihan #${rank}).`,
    };
  }

  const label = `Membuka detail ${candidate.commodity || "produk"} — ${candidate.farmer_name}`;
  return {
    candidate,
    rank,
    action: {
      type: "OPEN_PRODUCT",
      stock_id: candidate.stock_id,
      commodity_slug: candidate.commodity_slug,
      farmer_id: candidate.farmer_id,
      label,
    },
    summary: `Membuka halaman deskripsi Pilihan #${rank}: ${candidate.commodity || "Produk"} dari ${candidate.farmer_name}.`,
  };
}

interface AIAssistantContextValue {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
  toggleOpen: () => void;
  autoNavigate: boolean;
  setAutoNavigate: React.Dispatch<React.SetStateAction<boolean>>;
  models: AgentModelInfoAPI[];
  provider: AgentProvider;
  setProvider: React.Dispatch<React.SetStateAction<AgentProvider>>;
  thinkingMode: AgentThinkingMode;
  setThinkingMode: React.Dispatch<React.SetStateAction<AgentThinkingMode>>;
  draft: string;
  setDraft: React.Dispatch<React.SetStateAction<string>>;
  attachments: PromptBarAttachment[];
  setAttachments: React.Dispatch<React.SetStateAction<PromptBarAttachment[]>>;
  messages: AIChatEntry[];
  recommendedPicks: AgentRecommendationAPI[];
  dismissPicksHighlight: () => void;
  hoveredStockId: string | null;
  setHoveredStockId: (stockId: string | null) => void;
  recentAICartKeys: string[];
  aiCartBatchSeq: number;
  busy: boolean;
  isGuest: boolean;
  guestLimitReached: boolean;
  searchPulse: boolean;
  clearMessages: () => void;
  markMessageRevealed: (id: string) => void;
  confirmOrderMessage: (id: string) => void;
  cancelOrderMessage: (id: string) => void;
  submitClarificationAnswers: (
    messageId: string,
    summaryItems: string[],
    composedPrompt: string
  ) => Promise<void>;
  sendPrompt: (rawText: string, meta?: Partial<PromptBarSendMeta>) => Promise<void>;
  stopPrompt: () => void;
  executeUIAction: (
    action: AgentUIActionAPI,
    opts?: {
      fromUserClick?: boolean;
      alreadyExecuted?: boolean;
      messageId?: string;
    }
  ) => void;
  normalizeModeForProvider: (
    p: AgentProvider,
    raw?: string
  ) => AgentThinkingMode;
}

const AIAssistantContext = createContext<AIAssistantContextValue | null>(null);

export function normalizeModeForProvider(
  p: AgentProvider,
  raw?: string
): AgentThinkingMode {
  if (p === "nvidia") {
    if (raw === "fast" || raw === "balanced" || raw === "deep") return raw;
    return "balanced";
  }
  return raw === "deep" ? "deep" : "fast";
}

const GUEST_AI_USED_KEY = "agrilink_guest_ai_used_v1";
const GUEST_AI_SESSION_KEY = "agrilink_guest_ai_session_v1";

export function AIAssistantProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const { products, cart, addBatchToCart, setSearchQuery } = useMarketplace();
  const { showSnack } = useTheme();
  const router = useRouter();
  const pathname = usePathname();

  const [open, setOpen] = useState(false);
  const [autoNavigate, setAutoNavigate] = useState(true);
  const [models, setModels] = useState<AgentModelInfoAPI[]>(DEFAULT_AI_MODELS);
  const [provider, setProvider] = useState<AgentProvider>("gemini");
  const [thinkingMode, setThinkingMode] = useState<AgentThinkingMode>("fast");
  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState<PromptBarAttachment[]>([]);
  const [messages, setMessages] = useState<AIChatEntry[]>([]);
  const [picksHidden, setPicksHidden] = useState(false);
  const [hoveredStockId, setHoveredStockId] = useState<string | null>(null);
  const [recentAICartKeys, setRecentAICartKeys] = useState<string[]>([]);
  const [aiCartBatchSeq, setAICartBatchSeq] = useState(0);
  const [busy, setBusy] = useState(false);
  const [guestUsed, setGuestUsed] = useState(false);
  const [searchPulse, setSearchPulse] = useState(false);

  const isGuest = !user?.user_id;
  const hasCompletedGuestTurn = messages.some(
    (m) =>
      m.role === "assistant" &&
      !m.working &&
      !m.error &&
      m.text.trim().length > 0
  );
  const guestLimitReached = isGuest && (guestUsed || hasCompletedGuestTurn);

  const abortRef = useRef<AbortController | null>(null);
  const stepTimerRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const aiCartTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const hydratedUserIdRef = useRef<string | null>(null);
  const lastSavedSigRef = useRef<string>("");
  const initializedDesktopRef = useRef(false);
  const autoNavigateRef = useRef(autoNavigate);
  const messagesRef = useRef(messages);

  const serializeMessagesForDB = useCallback((list: AIChatEntry[]) => {
    return list
      .filter((m) => !m.working)
      .slice(-60)
      .map((m) => ({
        id: m.id,
        role: m.role,
        text: m.text,
        provider: m.provider,
        effort: m.effort,
        elapsedSec: m.elapsedSec,
        steps: m.steps,
        response: m.response,
        error: m.error,
        actionExecuted: m.actionExecuted,
        confirmationStatus: m.confirmationStatus,
        clarificationStatus: m.clarificationStatus,
        clarificationSummary: m.clarificationSummary,
        attachments: m.attachments?.map((a) => ({
          id: a.id,
          name: a.name,
          sizeLabel: a.sizeLabel,
        })),
      }));
  }, []);

  // Load the user's single persisted AI chat session from PostgreSQL on login / page refresh.
  useEffect(() => {
    const uid = user?.user_id || null;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    if (!uid) {
      hydratedUserIdRef.current = null;
      lastSavedSigRef.current = "";
      Promise.resolve().then(() => {
        let used = false;
        let restoredGuestMsgs: AIChatEntry[] = [];
        if (typeof window !== "undefined") {
          used = window.localStorage.getItem(GUEST_AI_USED_KEY) === "1";
          try {
            const rawGuest = window.sessionStorage.getItem(GUEST_AI_SESSION_KEY);
            if (rawGuest) {
              const parsed = JSON.parse(rawGuest);
              if (Array.isArray(parsed)) {
                restoredGuestMsgs = parsed
                  .filter(
                    (item): item is AIChatEntry =>
                      Boolean(item) && typeof item === "object"
                  )
                  .map((item) => ({
                    ...item,
                    working: false,
                    animateText: false,
                  }));
              }
            }
          } catch {
            // Ignore malformed sessionStorage guest cache
          }
        }
        setGuestUsed(
          used ||
            restoredGuestMsgs.some(
              (m) =>
                m.role === "assistant" &&
                !m.error &&
                m.text.trim().length > 0
            )
        );
        setMessages(restoredGuestMsgs);
        setHoveredStockId(null);
        setPicksHidden(false);
      });
      return;
    }

    let cancelled = false;
    hydratedUserIdRef.current = null;

    agentApi
      .getSession()
      .then((res) => {
        if (cancelled) return;
        const data = res.data;
        const restoredProvider: AgentProvider =
          data?.provider === "nvidia" ? "nvidia" : "gemini";
        const restoredMode = normalizeModeForProvider(
          restoredProvider,
          data?.thinking_mode
        );
        const rawMsgs = Array.isArray(data?.messages) ? data.messages : [];
        const restoredMessages: AIChatEntry[] = rawMsgs
          .filter(
            (item): item is Record<string, unknown> =>
              Boolean(item) && typeof item === "object"
          )
          .map((item, idx) => {
            const role = item.role === "user" ? "user" : "assistant";
            const prov: AgentProvider =
              item.provider === "nvidia" ? "nvidia" : "gemini";
            return {
              id:
                typeof item.id === "string" && item.id
                  ? item.id
                  : `restored-${idx}`,
              role,
              text: typeof item.text === "string" ? item.text : "",
              provider: prov,
              effort: typeof item.effort === "string" ? item.effort : undefined,
              working: false,
              animateText: false,
              elapsedSec:
                typeof item.elapsedSec === "number" ? item.elapsedSec : undefined,
              steps: Array.isArray(item.steps)
                ? item.steps.filter((s): s is string => typeof s === "string")
                : undefined,
              response:
                item.response && typeof item.response === "object"
                  ? (item.response as AgentResponseAPI)
                  : undefined,
              error: typeof item.error === "string" ? item.error : undefined,
              actionExecuted: Boolean(item.actionExecuted),
              confirmationStatus:
                item.confirmationStatus === "pending" ||
                item.confirmationStatus === "confirmed" ||
                item.confirmationStatus === "cancelled"
                  ? item.confirmationStatus
                  : undefined,
              clarificationStatus:
                item.clarificationStatus === "pending" ||
                item.clarificationStatus === "answered" ||
                item.clarificationStatus === "dismissed"
                  ? item.clarificationStatus
                  : undefined,
              clarificationSummary: Array.isArray(item.clarificationSummary)
                ? item.clarificationSummary.filter(
                    (s): s is string => typeof s === "string"
                  )
                : undefined,
              attachments: Array.isArray(item.attachments)
                ? (item.attachments as PromptBarAttachment[])
                : undefined,
            };
          });

        const initSig = JSON.stringify({
          provider: restoredProvider,
          thinking_mode: restoredMode,
          messages: serializeMessagesForDB(restoredMessages),
        });
        lastSavedSigRef.current = initSig;
        hydratedUserIdRef.current = uid;

        setProvider(restoredProvider);
        setThinkingMode(restoredMode);
        setMessages(restoredMessages);
        setHoveredStockId(null);
        setPicksHidden(false);
      })
      .catch(() => {
        if (!cancelled) {
          hydratedUserIdRef.current = uid;
        }
      });

    return () => {
      cancelled = true;
    };
  }, [user?.user_id, serializeMessagesForDB]);

  // Auto-save settled chat turns into the user's single PostgreSQL session (debounced).
  useEffect(() => {
    const uid = user?.user_id;
    if (!uid || hydratedUserIdRef.current !== uid) return;
    if (busy || messages.some((m) => m.working)) return;

    const cleanMessages = serializeMessagesForDB(messages);
    const payload = {
      provider,
      thinking_mode: thinkingMode,
      messages: cleanMessages,
    };
    const sig = JSON.stringify(payload);
    if (sig === lastSavedSigRef.current) return;

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      if (hydratedUserIdRef.current !== uid) return;
      agentApi
        .saveSession(payload)
        .then(() => {
          lastSavedSigRef.current = sig;
        })
        .catch(() => {
          // Non-fatal: will retry on next message update
        });
    }, 280);

    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [messages, provider, thinkingMode, busy, user?.user_id, serializeMessagesForDB]);

  const markAICartAdded = useCallback(
    (items: { stockId?: string; slug?: string }[]) => {
      const keys: string[] = [];
      for (const it of items) {
        if (it.stockId) keys.push(it.stockId);
        if (it.slug) keys.push(it.slug);
      }
      if (keys.length === 0) return;
      setRecentAICartKeys(Array.from(new Set(keys)));
      setAICartBatchSeq((n) => n + 1);
      if (aiCartTimerRef.current !== null) {
        window.clearTimeout(aiCartTimerRef.current);
      }
      aiCartTimerRef.current = window.setTimeout(() => {
        setRecentAICartKeys([]);
        aiCartTimerRef.current = null;
      }, 4200);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (aiCartTimerRef.current !== null) {
        window.clearTimeout(aiCartTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    autoNavigateRef.current = autoNavigate;
  }, [autoNavigate]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const latestRecommendations = useMemo<AgentRecommendationAPI[]>(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const recs = messages[i].response?.recommendations;
      if (recs && recs.length > 0) return recs;
    }
    return [];
  }, [messages]);

  const recommendedPicks = useMemo<AgentRecommendationAPI[]>(
    () => (picksHidden ? [] : latestRecommendations),
    [picksHidden, latestRecommendations]
  );

  // Open side panel automatically on initial desktop visit to Beranda
  useEffect(() => {
    if (initializedDesktopRef.current) return;
    if (typeof window === "undefined") return;
    if (pathname === "/" && window.innerWidth >= 1024) {
      initializedDesktopRef.current = true;
      Promise.resolve().then(() => setOpen(true));
    }
  }, [pathname]);

  useEffect(() => {
    let active = true;
    agentApi
      .listModels()
      .then((res) => {
        if (!active || !Array.isArray(res.data) || res.data.length === 0) return;
        setModels(res.data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (stepTimerRef.current !== null) {
        window.clearInterval(stepTimerRef.current);
      }
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, []);

  const triggerSearchBarHighlight = useCallback(() => {
    setSearchPulse(true);
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
    }
    pulseTimerRef.current = window.setTimeout(() => {
      setSearchPulse(false);
      pulseTimerRef.current = null;
    }, 1500);
  }, []);

  const executeUIAction = useCallback(
    (
      action: AgentUIActionAPI,
      opts?: {
        fromUserClick?: boolean;
        alreadyExecuted?: boolean;
        messageId?: string;
      }
    ) => {
      if (!action || !action.type || action.type === "NONE") return;

      const isMobile =
        typeof window !== "undefined" && window.innerWidth < 1024;
      const closeDrawerOnMobile = () => {
        if (isMobile) setOpen(false);
      };

      switch (action.type) {
        case "OPEN_PRODUCT": {
          const matchedProduct =
            (action.stock_id
              ? products.find((p) => p.stockId === action.stock_id)
              : undefined) ||
            (action.commodity_slug
              ? products.find((p) => p.slug === action.commodity_slug)
              : undefined);

          const slug =
            matchedProduct?.slug ||
            action.commodity_slug ||
            "cabai_merah_keriting";
          const stockId = matchedProduct?.stockId || action.stock_id;
          const qs = new URLSearchParams({ commodity: slug, view: "detail" });
          if (stockId) qs.set("stockId", stockId);

          router.push(`/buyer?${qs.toString()}`);
          closeDrawerOnMobile();
          showSnack(
            action.label ||
              `Membuka detail ${matchedProduct?.name || "produk"}`
          );
          break;
        }

        case "OPEN_SEARCH": {
          const q = (action.query || "").trim();
          setSearchQuery(q);
          setPicksHidden(false);
          triggerSearchBarHighlight();

          const qs = new URLSearchParams();
          if (q) qs.set("q", q);
          if (action.category) qs.set("cat", action.category);
          if (action.grade) qs.set("grade", action.grade);
          if (action.harvest) qs.set("harvest", action.harvest);
          if (action.price_range) qs.set("price", action.price_range);
          if (action.sort) qs.set("sort", action.sort);
          qs.set("dist", "9999");

          const suffix = qs.toString();
          router.push(suffix ? `/buyer?${suffix}` : "/buyer");
          closeDrawerOnMobile();
          if (!opts?.fromUserClick) {
            showSnack(
              action.label ||
                (q ? `Membuka pencarian "${q}"` : "Membuka katalog pencarian")
            );
          }
          break;
        }

        case "OPEN_FARMER": {
          if (!action.farmer_id) return;
          router.push(
            `/buyer?view=farmerProfile&farmerId=${encodeURIComponent(
              action.farmer_id
            )}&from=shop`
          );
          closeDrawerOnMobile();
          showSnack(action.label || "Membuka profil toko petani");
          break;
        }

        case "OPEN_PRICES": {
          router.push("/prices");
          closeDrawerOnMobile();
          showSnack(action.label || "Membuka halaman acuan harga pasar");
          break;
        }

        case "OPEN_CATEGORIES": {
          router.push("/categories");
          closeDrawerOnMobile();
          showSnack(action.label || "Membuka semua kategori komoditas");
          break;
        }

        case "OPEN_CART": {
          router.push("/buyer/cart");
          closeDrawerOnMobile();
          showSnack(action.label || "Membuka keranjang belanja");
          break;
        }

        case "OPEN_HOME": {
          router.push("/");
          closeDrawerOnMobile();
          showSnack(action.label || "Kembali ke Beranda");
          break;
        }

        case "ADD_TO_CART": {
          if (opts?.fromUserClick && opts?.alreadyExecuted) {
            router.push("/buyer/cart");
            closeDrawerOnMobile();
            showSnack("Membuka keranjang belanja");
            break;
          }

          const rawItems =
            Array.isArray(action.items) && action.items.length > 0
              ? action.items
              : action.stock_id || action.commodity_slug
              ? [
                  {
                    stock_id: action.stock_id,
                    commodity_slug: action.commodity_slug,
                    farmer_id: action.farmer_id,
                    quantity_kg: action.quantity_kg || 50,
                  },
                ]
              : [];

          const entries: {
            slug: string;
            kg: number;
            bid: number;
            stockId?: string;
            name: string;
          }[] = [];

          for (const item of rawItems) {
            const matched =
              (item.stock_id
                ? products.find((p) => p.stockId === item.stock_id)
                : undefined) ||
              (item.commodity_slug
                ? products.find((p) => p.slug === item.commodity_slug)
                : undefined);

            const slug = matched?.slug || item.commodity_slug;
            if (!slug) continue;

            const minOrder = matched?.minOrder || 1;
            let qty = Math.max(
              minOrder,
              Math.round(item.quantity_kg || action.quantity_kg || minOrder)
            );
            if (
              matched?.stockKg &&
              matched.stockKg > 0 &&
              qty > matched.stockKg
            ) {
              qty = Math.max(minOrder, Math.floor(matched.stockKg));
            }
            const bid =
              matched?.price ||
              (typeof item.price_per_kg === "number" && item.price_per_kg > 0
                ? item.price_per_kg
                : 15000);
            const stockId = matched?.stockId || item.stock_id;

            entries.push({
              slug,
              kg: qty,
              bid,
              stockId,
              name: matched?.name || item.commodity || slug,
            });
          }

          if (entries.length > 0) {
            const replaceSelection =
              Boolean(action.replace_selection) || entries.length >= 2;
            const totalKg = entries.reduce((sum, e) => sum + e.kg, 0);
            markAICartAdded(entries);
            if (opts?.messageId) {
              const targetMsgId = opts.messageId;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === targetMsgId ? { ...m, actionExecuted: true } : m
                )
              );
            }
            router.push("/buyer/cart");
            closeDrawerOnMobile();
            void addBatchToCart(
              entries.map(({ slug, kg, bid, stockId, name }) => ({
                slug,
                kg,
                bid,
                stockId,
                name,
              })),
              {
                uncheckOthers: replaceSelection,
                replaceExistingQty: replaceSelection,
              }
            ).then((syncRes) => {
              if (syncRes.failedItems.length > 0) {
                const firstFail = syncRes.failedItems[0];
                showSnack(
                  `${syncRes.addedCount} item masuk keranjang, ${syncRes.failedItems.length} gagal (${firstFail.name}: ${firstFail.reason})`
                );
              } else if (entries.length === 1) {
                showSnack(
                  `${entries[0].name} (${entries[0].kg} kg) ditambahkan ke keranjang`
                );
              } else {
                showSnack(
                  `${entries.length} komoditas (${totalKg} kg) disusun di keranjang`
                );
              }
            });
          } else {
            router.push("/buyer/cart");
            closeDrawerOnMobile();
          }
          break;
        }

        case "CONFIRM_ORDER": {
          // Never auto-mutate cart or place orders without explicit buyer confirmation.
          break;
        }

        default:
          break;
      }
    },
    [
      products,
      router,
      setSearchQuery,
      triggerSearchBarHighlight,
      addBatchToCart,
      markAICartAdded,
      showSnack,
    ]
  );

  const sendPrompt = useCallback(
    async (rawText: string, meta?: Partial<PromptBarSendMeta>) => {
      const query = rawText.trim();
      const sentAttachments = meta?.attachments ?? attachments;
      if ((!query && sentAttachments.length === 0) || busy) return;

      const isGuestSession = !user?.user_id;
      const alreadyUsedAsGuest =
        isGuestSession &&
        (guestUsed ||
          (typeof window !== "undefined" &&
            window.localStorage.getItem(GUEST_AI_USED_KEY) === "1") ||
          messagesRef.current.some(
            (m) =>
              m.role === "assistant" &&
              !m.working &&
              !m.error &&
              m.text.trim().length > 0
          ));
      if (alreadyUsedAsGuest) {
        setGuestUsed(true);
        showSnack(
          "Mode tanpa login hanya bisa 1x kirim pesan AI. Masuk dulu untuk lanjut ngobrol!"
        );
        return;
      }

      const chosenProvider =
        ((meta?.model?.key as AgentProvider | undefined) || provider) ===
        "nvidia"
          ? "nvidia"
          : "gemini";
      const chosenThinkingMode = normalizeModeForProvider(
        chosenProvider,
        meta?.effort || thinkingMode
      );
      setProvider(chosenProvider);
      setThinkingMode(chosenThinkingMode);

      const displayPrompt =
        query ||
        `Tolong carikan rekomendasi untuk lampiran (${sentAttachments[0]?.name})`;

      // Handle natural text confirmation / cancellation for a pending order confirmation card (Scenario 9)
      const pendingConfirmMsg = [...messagesRef.current]
        .reverse()
        .find(
          (m) =>
            m.role === "assistant" &&
            m.confirmationStatus === "pending" &&
            Boolean(m.response?.confirmation?.items?.length)
        );
      if (pendingConfirmMsg && sentAttachments.length === 0) {
        const lowReply = displayPrompt.toLowerCase().trim();
        const isConfirmYes =
          /^(ya|iya|iyaa|oke|ok|okay|sip|siap|lanjut|lanjutkan|gas|setuju|konfirmasi|proses|jadi|masuk(in|kan)?(\s+keranjang)?)[!.,\s]*$/i.test(
            lowReply
          ) || /^(ya,?\s*(lanjut|oke|proses|masukin|masukkan))/.test(lowReply);
        const isConfirmNo =
          /^(batal|batalkan|cancel|tidak|nggak|enggak|gak\s*jadi|ga\s*jadi|jangan)[!.,\s]*$/i.test(
            lowReply
          );
        if (isConfirmYes) {
          const nowTs = Date.now();
          const conf = pendingConfirmMsg.response!.confirmation!;
          const replaceMulti = conf.items.length >= 2;
          markAICartAdded(
            conf.items.map((it) => ({
              stockId: it.stock_id,
              slug: it.commodity_slug,
            }))
          );
          void addBatchToCart(
            conf.items.map((it) => ({
              slug: it.commodity_slug,
              kg: it.quantity_kg,
              bid: it.price_per_kg,
              stockId: it.stock_id,
              name: it.commodity,
            })),
            { uncheckOthers: replaceMulti, replaceExistingQty: true }
          ).then((syncRes) => {
            if (syncRes.failedItems.length > 0) {
              showSnack(
                `${syncRes.addedCount} item masuk, ${syncRes.failedItems.length} gagal (${syncRes.failedItems[0].name}: ${syncRes.failedItems[0].reason})`
              );
            }
          });
          setMessages((prev) => [
            ...prev.map((m) =>
              m.id === pendingConfirmMsg.id
                ? {
                    ...m,
                    confirmationStatus: "confirmed" as const,
                    actionExecuted: true,
                  }
                : m
            ),
            {
              id: `u-${nowTs}`,
              role: "user",
              text: displayPrompt,
              provider: chosenProvider,
            },
            {
              id: `a-${nowTs + 1}`,
              role: "assistant",
              text: `Siap, pesanan sudah dikonfirmasi! **${conf.items.length} item (${conf.total_kg} kg)** senilai **Rp${conf.subtotal_rp.toLocaleString("id-ID")}** *(belum termasuk ongkir)* sudah masuk ke **Keranjang Belanja** kamu di sebelah kiri. Cek kembali lalu lanjutkan checkout ya!`,
              provider: chosenProvider,
              working: false,
              elapsedSec: 0.2,
              animateText: true,
              steps: [
                "Menerima konfirmasi pesanan dari pembeli",
                "Memasukkan item terkonfirmasi ke Keranjang Belanja",
                "Membuka halaman Keranjang untuk tahap checkout",
              ],
            },
          ]);
          router.push("/buyer/cart");
          if (typeof window !== "undefined" && window.innerWidth < 1024) {
            setOpen(false);
          }
          showSnack("Pesanan dikonfirmasi & dimasukkan ke keranjang");
          return;
        }
        if (isConfirmNo) {
          const nowTs = Date.now();
          setMessages((prev) => [
            ...prev.map((m) =>
              m.id === pendingConfirmMsg.id
                ? { ...m, confirmationStatus: "cancelled" as const }
                : m
            ),
            {
              id: `u-${nowTs}`,
              role: "user",
              text: displayPrompt,
              provider: chosenProvider,
            },
            {
              id: `a-${nowTs + 1}`,
              role: "assistant",
              text: "Oke, pesanan dibatalkan ya! Tidak ada item yang dimasukkan ke keranjang atau diproses. Kalau mau ubah jumlah atau cari petani lain, tinggal bilang aja.",
              provider: chosenProvider,
              working: false,
              elapsedSec: 0.1,
              animateText: true,
            },
          ]);
          showSnack("Pesanan dibatalkan");
          return;
        }
      }

      // Instant Follow-Up Hands: resolve direct selection on current candidates ("bukain yang #3", "punya Mang Endang", "yang stoknya paling banyak")
      if (sentAttachments.length === 0 && latestRecommendations.length > 0) {
        const followUp = resolveFollowUpOnCandidates(
          displayPrompt,
          latestRecommendations
        );
        if (followUp) {
          const now = Date.now();
          const steps = [
            `Memilih Pilihan #${followUp.rank}: ${followUp.candidate.farmer_name}`,
            `Menggerakkan layar: ${followUp.action.label || "Membuka halaman produk"}`,
          ];
          const followUpResponse: AgentResponseAPI = {
            provider: chosenProvider,
            agent_steps: steps,
            summary: followUp.summary,
            recommendations: [followUp.candidate],
            ui_action: followUp.action,
            tools_used: ["control_marketplace_ui"],
            is_fallback: false,
          };
          setMessages((prev) => [
            ...prev,
            {
              id: `u-${now}`,
              role: "user",
              text: displayPrompt,
              provider: chosenProvider,
              effort: meta?.effort,
            },
            {
              id: `a-${now + 1}`,
              role: "assistant",
              text: followUp.summary,
              provider: chosenProvider,
              working: false,
              elapsedSec: 0.3,
              animateText: true,
              steps,
              response: followUpResponse,
              actionExecuted: true,
            },
          ]);
          executeUIAction(followUp.action);
          return;
        }
      }

      const sourceHints: string[] = [];
      if (meta?.sources?.includes("market_price")) {
        sourceHints.push("bandingkan selisih dengan harga Bapanas");
      }
      if (meta?.sources?.includes("farmers_db")) {
        sourceHints.push("utamakan petani terdekat siap kirim");
      }

      let effectivePrompt = displayPrompt;
      if (sourceHints.length > 0) {
        effectivePrompt = `${effectivePrompt} (${sourceHints.join(", ")})`;
      }

      // Send up to last 14 finished turns (up to 2200 chars/turn) plus compact structured context
      // (recommendations & executed UI actions) so multi-turn follow-ups stay naturally connected.
      const MAX_HISTORY_TURNS = 14;
      const MAX_HISTORY_CHARS = 2200;
      const historyPayload: AgentChatTurnAPI[] = messagesRef.current
        .filter((m) => !m.working && !m.error && m.text.trim().length > 0)
        .slice(-MAX_HISTORY_TURNS)
        .map((m) => {
          const base = m.text.trim();
          if (m.role !== "assistant" || !m.response) {
            return {
              role: m.role,
              text: base.slice(0, MAX_HISTORY_CHARS),
            };
          }

          const ctxParts: string[] = [];
          const recs = m.response.recommendations ?? [];
          if (recs.length > 0) {
            const recSummary = recs
              .slice(0, 6)
              .map(
                (r, idx) =>
                  `#${idx + 1} ${r.commodity || r.commodity_slug || "komoditas"} · ${r.farmer_name} (stock_id=${r.stock_id || "-"}, slug=${r.commodity_slug || "-"}, Rp${r.price_per_kg}/kg, stok ${r.available_stock_kg}kg${r.min_order_kg ? `, min ${r.min_order_kg}kg` : ""})`
              )
              .join("; ");
            ctxParts.push(`Rekomendasi: ${recSummary}`);
          }

          const act = m.response.ui_action;
          if (act?.type && act.type !== "NONE") {
            const actItems = act.items ?? [];
            const itemsNote =
              actItems.length > 0
                ? ` [${actItems
                    .slice(0, 8)
                    .map(
                      (it) =>
                        `${it.commodity || it.commodity_slug || it.stock_id || "item"} ${it.quantity_kg}kg`
                    )
                    .join(", ")}]`
                : "";
            ctxParts.push(
              `Aksi: ${act.type}${act.label ? ` (${act.label})` : ""}${itemsNote}`
            );
          }

          if (ctxParts.length === 0) {
            return {
              role: m.role,
              text: base.slice(0, MAX_HISTORY_CHARS),
            };
          }

          const suffix = `\n[Konteks giliran sebelumnya: ${ctxParts.join(" | ")}]`;
          const maxBaseLen = Math.max(400, MAX_HISTORY_CHARS - suffix.length);
          const clippedBase =
            base.length > maxBaseLen
              ? `${base.slice(0, maxBaseLen - 1)}…`
              : base;
          return {
            role: m.role,
            text: `${clippedBase}${suffix}`.slice(0, MAX_HISTORY_CHARS),
          };
        });

      const now = Date.now();
      const userMsg: AIChatEntry = {
        id: `u-${now}`,
        role: "user",
        text: displayPrompt,
        provider: chosenProvider,
        effort: meta?.effort,
        attachments:
          sentAttachments.length > 0 ? [...sentAttachments] : undefined,
      };
      const assistantId = `a-${now + 1}`;
      const dynamicFallbackSteps = buildDynamicPendingSteps(
        displayPrompt,
        chosenProvider,
        chosenThinkingMode
      );
      const pendingAssistantMsg: AIChatEntry = {
        id: assistantId,
        role: "assistant",
        text: "",
        provider: chosenProvider,
        working: true,
        steps: [dynamicFallbackSteps[0]],
      };

      setPicksHidden(false);
      // Dismiss any previous unanswered clarification cards if user typed manually into PromptBar.
      setMessages((prev) => [
        ...prev.map((m) =>
          m.clarificationStatus === "pending"
            ? { ...m, clarificationStatus: "dismissed" as const }
            : m
        ),
        userMsg,
        pendingAssistantMsg,
      ]);
      setAttachments([]);
      setBusy(true);

      const controller = new AbortController();
      abortRef.current = controller;
      const startedAt = performance.now();

      const liveSteps: string[] = [];
      let receivedLiveStep = false;
      let fallbackIdx = 1;
      if (stepTimerRef.current !== null) {
        window.clearInterval(stepTimerRef.current);
      }
      // Gentle fallback progression ONLY if server hasn't pushed a real SSE step yet
      stepTimerRef.current = window.setInterval(() => {
        if (receivedLiveStep || fallbackIdx >= dynamicFallbackSteps.length) {
          return;
        }
        const sliceEnd = fallbackIdx + 1;
        fallbackIdx += 1;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId && m.working
              ? { ...m, steps: dynamicFallbackSteps.slice(0, sliceEnd) }
              : m
          )
        );
      }, 1450);

      // Build compact current_cart snapshot so Backend AI knows what is already in the buyer's cart.
      const currentCartPayload = cart.slice(0, 20).map((ci) => {
        const prod =
          (ci.stockId ? products.find((p) => p.stockId === ci.stockId) : undefined) ||
          products.find((p) => p.slug === ci.slug);
        return {
          stock_id: ci.stockId,
          commodity_slug: ci.slug,
          commodity: prod?.name || ci.slug,
          farmer_name: prod?.farmerName,
          quantity_kg: ci.kg,
          price_per_kg: ci.bid || prod?.price,
          checked: ci.checked,
        };
      });

      try {
        const res = await agentApi.buyerSourcingStream(
          {
            provider: chosenProvider,
            thinking_mode: chosenThinkingMode,
            prompt: effectivePrompt,
            buyer_city: user?.regency || "Kota Bandung",
            buyer_lat: user?.lat || -6.9175,
            buyer_lng: user?.lng || 107.6191,
            history: historyPayload,
            current_cart: currentCartPayload,
          },
          {
            signal: controller.signal,
            onStep: (step) => {
              const cleaned = step.trim();
              if (!cleaned) return;
              if (!receivedLiveStep) {
                receivedLiveStep = true;
                if (stepTimerRef.current !== null) {
                  window.clearInterval(stepTimerRef.current);
                  stepTimerRef.current = null;
                }
              }
              if (liveSteps[liveSteps.length - 1] === cleaned) return;
              liveSteps.push(cleaned);
              const snapshot = [...liveSteps];
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId && m.working
                    ? { ...m, steps: snapshot }
                    : m
                )
              );
            },
          }
        );

        if (stepTimerRef.current !== null) {
          window.clearInterval(stepTimerRef.current);
          stepTimerRef.current = null;
        }

        const finalSteps =
          liveSteps.length > 0
            ? liveSteps
            : res.data.agent_steps && res.data.agent_steps.length > 0
            ? res.data.agent_steps
            : dynamicFallbackSteps;

        const finalElapsedSec = Math.max(
          0.1,
          Number(((performance.now() - startedAt) / 1000).toFixed(1))
        );

        const hasConfirmation = Boolean(
          res.data.confirmation?.items && res.data.confirmation.items.length > 0
        );
        const hasClarifications = Boolean(
          res.data.clarifications && res.data.clarifications.length > 0
        );
        const shouldRunAction =
          !hasConfirmation &&
          !hasClarifications &&
          autoNavigateRef.current &&
          Boolean(
            res.data.ui_action?.type &&
              res.data.ui_action.type !== "NONE" &&
              res.data.ui_action.type !== "CONFIRM_ORDER"
          );

        setMessages((prev) => {
          const updated: AIChatEntry[] = prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  working: false,
                  elapsedSec: finalElapsedSec,
                  animateText: true,
                  steps: finalSteps,
                  text:
                    res.data.reply ||
                    res.data.summary ||
                    "Ini rekomendasi petani paling cocok dari database AgriLink Jabar.",
                  provider:
                    (res.data.provider as AgentProvider) || chosenProvider,
                  response: res.data,
                  actionExecuted: shouldRunAction,
                  confirmationStatus: hasConfirmation
                    ? ("pending" as const)
                    : undefined,
                  clarificationStatus: hasClarifications
                    ? ("pending" as const)
                    : undefined,
                }
              : m
          );
          if (isGuestSession && typeof window !== "undefined") {
            window.localStorage.setItem(GUEST_AI_USED_KEY, "1");
            try {
              window.sessionStorage.setItem(
                GUEST_AI_SESSION_KEY,
                JSON.stringify(serializeMessagesForDB(updated))
              );
            } catch {
              // Ignore storage quota errors
            }
          }
          return updated;
        });

        if (isGuestSession) {
          setGuestUsed(true);
        }

        if (shouldRunAction && res.data.ui_action) {
          executeUIAction(res.data.ui_action);
        }
      } catch (err) {
        if (stepTimerRef.current !== null) {
          window.clearInterval(stepTimerRef.current);
          stepTimerRef.current = null;
        }
        const errMsg =
          err instanceof Error
            ? err.message
            : "Gagal menghubungi Asisten AI. Pastikan backend berjalan.";
        if (err instanceof Error && err.name === "AbortError") {
          setMessages((prev) =>
            prev.filter(
              (m) =>
                m.id !== assistantId &&
                (!isGuestSession || m.id !== userMsg.id)
            )
          );
          showSnack("Permintaan AI dihentikan");
        } else if (errMsg.includes("GUEST_AI_LIMIT_REACHED")) {
          if (typeof window !== "undefined") {
            window.localStorage.setItem(GUEST_AI_USED_KEY, "1");
          }
          setGuestUsed(true);
          setMessages((prev) =>
            prev.filter((m) => m.id !== assistantId && m.id !== userMsg.id)
          );
          showSnack(
            "Batas 1x pesan AI mode tanpa login sudah terpakai. Silakan masuk untuk melanjutkan."
          );
        } else {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    working: false,
                    elapsedSec: Math.max(
                      0.1,
                      Number(((performance.now() - startedAt) / 1000).toFixed(1))
                    ),
                    error: errMsg,
                  }
                : m
            )
          );
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setBusy(false);
      }
    },
    [
      attachments,
      busy,
      guestUsed,
      provider,
      thinkingMode,
      latestRecommendations,
      user,
      cart,
      products,
      addBatchToCart,
      markAICartAdded,
      serializeMessagesForDB,
      router,
      executeUIAction,
      showSnack,
    ]
  );

  const confirmOrderMessage = useCallback(
    (id: string) => {
      const target = messagesRef.current.find((m) => m.id === id);
      const conf = target?.response?.confirmation;
      if (!target || !conf || !conf.items?.length) return;
      if (target.confirmationStatus === "confirmed") {
        router.push("/buyer/cart");
        return;
      }

      const replaceMulti = conf.items.length >= 2;
      markAICartAdded(
        conf.items.map((it) => ({
          stockId: it.stock_id,
          slug: it.commodity_slug,
        }))
      );
      void addBatchToCart(
        conf.items.map((it) => ({
          slug: it.commodity_slug,
          kg: it.quantity_kg,
          bid: it.price_per_kg,
          stockId: it.stock_id,
          name: it.commodity,
        })),
        { uncheckOthers: replaceMulti, replaceExistingQty: true }
      ).then((syncRes) => {
        if (syncRes.failedItems.length > 0) {
          showSnack(
            `${syncRes.addedCount} item masuk, ${syncRes.failedItems.length} gagal (${syncRes.failedItems[0].name}: ${syncRes.failedItems[0].reason})`
          );
        } else {
          showSnack(
            `${conf.items.length} item (${conf.total_kg} kg) dikonfirmasi & masuk keranjang`
          );
        }
      });

      setMessages((prev) =>
        prev.map((m) =>
          m.id === id
            ? { ...m, confirmationStatus: "confirmed", actionExecuted: true }
            : m
        )
      );
      router.push("/buyer/cart");
      if (typeof window !== "undefined" && window.innerWidth < 1024) {
        setOpen(false);
      }
    },
    [addBatchToCart, markAICartAdded, router, showSnack]
  );

  const cancelOrderMessage = useCallback(
    (id: string) => {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === id ? { ...m, confirmationStatus: "cancelled" } : m
        )
      );
      showSnack("Pesanan dibatalkan — tidak ada perubahan di keranjang");
    },
    [showSnack]
  );

  const submitClarificationAnswers = useCallback(
    async (
      messageId: string,
      summaryItems: string[],
      composedPrompt: string
    ) => {
      const cleaned = composedPrompt.trim();
      if (!cleaned || busy) return;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                clarificationStatus: "answered",
                clarificationSummary: summaryItems,
              }
            : m
        )
      );
      await sendPrompt(cleaned);
    },
    [busy, sendPrompt]
  );

  const stopPrompt = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const clearMessages = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (stepTimerRef.current !== null) {
      window.clearInterval(stepTimerRef.current);
      stepTimerRef.current = null;
    }
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    if (aiCartTimerRef.current !== null) {
      window.clearTimeout(aiCartTimerRef.current);
      aiCartTimerRef.current = null;
    }

    setBusy(false);
    setMessages([]);
    setDraft("");
    setAttachments([]);
    setHoveredStockId(null);
    setRecentAICartKeys([]);
    setPicksHidden(false);

    lastSavedSigRef.current = JSON.stringify({
      provider,
      thinking_mode: thinkingMode,
      messages: [],
    });

    if (user?.user_id) {
      agentApi.resetSession().catch(() => {});
      showSnack("Sesi chat lama dihapus, percakapan dimulai dari nol");
    } else {
      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem(GUEST_AI_SESSION_KEY);
      }
      showSnack("Tampilan chat dibersihkan");
    }
  }, [provider, thinkingMode, user?.user_id, showSnack]);

  const markMessageRevealed = useCallback((id: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === id && m.animateText ? { ...m, animateText: false } : m))
    );
  }, []);

  const dismissPicksHighlight = useCallback(() => {
    setPicksHidden(true);
    setHoveredStockId(null);
  }, []);

  const toggleOpen = useCallback(() => {
    setOpen((v) => !v);
  }, []);

  return (
    <AIAssistantContext.Provider
      value={{
        open,
        setOpen,
        toggleOpen,
        autoNavigate,
        setAutoNavigate,
        models,
        provider,
        setProvider,
        thinkingMode,
        setThinkingMode,
        draft,
        setDraft,
        attachments,
        setAttachments,
        messages,
        recommendedPicks,
        dismissPicksHighlight,
        hoveredStockId,
        setHoveredStockId,
        recentAICartKeys,
        aiCartBatchSeq,
        busy,
        isGuest,
        guestLimitReached,
        searchPulse,
        clearMessages,
        markMessageRevealed,
        confirmOrderMessage,
        cancelOrderMessage,
        submitClarificationAnswers,
        sendPrompt,
        stopPrompt,
        executeUIAction,
        normalizeModeForProvider,
      }}
    >
      {children}
    </AIAssistantContext.Provider>
  );
}

export function useAIAssistant() {
  const ctx = useContext(AIAssistantContext);
  if (!ctx) {
    throw new Error("useAIAssistant harus dipakai di dalam AIAssistantProvider");
  }
  return ctx;
}
