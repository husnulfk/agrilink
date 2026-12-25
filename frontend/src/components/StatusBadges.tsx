import React from "react";
import type { PriceStatus, StorageMethod } from "@/types/api";

export type ExperienceMode = "hulu" | "hilir";

const PRICE_MAP: Record<PriceStatus, { icon: string; label: string; cls: string }> = {
  GREEN: {
    icon: "✓",
    label: "Sesuai acuan",
    cls: "m3-guard-green",
  },
  YELLOW: {
    icon: "⚠",
    label: "Wajar grosir",
    cls: "m3-guard-yellow",
  },
  RED: {
    icon: "✕",
    label: "Terlalu rendah",
    cls: "m3-guard-red",
  },
};

export function PriceBadge({
  status,
  suffix,
}: {
  status: PriceStatus;
  suffix?: string;
}) {
  const cfg = PRICE_MAP[status] || PRICE_MAP.YELLOW;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-display text-xs font-bold leading-none num ${cfg.cls}`}
    >
      <span aria-hidden="true">{cfg.icon}</span>
      <span>
        {cfg.label}
        {suffix ? ` ${suffix}` : ""}
      </span>
    </span>
  );
}

const STATUS_DICT: Record<
  string,
  { hulu: string; hilir: string; cls: string }
> = {
  ACTIVE_IN_POOL: {
    hulu: "Tersedia untuk Pembeli",
    hilir: "Tersedia",
    cls: "m3-guard-green",
  },
  PARTIALLY_ALLOCATED: {
    hulu: "Sebagian Sudah Dipesan",
    hilir: "Sebagian Teralokasi",
    cls: "m3-guard-yellow",
  },
  FULLY_ALLOCATED: {
    hulu: "Stok Terpesan Penuh",
    hilir: "Stok Penuh",
    cls: "m3-btn-primary-tonal",
  },
  WAITING_CONFIRMATION: {
    hulu: "Menunggu Konfirmasi",
    hilir: "Menunggu Konfirmasi",
    cls: "m3-guard-yellow",
  },
  WAITING_FARMER_CONFIRMATION: {
    hulu: "Menunggu Konfirmasi",
    hilir: "Menunggu Konfirmasi",
    cls: "m3-guard-yellow",
  },
  CONFIRMED: {
    hulu: "Siap Panen",
    hilir: "Siap Panen & Kirim",
    cls: "m3-guard-green",
  },
  CONFIRMED_FOR_HARVEST: {
    hulu: "Siap Panen",
    hilir: "Siap Panen & Kirim",
    cls: "m3-guard-green",
  },
  PARTIAL_CONFIRMED: {
    hulu: "Kuota Disesuaikan",
    hilir: "Penggantian Stok Otomatis",
    cls: "m3-guard-yellow",
  },
  PARTIAL_FULFILLMENT_OFFERED: {
    hulu: "Kuota Disesuaikan",
    hilir: "Tersedia Sebagian",
    cls: "m3-guard-yellow",
  },
  ORDER_REPOOLED: {
    hulu: "Kuota Disesuaikan",
    hilir: "Penggantian Stok Otomatis",
    cls: "m3-guard-yellow",
  },
  REPOOLING_FAILED: {
    hulu: "Perlu Penyesuaian Stok",
    hilir: "Perlu Pesan Ulang",
    cls: "m3-guard-red",
  },
  EXPIRED_NO_RESPONSE: {
    hulu: "Waktu Konfirmasi Habis",
    hilir: "Dialihkan ke Petani Lain",
    cls: "m3-guard-red",
  },
  REJECTED: {
    hulu: "Pesanan Dibatalkan",
    hilir: "Dialihkan ke Petani Lain",
    cls: "m3-guard-red",
  },
  COMPLETED: {
    hulu: "Selesai dan Dana Cair",
    hilir: "Selesai dan Nota Terbit",
    cls: "m3-btn-primary-tonal",
  },
  CANCELLED: {
    hulu: "Dibatalkan Pembeli",
    hilir: "Dibatalkan & Dana Kembali",
    cls: "m3-guard-red",
  },
  PENDING_DP: {
    hulu: "Menunggu Pembayaran DP",
    hilir: "Menunggu Pembayaran DP",
    cls: "m3-guard-yellow",
  },
  ESCROW_LOCKED: {
    hulu: "Dana Aman di Rekber",
    hilir: "Dana Aman di Rekber",
    cls: "m3-guard-green",
  },
  RELEASED: {
    hulu: "Dana Sudah Cair",
    hilir: "Dana Diteruskan ke Petani",
    cls: "m3-btn-primary-tonal",
  },
  PARTIAL_REFUNDED: {
    hulu: "Ada Penyesuaian Dana",
    hilir: "Sebagian Dana Dikembalikan",
    cls: "m3-guard-yellow",
  },
  REFUNDED: {
    hulu: "Dana Dikembalikan ke Pembeli",
    hilir: "Dana Dikembalikan",
    cls: "m3-guard-red",
  },
  AUTO_APPROVED: {
    hulu: "Klaim Disetujui",
    hilir: "Klaim Disetujui",
    cls: "m3-guard-green",
  },
  OPEN: {
    hulu: "Sedang Ditinjau Admin",
    hilir: "Ditinjau Admin (Maks. 12 Jam)",
    cls: "m3-guard-yellow",
  },
};

export function gradeLabel(grade?: string): string {
  if (grade === "GRADE_B") return "Mutu B (Katering)";
  if (grade === "GRADE_CURAH") return "Curah (Olahan/Sambal)";
  return "Mutu A (Restoran)";
}

export function fleetLabel(fleet?: string): string {
  if (fleet === "MOTOR_BAK") return "Motor Bak (<50 kg)";
  if (fleet === "ENGKEL") return "Truk Engkel (>800 kg)";
  return "Mobil Pick-up (50-800 kg)";
}

export function StatusBadge({
  status,
  mode = "hilir",
}: {
  status: string;
  mode?: ExperienceMode;
}) {
  const cfg = STATUS_DICT[status];
  const label = cfg ? cfg[mode] : status.replaceAll("_", " ");
  const cls = cfg ? cfg.cls : "";

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 font-display text-xs font-bold leading-none ${cls}`}
      style={
        !cfg
          ? {
              backgroundColor: "var(--md-sys-color-surface-container-high)",
              color: "var(--md-sys-color-on-surface-variant)",
            }
          : undefined
      }
    >
      {label}
    </span>
  );
}

