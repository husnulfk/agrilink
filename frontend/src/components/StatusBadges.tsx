import React from "react";
import type { PriceStatus, StorageMethod } from "@/types/api";

const PRICE_MAP: Record<PriceStatus, { label: string; dot: string; cls: string }> = {
  GREEN: {
    label: "Hijau • Harga Baik",
    dot: "bg-[#2E7D32]",
    cls: "bg-[#EAF5E4] text-[#225C30] border-[#CDE6C2]",
  },
  YELLOW: {
    label: "Kuning • Wajar Grosir",
    dot: "bg-[#C78514]",
    cls: "bg-[#FEF6E6] text-[#8F5A12] border-[#F5DFB3]",
  },
  RED: {
    label: "Merah • Terlalu Rendah",
    dot: "bg-[#C62828]",
    cls: "bg-[#FDEEEE] text-[#A92D26] border-[#F6CCCC]",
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
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${cfg.cls}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
      {suffix ? ` ${suffix}` : ""}
    </span>
  );
}

const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  WAITING_FARMER_CONFIRMATION: {
    label: "Menunggu Petani",
    cls: "bg-[#FEF6E6] text-[#8F5A12] border-[#F5DFB3]",
  },
  WAITING_CONFIRMATION: {
    label: "Menunggu Konfirmasi Anda",
    cls: "bg-[#FEF6E6] text-[#8F5A12] border-[#F5DFB3]",
  },
  CONFIRMED_FOR_HARVEST: {
    label: "Siap Panen & Kirim",
    cls: "bg-[#EAF5E4] text-[#225C30] border-[#CDE6C2]",
  },
  CONFIRMED: {
    label: "Disetujui Petani",
    cls: "bg-[#EAF5E4] text-[#225C30] border-[#CDE6C2]",
  },
  PARTIAL_CONFIRMED: {
    label: "Penyesuaian Stok Otomatis",
    cls: "bg-[#FEF6E6] text-[#8F5A12] border-[#F5DFB3]",
  },
  REPOOLING_FAILED: {
    label: "Perlu Pesan Ulang",
    cls: "bg-[#FDEEEE] text-[#A92D26] border-[#F6CCCC]",
  },
  COMPLETED: {
    label: "Selesai & Bagi Hasil",
    cls: "bg-[#122B1D] text-[#9CE07D] border-[#122B1D]",
  },
  ACTIVE_IN_POOL: {
    label: "Tersedia untuk Pembeli",
    cls: "bg-[#EAF5E4] text-[#225C30] border-[#CDE6C2]",
  },
  FULLY_ALLOCATED: {
    label: "Sudah Dipesan Penuh",
    cls: "bg-[#122B1D] text-white border-[#122B1D]",
  },
};

export function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_MAP[status] || {
    label: status.replaceAll("_", " "),
    cls: "bg-[#F2F4EF] text-[#4D6055] border-[#DCE3D7]",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}

export function storageLabel(method: StorageMethod | string): string {
  if (method === "COLD_STORAGE") return "Pendingin";
  if (method === "VENTILATED_SHADE") return "Teduh Berventilasi";
  return "Suhu Ruang";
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