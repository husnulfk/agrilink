import React from "react";
import type { PriceStatus, StorageMethod } from "@/types/api";

export type ExperienceMode = "hulu" | "hilir";

const PRICE_MAP: Record<PriceStatus, { icon: string; label: string; cls: string }> = {
  GREEN: {
    icon: "✓",
    label: "Harga Sesuai Acuan Jabar",
    cls: "agri-guardrail-green",
  },
  YELLOW: {
    icon: "⚠",
    label: "Wajar Grosir (Di Bawah Acuan)",
    cls: "agri-guardrail-yellow",
  },
  RED: {
    icon: "✕",
    label: "Terlalu Rendah (Risiko Ditolak)",
    cls: "agri-guardrail-red",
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
      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-bold ${cfg.cls}`}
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
    cls: "agri-guardrail-green",
  },
  PARTIALLY_ALLOCATED: {
    hulu: "Sebagian Sudah Dipesan",
    hilir: "Sebagian Teralokasi",
    cls: "agri-guardrail-yellow",
  },
  FULLY_ALLOCATED: {
    hulu: "Stok Terpesan Penuh",
    hilir: "Stok Penuh",
    cls: "bg-[#0D2914] text-[#C8F2C1] border border-[#0D2914]",
  },
  WAITING_CONFIRMATION: {
    hulu: "Menunggu Konfirmasi Anda",
    hilir: "Menunggu Konfirmasi",
    cls: "agri-guardrail-yellow",
  },
  WAITING_FARMER_CONFIRMATION: {
    hulu: "Menunggu Konfirmasi Anda",
    hilir: "Menunggu Konfirmasi",
    cls: "agri-guardrail-yellow",
  },
  CONFIRMED: {
    hulu: "Siap Panen",
    hilir: "Siap Panen & Kirim",
    cls: "agri-guardrail-green",
  },
  CONFIRMED_FOR_HARVEST: {
    hulu: "Siap Panen",
    hilir: "Siap Panen & Kirim",
    cls: "agri-guardrail-green",
  },
  PARTIAL_CONFIRMED: {
    hulu: "Jumlah Disesuaikan",
    hilir: "Penggantian Stok Otomatis",
    cls: "agri-guardrail-yellow",
  },
  PARTIAL_FULFILLMENT_OFFERED: {
    hulu: "Jumlah Disesuaikan",
    hilir: "Tersedia Sebagian",
    cls: "agri-guardrail-yellow",
  },
  ORDER_REPOOLED: {
    hulu: "Jumlah Disesuaikan",
    hilir: "Penggantian Stok Otomatis",
    cls: "agri-guardrail-yellow",
  },
  REPOOLING_FAILED: {
    hulu: "Perlu Penyesuaian Stok",
    hilir: "Perlu Pesan Ulang",
    cls: "agri-guardrail-red",
  },
  EXPIRED_NO_RESPONSE: {
    hulu: "Waktu Konfirmasi Habis",
    hilir: "Dialihkan ke Petani Lain",
    cls: "agri-guardrail-red",
  },
  REJECTED: {
    hulu: "Pesanan Dibatalkan",
    hilir: "Dialihkan ke Petani Lain",
    cls: "agri-guardrail-red",
  },
  COMPLETED: {
    hulu: "Selesai & Dana Cair",
    hilir: "Selesai & Nota Terbit",
    cls: "bg-[#0D2914] text-[#86E076] border border-[#0D2914]",
  },
};

export function StatusBadge({
  status,
  mode = "hilir",
}: {
  status: string;
  mode?: ExperienceMode;
}) {
  const cfg = STATUS_DICT[status];
  const label = cfg ? cfg[mode] : status.replaceAll("_", " ");
  const cls = cfg ? cfg.cls : "bg-[#F7F9F5] text-[#334738] border border-[#D8E0D4]";

  return (
    <span
      className={`inline-flex items-center rounded-full px-3.5 py-1.5 text-sm font-bold ${cls}`}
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
      ? "Ruang Pendingin (Segar sekitar 10-12 hari)"
      : "Ruang Pendingin";
  }
  if (method === "VENTILATED_SHADE") {
    return mode === "hulu"
      ? "Teduh Berventilasi (Segar sekitar 7 hari)"
      : "Simpan Teduh Berventilasi";
  }
  return mode === "hulu"
    ? "Suhu Ruang (Segar sekitar 4 hari)"
    : "Simpan Suhu Ruang";
}

export function commodityImage(slugOrName: string): string {
  const lower = (slugOrName || "").toLowerCase();
  if (lower.includes("cabai") || lower.includes("chili")) {
    return "/images/chili-harvest.jpg";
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
