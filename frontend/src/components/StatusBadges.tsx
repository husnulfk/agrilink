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
      className={`inline-flex items-center rounded-full px-2.5 py-1 font-display text-xs font-bold leading-none whitespace-nowrap ${cfg ? cfg.cls : ""}`}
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
  PALAWIJA: "Jagung, Ubi & Singkong",
  KACANG_BIJI: "Kacang & Biji-bijian",
  CABAI: "Cabai & Pedas",
  SAYUR_DAUN: "Sayur Daun",
  SAYUR: "Sayur Buah & Akar",
  UMBI: "Bawang & Umbi",
  REMPAH: "Rempah & Rimpang",
  BUMBU_DAUN: "Bumbu Daun & Aromatik",
  JAMUR: "Jamur Segar",
  BUAH: "Buah Harian",
  BUAH_MUSIM: "Buah Unggulan",
  DAGING_UNGGAS: "Daging & Unggas",
  TELUR_SUSU: "Telur & Susu Segar",
  IKAN_TAWAR: "Ikan Air Tawar",
  HASIL_LAUT: "Hasil Laut & Tambak",
  TAHU_TEMPE: "Tahu, Tempe & Tauge",
  OLAHAN_DAPUR: "Santan, Tepung & Bahan Masak",
  KELAPA_GULA: "Kelapa, Gula & Madu",
  KOPI_TEH: "Kopi, Teh & Kakao",
};

export function categoryLabel(category?: string): string {
  return CATEGORY_LABELS[(category || "").toUpperCase()] || "Bahan Dapur";
}

// Ordered so specific matches (e.g. rawit, bawang daun, tahu-tempe, daging, ikan) run before generic ones.
const COMMODITY_IMAGES: [RegExp, string][] = [
  [/beras|ketan/, "/images/beras-pangan.webp"],
  [/gabah|padi/, "/images/gabah-padi.webp"],
  [/jagung/, "/images/jagung-manis.webp"],
  [/ubi|singkong|talas/, "/images/ubi-cilembu.webp"],
  [/kedelai/, "/images/kedelai-kuning.webp"],
  [/kacang[_ ]?tanah/, "/images/kacang-tanah.webp"],
  [/kemiri/, "/images/kemiri-kupas.webp"],
  [/kacang[_ ]?hijau/, "/images/kacang-biji.webp"],
  [/tahu/, "/images/tahu-cibuntu.webp"],
  [/tempe/, "/images/tempe-kedelai.webp"],
  [/tauge|toge/, "/images/tauge-segar.webp"],
  [/oncom/, "/images/tahu-tempe.webp"],
  [/santan/, "/images/santan-kelapa.webp"],
  [/asam[_ ]?jawa/, "/images/asam-jawa.webp"],
  [/terasi/, "/images/terasi-cirebon.webp"],
  [/tapioka|kerupuk|gula|madu/, "/images/olahan-dapur.webp"],
  [/tetelan|sandung/, "/images/tetelan-sapi.webp"],
  [/daging[_ ]?sapi|sapi/, "/images/daging-sapi.webp"],
  [/ayam/, "/images/ayam-karkas.webp"],
  [/domba|daging/, "/images/daging-unggas.webp"],
  [/telur[_ ]?bebek/, "/images/telur-bebek.webp"],
  [/telur[_ ]?ayam[_ ]?ras|telur[_ ]?ras/, "/images/telur-ayam-ras.webp"],
  [/susu/, "/images/susu-murni.webp"],
  [/telur/, "/images/telur-susu.webp"],
  [/nila/, "/images/ikan-nila.webp"],
  [/lele/, "/images/ikan-lele.webp"],
  [/gurame/, "/images/ikan-gurame.webp"],
  [/ikan[_ ]?mas|patin/, "/images/ikan-tawar.webp"],
  [/udang/, "/images/udang-vaname.webp"],
  [/kembung/, "/images/ikan-kembung.webp"],
  [/cumi/, "/images/cumi-segar.webp"],
  [/bandeng|jambal|ikan[_ ]?asin/, "/images/hasil-laut.webp"],
  [/jamur[_ ]?tiram/, "/images/jamur-tiram.webp"],
  [/jamur[_ ]?kuping/, "/images/jamur-kuping.webp"],
  [/jamur[_ ]?merang/, "/images/jamur-merang.webp"],
  [/jamur/, "/images/jamur-segar.webp"],
  [/serai|sereh/, "/images/serai-segar.webp"],
  [/daun[_ ]?jeruk/, "/images/daun-jeruk-purut.webp"],
  [/kemangi|seledri/, "/images/kemangi-seledri.webp"],
  [/daun[_ ]?(salam|pandan)/, "/images/bumbu-daun.webp"],
  [/rawit/, "/images/cabai-rawit-merah.webp"],
  [/cabai|cabe|chili/, "/images/chili-harvest.webp"],
  [/tomat|terong/, "/images/tomat-merah.webp"],
  [/bawang[_ ]?daun|daun bawang/, "/images/bawang-daun.webp"],
  [/bawang/, "/images/bawang-merah.webp"],
  [/kentang/, "/images/kentang-granola.webp"],
  [/kubis|kol|brokoli|bayam|kangkung/, "/images/kubis-hijau.webp"],
  [/sawi|petsai|pakcoy|selada/, "/images/sawi-petsai.webp"],
  [/wortel/, "/images/wortel-lembang.webp"],
  [/ketimun|timun|buncis|kacang[_ ]?panjang|labu/, "/images/ketimun-segar.webp"],
  [/jahe|lengkuas|lada|cengkeh|kayu[_ ]?manis/, "/images/jahe-rempah.webp"],
  [/kunyit|kencur|pala/, "/images/kunyit-rempah.webp"],
  [/pisang/, "/images/pisang-ambon.webp"],
  [/jeruk/, "/images/jeruk-siam.webp"],
  [/pepaya|nanas/, "/images/pepaya-segar.webp"],
  [/mangga|salak/, "/images/mangga-gedong.webp"],
  [/alpukat/, "/images/alpukat-mentega.webp"],
  [/manggis|stroberi/, "/images/manggis-jabar.webp"],
  [/kopi|kakao/, "/images/kopi-arabika.webp"],
  [/teh/, "/images/teh-jabar.webp"],
  [/kelapa/, "/images/kelapa-jabar.webp"],
  [/tebu/, "/images/tebu-cirebon.webp"],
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