export function storageLabel(
  method: StorageMethod | string,
  mode: ExperienceMode = "hulu"
): string {
  if (method === "COLD_STORAGE") {
    return mode === "hulu"
      ? "Ruang Pendingin (segar 10-12 hari)"
      : "Ruang Pendingin";
  }
  if (method === "VENTILATED_SHADE") {
    return mode === "hulu"
      ? "Teduh Berventilasi (segar 7 hari)"
      : "Teduh Berventilasi";
  }
  return mode === "hulu"
    ? "Suhu Ruang (segar 4 hari)"
    : "Suhu Ruang";
}

export function categoryLabel(category?: string): string {
  switch ((category || "").toUpperCase()) {
    case "PANGAN":
      return "Beras & Gabah";
    case "PALAWIJA":
      return "Palawija & Kacang";
    case "CABAI":
      return "Cabai & Pedas";
    case "SAYUR_DAUN":
      return "Sayur Daun";
    case "SAYUR":
      return "Sayur Buah & Akar";
    case "UMBI":
      return "Bawang & Umbi";
    case "REMPAH":
      return "Rempah & Bumbu";
    case "BUAH":
      return "Buah Harian";
    case "BUAH_MUSIM":
      return "Buah Unggulan";
    case "KOPI_TEH":
      return "Kopi & Teh";
    case "KELAPA_GULA":
      return "Kelapa & Tebu";
    case "PERKEBUNAN":
      return "Perkebunan Industri";
    default:
      return "Hasil Panen";
  }
}

export function commodityImage(slugOrName: string): string {
  const lower = (slugOrName || "").toLowerCase();
  if (lower.includes("beras")) {
    return "/images/beras-pangan.jpg";
  }
  if (lower.includes("gabah") || lower.includes("padi")) {
    return "/images/gabah-padi.jpg";
  }
  if (lower.includes("jagung")) {
    return "/images/jagung-manis.jpg";
  }
  if (lower.includes("ubi")) {
    return "/images/ubi-cilembu.jpg";
  }
  if (lower.includes("rawit")) {
    return "/images/cabai-rawit-merah.jpg";
  }
  if (lower.includes("cabai") || lower.includes("cabe") || lower.includes("chili")) {
    return "/images/chili-harvest.jpg";
  }
  if (lower.includes("tomat")) {
    return "/images/tomat-merah.jpg";
  }
  if (lower.includes("bawang_daun") || lower.includes("bawang daun") || lower.includes("daun bawang")) {
    return "/images/bawang-daun.jpg";
  }
  if (lower.includes("bawang")) {
    return "/images/bawang-merah.jpg";
  }
  if (lower.includes("kentang")) {
    return "/images/kentang-granola.jpg";
  }
  if (lower.includes("kubis") || lower.includes("kol")) {
    return "/images/kubis-hijau.jpg";
  }
  if (lower.includes("sawi") || lower.includes("petsai")) {
    return "/images/sawi-petsai.jpg";
  }
  if (lower.includes("wortel")) {
    return "/images/wortel-lembang.jpg";
  }
  if (lower.includes("ketimun") || lower.includes("timun")) {
    return "/images/ketimun-segar.jpg";
  }
  if (lower.includes("jahe")) {
    return "/images/jahe-rempah.jpg";
  }
  if (lower.includes("kunyit")) {
    return "/images/kunyit-rempah.jpg";
  }
  if (lower.includes("pisang")) {
    return "/images/pisang-ambon.jpg";
  }
  if (lower.includes("jeruk")) {
    return "/images/jeruk-siam.jpg";
  }
  if (lower.includes("pepaya")) {
    return "/images/pepaya-segar.jpg";
  }
  if (lower.includes("mangga")) {
    return "/images/mangga-gedong.jpg";
  }
  if (lower.includes("alpukat")) {
    return "/images/alpukat-mentega.jpg";
  }
  if (lower.includes("manggis")) {
    return "/images/manggis-jabar.jpg";
  }
  if (lower.includes("kopi")) {
    return "/images/kopi-arabika.jpg";
  }
  if (lower.includes("teh")) {
    return "/images/teh-jabar.jpg";
  }
  if (lower.includes("kelapa")) {
    return "/images/kelapa-jabar.jpg";
  }
  if (lower.includes("tebu")) {
    return "/images/tebu-cirebon.jpg";
  }
  if (lower.includes("tembakau")) {
    return "/images/tembakau-jabar.jpg";
  }
  return "/images/produce-crates.jpg";
}

export function addDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function todayIndo(): string {
  return new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());
}

export function formatDateIndo(raw?: string | null): string {
  if (!raw) return "-";
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw.slice(0, 10);
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parsed);
}
