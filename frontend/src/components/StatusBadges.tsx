import React from "react";
import type { PriceStatus, StorageMethod } from "@/types/api";

export type ExperienceMode = "hulu" | "hilir";

const PRICE_MAP: Record<PriceStatus, { icon: string; label: string; cls: string }> = {
  GREEN: { icon: "✓", label: "Sesuai acuan", cls: "m3-guard-green" },
  YELLOW: { icon: "⚠", label: "Wajar grosir", cls: "m3-guard-yellow" },
  RED: { icon: "✕", label: "Terlalu rendah", cls: "m3-guard-red" },
};

export function PriceBadge({ status, suffix }: { status: PriceStatus; suffix?: string }) {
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

const STATUS_DICT: Record<string, { hulu: string; hilir: string; cls: string }> = {
  ACTIVE_IN_POOL: { hulu: "Tersedia untuk Pembeli", hilir: "Tersedia", cls: "m3-guard-green" },
  PARTIALLY_ALLOCATED: { hulu: "Sebagian Sudah Dipesan", hilir: "Sebagian Teralokasi", cls: "m3-guard-yellow" },
  FULLY_ALLOCATED: { hulu: "Stok Terpesan Penuh", hilir: "Stok Penuh", cls: "m3-btn-primary-tonal" },
  WAITING_CONFIRMATION: { hulu: "Menunggu Konfirmasi", hilir: "Menunggu Konfirmasi", cls: "m3-guard-yellow" },
  WAITING_FARMER_CONFIRMATION: { hulu: "Menunggu Konfirmasi", hilir: "Menunggu Konfirmasi", cls: "m3-guard-yellow" },
  CONFIRMED: { hulu: "Siap Panen", hilir: "Siap Panen & Kirim", cls: "m3-guard-green" },
  CONFIRMED_FOR_HARVEST: { hulu: "Siap Panen", hilir: "Siap Panen & Kirim", cls: "m3-guard-green" },
  PARTIAL_CONFIRMED: { hulu: "Kuota Disesuaikan", hilir: "Penggantian Stok Otomatis", cls: "m3-guard-yellow" },
  PARTIAL_FULFILLMENT_OFFERED: { hulu: "Kuota Disesuaikan", hilir: "Tersedia Sebagian", cls: "m3-guard-yellow" },
  ORDER_REPOOLED: { hulu: "Kuota Disesuaikan", hilir: "Penggantian Stok Otomatis", cls: "m3-guard-yellow" },
  REPOOLING_FAILED: { hulu: "Perlu Penyesuaian Stok", hilir: "Perlu Pesan Ulang", cls: "m3-guard-red" },
  EXPIRED_NO_RESPONSE: { hulu: "Waktu Konfirmasi Habis", hilir: "Dialihkan ke Petani Lain", cls: "m3-guard-red" },
  REJECTED: { hulu: "Pesanan Dibatalkan", hilir: "Dialihkan ke Petani Lain", cls: "m3-guard-red" },
  COMPLETED: { hulu: "Selesai dan Dana Cair", hilir: "Selesai dan Nota Terbit", cls: "m3-btn-primary-tonal" },
  CANCELLED: { hulu: "Dibatalkan Pembeli", hilir: "Dibatalkan & Dana Kembali", cls: "m3-guard-red" },
  PENDING_DP: { hulu: "Menunggu Pembayaran DP", hilir: "Menunggu Pembayaran DP", cls: "m3-guard-yellow" },
  ESCROW_LOCKED: { hulu: "Dana Aman di Rekber", hilir: "Dana Aman di Rekber", cls: "m3-guard-green" },
  RELEASED: { hulu: "Dana Sudah Cair", hilir: "Dana Diteruskan ke Petani", cls: "m3-btn-primary-tonal" },
  PARTIAL_REFUNDED: { hulu: "Ada Penyesuaian Dana", hilir: "Sebagian Dana Dikembalikan", cls: "m3-guard-yellow" },
  REFUNDED: { hulu: "Dana Dikembalikan ke Pembeli", hilir: "Dana Dikembalikan", cls: "m3-guard-red" },
  AUTO_APPROVED: { hulu: "Klaim Disetujui", hilir: "Klaim Disetujui", cls: "m3-guard-green" },
  OPEN: { hulu: "Sedang Ditinjau Admin", hilir: "Ditinjau Admin (Maks. 12 Jam)", cls: "m3-guard-yellow" },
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

export function StatusBadge({ status, mode = "hilir" }: { status: string; mode?: ExperienceMode }) {
  const cfg = STATUS_DICT[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 font-display text-xs font-bold leading-none ${cfg ? cfg.cls : ""}`}
      style={
        !cfg
          ? {
              backgroundColor: "var(--md-sys-color-surface-container-high)",
              color: "var(--md-sys-color-on-surface-variant)",
            }
          : undefined
      }
    >
      {cfg ? cfg[mode] : status.replaceAll("_", " ")}
    </span>
  );
}

export function storageLabel(method: StorageMethod | string, mode: ExperienceMode = "hulu"): string {
  if (method === "COLD_STORAGE") {
    return mode === "hulu" ? "Ruang Pendingin (segar 10-12 hari)" : "Ruang Pendingin";
  }
  if (method === "VENTILATED_SHADE") {
    return mode === "hulu" ? "Teduh Berventilasi (segar 7 hari)" : "Teduh Berventilasi";
  }
  return mode === "hulu" ? "Suhu Ruang (segar 4 hari)" : "Suhu Ruang";
}

const CATEGORY_LABELS: Record<string, string> = {
  PANGAN: "Beras & Gabah",
  PALAWIJA: "Palawija & Kacang",
  CABAI: "Cabai & Pedas",
  SAYUR_DAUN: "Sayur Daun",
  SAYUR: "Sayur Buah & Akar",
  UMBI: "Bawang & Umbi",
  REMPAH: "Rempah & Bumbu",
  BUAH: "Buah Harian",
  BUAH_MUSIM: "Buah Unggulan",
  KOPI_TEH: "Kopi & Teh",
  KELAPA_GULA: "Kelapa & Tebu",
  PERKEBUNAN: "Perkebunan Industri",
};

export function categoryLabel(category?: string): string {
  return CATEGORY_LABELS[(category || "").toUpperCase()] || "Hasil Panen";
}

// Ordered so specific matches (e.g. rawit, bawang daun) run before generic ones.
const COMMODITY_IMAGES: [RegExp, string][] = [
  [/beras/, "/images/beras-pangan.webp"],
  [/gabah|padi/, "/images/gabah-padi.webp"],
  [/jagung/, "/images/jagung-manis.webp"],
  [/ubi/, "/images/ubi-cilembu.webp"],
  [/rawit/, "/images/cabai-rawit-merah.webp"],
  [/cabai|cabe|chili/, "/images/chili-harvest.webp"],
  [/tomat/, "/images/tomat-merah.webp"],
  [/bawang[_ ]?daun|daun bawang/, "/images/bawang-daun.webp"],
  [/bawang/, "/images/bawang-merah.webp"],
  [/kentang/, "/images/kentang-granola.webp"],
  [/kubis|kol/, "/images/kubis-hijau.webp"],
  [/sawi|petsai/, "/images/sawi-petsai.webp"],
  [/wortel/, "/images/wortel-lembang.webp"],
  [/ketimun|timun/, "/images/ketimun-segar.webp"],
  [/jahe/, "/images/jahe-rempah.webp"],
  [/kunyit/, "/images/kunyit-rempah.webp"],
  [/pisang/, "/images/pisang-ambon.webp"],
  [/jeruk/, "/images/jeruk-siam.webp"],
  [/pepaya/, "/images/pepaya-segar.webp"],
  [/mangga/, "/images/mangga-gedong.webp"],
  [/alpukat/, "/images/alpukat-mentega.webp"],
  [/manggis/, "/images/manggis-jabar.webp"],
  [/kopi/, "/images/kopi-arabika.webp"],
  [/teh/, "/images/teh-jabar.webp"],
  [/kelapa/, "/images/kelapa-jabar.webp"],
  [/tebu/, "/images/tebu-cirebon.webp"],
  [/tembakau/, "/images/tembakau-jabar.webp"],
];

export function commodityImage(slugOrName: string): string {
  const lower = (slugOrName || "").toLowerCase();
  const match = COMMODITY_IMAGES.find(([re]) => re.test(lower));
  return match ? match[1] : "/images/produce-crates.webp";
}

export function addDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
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
