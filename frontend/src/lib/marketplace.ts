import { commodityImage } from "@/components/StatusBadges";
import type {
  Commodity,
  CommodityCategory,
  LatestBenchmarkSummary,
  QualityGrade,
} from "@/types/api";

export type CategoryFilter = "ALL" | CommodityCategory;
export type GradeFilter = "ALL" | "GRADE_A" | "GRADE_B" | "GRADE_CURAH";
export type HarvestFilter = "ALL" | "TODAY" | "TOMORROW" | "NEXT3";
export type PriceRangeFilter = "ALL" | "UNDER15" | "MID15_25" | "OVER25";
export type SortOption = "RELEVANCE" | "CHEAPEST" | "NEAREST";

export interface CategoryMeta {
  code: CommodityCategory;
  label: string;
  shortLabel: string;
  subsector: string;
  sentra: string;
  img: string;
}

export const JABAR_CATEGORIES: CategoryMeta[] = [
  {
    code: "PANGAN",
    label: "Beras & Gabah",
    shortLabel: "Beras",
    subsector: "Tanaman Pangan",
    sentra: "Karawang, Indramayu, Subang, Cianjur",
    img: "/images/beras-pangan.webp",
  },
  {
    code: "PALAWIJA",
    label: "Palawija & Kacang",
    shortLabel: "Palawija",
    subsector: "Tanaman Pangan",
    sentra: "Cianjur, Sumedang, Garut, Majalengka",
    img: "/images/jagung-manis.webp",
  },
  {
    code: "CABAI",
    label: "Cabai & Pedas",
    shortLabel: "Cabai",
    subsector: "Hortikultura Sayuran",
    sentra: "Garut, Bandung Barat, Cianjur",
    img: "/images/chili-harvest.webp",
  },
  {
    code: "SAYUR_DAUN",
    label: "Sayur Daun",
    shortLabel: "Sayur Daun",
    subsector: "Hortikultura Sayuran",
    sentra: "Lembang, Bandung Barat, Cianjur, Garut",
    img: "/images/kubis-hijau.webp",
  },
  {
    code: "SAYUR",
    label: "Sayur Buah & Akar",
    shortLabel: "Sayur Buah",
    subsector: "Hortikultura Sayuran",
    sentra: "Lembang, Bandung, Garut, Cianjur",
    img: "/images/tomat-merah.webp",
  },
  {
    code: "UMBI",
    label: "Bawang & Umbi",
    shortLabel: "Umbi",
    subsector: "Hortikultura Sayuran",
    sentra: "Majalengka, Cirebon, Garut, Bandung",
    img: "/images/bawang-merah.webp",
  },
  {
    code: "REMPAH",
    label: "Rempah & Bumbu",
    shortLabel: "Rempah",
    subsector: "Biofarmaka & Rempah",
    sentra: "Lembang, Garut, Sumedang, Cianjur",
    img: "/images/jahe-rempah.webp",
  },
  {
    code: "BUAH",
    label: "Buah Harian",
    shortLabel: "Buah Harian",
    subsector: "Buah-buahan Tahunan",
    sentra: "Cianjur, Garut, Bogor, Sukabumi",
    img: "/images/pisang-ambon.webp",
  },
  {
    code: "BUAH_MUSIM",
    label: "Buah Unggulan",
    shortLabel: "Buah Unggulan",
    subsector: "Buah-buahan Tahunan",
    sentra: "Indramayu, Sumedang, Tasikmalaya, Garut",
    img: "/images/mangga-gedong.webp",
  },
  {
    code: "KOPI_TEH",
    label: "Kopi & Teh",
    shortLabel: "Kopi & Teh",
    subsector: "Perkebunan Dataran Tinggi",
    sentra: "Bandung Selatan, Garut, Cianjur, Sukabumi",
    img: "/images/teh-jabar.webp",
  },
  {
    code: "KELAPA_GULA",
    label: "Kelapa & Tebu",
    shortLabel: "Kelapa & Tebu",
    subsector: "Perkebunan",
    sentra: "Tasikmalaya, Pangandaran, Cirebon, Subang",
    img: "/images/kelapa-jabar.webp",
  },
  {
    code: "PERKEBUNAN",
    label: "Perkebunan Industri",
    shortLabel: "Perkebunan",
    subsector: "Perkebunan",
    sentra: "Garut, Sumedang, Majalengka, Subang",
    img: "/images/tembakau-jabar.webp",
  },
];

export const CATEGORY_MAP: Record<CommodityCategory, CategoryMeta> =
  JABAR_CATEGORIES.reduce(
    (acc, item) => {
      acc[item.code] = item;
      return acc;
    },
    {} as Record<CommodityCategory, CategoryMeta>
  );

export function isValidCategory(v: string | null | undefined): v is CommodityCategory {
  return (
    v === "PANGAN" ||
    v === "PALAWIJA" ||
    v === "CABAI" ||
    v === "SAYUR_DAUN" ||
    v === "SAYUR" ||
    v === "UMBI" ||
    v === "REMPAH" ||
    v === "BUAH" ||
    v === "BUAH_MUSIM" ||
    v === "KOPI_TEH" ||
    v === "KELAPA_GULA" ||
    v === "PERKEBUNAN"
  );
}

export function inferCommodityCategory(slugOrName: string): CommodityCategory {
  const low = (slugOrName || "").toLowerCase();
  if (low.includes("beras") || low.includes("gabah") || low.includes("padi")) {
    return "PANGAN";
  }
  if (low.includes("jagung") || low.includes("ubi") || low.includes("kedelai") || low.includes("kacang")) {
    return "PALAWIJA";
  }
  if (low.includes("cabai") || low.includes("cabe") || low.includes("rawit")) {
    return "CABAI";
  }
  if (
    low.includes("bawang_daun") ||
    low.includes("bawang daun") ||
    low.includes("daun bawang") ||
    low.includes("kubis") ||
    low.includes("kol") ||
    low.includes("sawi") ||
    low.includes("petsai")
  ) {
    return "SAYUR_DAUN";
  }
  if (low.includes("bawang") || low.includes("kentang")) {
    return "UMBI";
  }
  if (
    low.includes("jahe") ||
    low.includes("kunyit") ||
    low.includes("lengkuas") ||
    low.includes("kencur") ||
    low.includes("serai")
  ) {
    return "REMPAH";
  }
  if (low.includes("pisang") || low.includes("jeruk") || low.includes("pepaya")) {
    return "BUAH";
  }
  if (
    low.includes("mangga") ||
    low.includes("alpukat") ||
    low.includes("manggis") ||
    low.includes("durian")
  ) {
    return "BUAH_MUSIM";
  }
  if (low.includes("kopi") || low.includes("teh")) {
    return "KOPI_TEH";
  }
  if (low.includes("kelapa") || low.includes("tebu") || low.includes("gula")) {
    return "KELAPA_GULA";
  }
  if (low.includes("tembakau") || low.includes("karet") || low.includes("sawit")) {
    return "PERKEBUNAN";
  }
  return "SAYUR";
}

export interface ProductFilterState {
  query: string;
  fCat: CategoryFilter;
  fGrade: GradeFilter;
  fHarvest: HarvestFilter;
  fPrice: PriceRangeFilter;
  fDist: number;
  fSort: SortOption;
}

export const DEFAULT_FILTERS: ProductFilterState = {
  query: "",
  fCat: "ALL",
  fGrade: "ALL",
  fHarvest: "ALL",
  fPrice: "ALL",
  fDist: 30,
  fSort: "RELEVANCE",
};

export interface FarmerProfileInfo {
  id: string;
  name: string;
  area: string;
  distKm: number;
  rating: number;
  deals: number;
  joined: string;
  responseTime: string;
  harvestWindow: string;
  facility: string;
  bio: string;
  img: string;
}

export interface ProductReview {
  buyer: string;
  rating: number;
  date: string;
  text: string;
}

export interface MarketplaceProduct {
  stockId?: string;
  slug: string;
  name: string;
  short: string;
  promptName: string;
  cat: Exclude<CategoryFilter, "ALL">;
  harvestKey: Exclude<HarvestFilter, "ALL">;
  harvestLabel: string;
  harvestDateText: string;
  storage: string;
  qualityGrade?: QualityGrade;
  price: number;
  market: number;
  minOrder: number;
  stockKg: number;
  farmers: number;
  origin: string;
  distKm: number;
  farmerId: string;
  farmerName: string;
  farmerRating: number;
  farmerDeals: number;
  shelfLifeDays: number;
  description: string;
  reviews: ProductReview[];
  img: string;
  bg: string;
  bgDark: string;
}

export interface ProductOverride {
  name?: string;
  price?: number;
  stockKg?: number;
  minOrder?: number;
  origin?: string;
  harvestDateText?: string;
  storage?: string;
  description?: string;
  img?: string;
}

export interface CartItem {
  itemId?: string;
  stockId?: string;
  slug: string;
  kg: number;
  bid: number;
  checked: boolean;
}

export interface OrderLocalMeta {
  deliveryAddress?: string;
  deliveryNote?: string;
  reviewed?: boolean;
}

export const SAVED_ADDRESSES = [
  "Dapur Utama, Jl. Tubagus Ismail No. 14, Coblong, Kota Bandung",
  "Cabang Dago, Jl. Ir. H. Juanda No. 88, Kota Bandung",
  "Gudang Katering, Jl. Suci No. 22, Bandung Wetan",
];

export const DELIVERY_NOTE_PRESETS = [
  "Kirim lewat pintu dapur belakang sebelum jam 06.00",
  "Hubungi satpam saat armada tiba",
  "Wajib timbang bersama kepala dapur",
];

export interface ChatMessage {
  from: "BUYER" | "FARMER";
  time: string;
  text: string;
}

export interface ChatThread {
  id: string;
  txId: string;
  orderId?: string;
  stockId?: string;
  slug: string;
  qtyKg: number;
  buyerName: string;
  buyerId: string;
  buyerArea: string;
  farmerId?: string;
  farmerName: string;
  farmerArea: string;
  messages: ChatMessage[];
}

export const FARMERS_MAP: Record<string, FarmerProfileInfo> = {
  frm_kbb_014: {
    id: "frm_kbb_014",
    name: "Kang Asep (Poktan Lembang)",
    area: "Lembang, Kab. Bandung Barat",
    distKm: 14,
    rating: 4.9,
    deals: 48,
    joined: "Bergabung sejak 2024",
    responseTime: "Rata-rata balas 15 menit",
    harvestWindow: "Petik pagi jam 04.00 - 06.00 WIB",
    facility: "Gudang teduh berventilasi dan sortir mutu harian",
    bio: "Kelompok tani hortikultura dataran tinggi Lembang dengan 12 petani binaan. Fokus memasok cabai, tomat, dan sayuran segar langsung untuk katering dan restoran di Bandung Raya.",
    img: "/images/farmer-portrait.webp",
  },
  frm_kbb_019: {
    id: "frm_kbb_019",
    name: "Mang Ujang (Gapoktan Pangalengan)",
    area: "Pangalengan, Kab. Bandung",
    distKm: 19,
    rating: 4.8,
    deals: 36,
    joined: "Bergabung sejak 2024",
    responseTime: "Rata-rata balas 20 menit",
    harvestWindow: "Petik pagi jam 05.00 - 07.00 WIB",
    facility: "Ruang pendingin pascapanen 10 derajat",
    bio: "Gabungan kelompok tani sayuran buah dan cabai di Pangalengan dengan standar kematangan 85 persen agar tahan simpan di dapur usaha.",
    img: "/images/hero-lembang.webp",
  },
  frm_mjl_005: {
    id: "frm_mjl_005",
    name: "Teh Sari (Poktan Majalengka)",
    area: "Majalengka",
    distKm: 24,
    rating: 4.9,
    deals: 29,
    joined: "Bergabung sejak 2025",
    responseTime: "Rata-rata balas 15 menit",
    harvestWindow: "Panen dan jemur askip terjadwal",
    facility: "Lantai jemur beratap dan gudang kering",
    bio: "Sentra bawang merah kering askip kadar air rendah di Majalengka untuk pasokan dapur kuliner dan katering.",
    img: "/images/aerial-plots.webp",
  },
  frm_grt_008: {
    id: "frm_grt_008",
    name: "Mang Endang (Gapoktan Cisurupan)",
    area: "Cisurupan, Kab. Garut",
    distKm: 26,
    rating: 4.8,
    deals: 54,
    joined: "Bergabung sejak 2024",
    responseTime: "Rata-rata balas 25 menit",
    harvestWindow: "Panen terjadwal H-1 pengiriman",
    facility: "Sortir ukuran AB dan karung jaring berventilasi",
    bio: "Pemasok kentang Granola dan cabai dataran tinggi Cisurupan Garut dengan kapasitas stok rutin mingguan.",
    img: "/images/farmer-portrait.webp",
  },
  frm_krw_001: {
    id: "frm_krw_001",
    name: "Gapoktan Karawang Mandiri",
    area: "Telagasari, Kab. Karawang",
    distKm: 24,
    rating: 4.9,
    deals: 62,
    joined: "Bergabung sejak 2024",
    responseTime: "Rata-rata balas 20 menit",
    harvestWindow: "Penggilingan & pengemasan harian",
    facility: "Lantai jemur mekanis & penggilingan padi terpadu",
    bio: "Gabungan kelompok tani padi lumbung beras Karawang memasok Beras Medium Jabar dan Gabah Kering Giling langsung untuk katering dan UMKM.",
    img: "/images/gabah-padi.webp",
  },
  frm_cjr_001: {
    id: "frm_cjr_001",
    name: "Poktan Cianjur Makmur",
    area: "Cugenang, Kab. Cianjur",
    distKm: 22,
    rating: 4.8,
    deals: 41,
    joined: "Bergabung sejak 2024",
    responseTime: "Rata-rata balas 15 menit",
    harvestWindow: "Panen pagi jam 05.00 - 07.00 WIB",
    facility: "Gudang pemeraman buah & sortir sisir pisang",
    bio: "Sentra buah tahunan Cianjur pemasok Pisang Ambon, alpukat, dan sayuran dataran tinggi segar langsung dari kebun.",
    img: "/images/pisang-ambon.webp",
  },
  frm_idm_001: {
    id: "frm_idm_001",
    name: "Poktan Indramayu Harum",
    area: "Jatibarang, Kab. Indramayu",
    distKm: 28,
    rating: 4.9,
    deals: 33,
    joined: "Bergabung sejak 2025",
    responseTime: "Rata-rata balas 20 menit",
    harvestWindow: "Petik matang pohon terjadwal",
    facility: "Rumah kemas krat buah berventilasi",
    bio: "Kelompok petani buah pantura Indramayu spesialis Mangga Gedong Gincu manis aromatik untuk restoran dan hotel.",
    img: "/images/mangga-gedong.webp",
  },
  frm_tsm_001: {
    id: "frm_tsm_001",
    name: "Koperasi Perkebunan Priangan",
    area: "Pangalengan, Kab. Bandung",
    distKm: 25,
    rating: 4.9,
    deals: 45,
    joined: "Bergabung sejak 2024",
    responseTime: "Rata-rata balas 20 menit",
    harvestWindow: "Panen & olah pascapanen terjadwal",
    facility: "Rumah jemur kopi, pengeringan teh, & gudang kelapa",
    bio: "Koperasi perkebunan rakyat dataran tinggi dan selatan Priangan memasok Kopi Arabika Java Preanger, Teh Hijau Preanger, dan Kelapa Tua Segar.",
    img: "/images/teh-jabar.webp",
  },
};

export const BASE_PRODUCTS: MarketplaceProduct[] = [
  {
    slug: "cabai_merah_keriting",
    name: "Cabai Merah Keriting",
    short: "Cabai Merah",
    promptName: "cabai merah",
    cat: "CABAI",
    harvestKey: "TOMORROW",
    harvestLabel: "Panen Besok",
    harvestDateText: "Besok Pagi",
    storage: "Teduh Berventilasi (segar 7 hari)",
    price: 22500,
    market: 31000,
    minOrder: 10,
    stockKg: 420,
    farmers: 3,
    origin: "Lembang, Kab. Bandung Barat",
    distKm: 14,
    farmerId: "frm_kbb_014",
    farmerName: "Kang Asep (Poktan Lembang)",
    farmerRating: 4.9,
    farmerDeals: 48,
    shelfLifeDays: 7,
    description:
      "Cabai merah keriting petik pagi dari dataran tinggi Lembang. Warna merah merata, batang utuh, disortir sebelum masuk peti berventilasi sehingga cocok untuk sambal katering dan dapur restoran.",
    reviews: [
      {
        buyer: "Katering Sunda Rasa",
        rating: 5,
        date: "19 Des 2026",
        text: "Cabai segar semua, timbangan pas 80 kg, tidak banyak yang busuk saat sampai pagi.",
      },
      {
        buyer: "RM Dapur Parahyangan",
        rating: 5,
        date: "14 Des 2026",
        text: "Pedas dan warnanya bagus untuk bumbu dasar, pengiriman tepat jam 06.00 WIB.",
      },
    ],
    img: "/images/chili-harvest.webp",
    bg: "#FBE5E1",
    bgDark: "#341E1B",
  },
  {
    slug: "tomat_merah",
    name: "Tomat Merah Lembang",
    short: "Tomat Merah",
    promptName: "tomat merah",
    cat: "SAYUR",
    harvestKey: "TODAY",
    harvestLabel: "Panen Hari Ini",
    harvestDateText: "Hari Ini",
    storage: "Ruang Pendingin (segar 10 hari)",
    price: 9500,
    market: 14000,
    minOrder: 10,
    stockKg: 650,
    farmers: 4,
    origin: "Lembang, Kab. Bandung Barat",
    distKm: 14,
    farmerId: "frm_kbb_014",
    farmerName: "Kang Asep (Poktan Lembang)",
    farmerRating: 4.9,
    farmerDeals: 48,
    shelfLifeDays: 10,
    description:
      "Tomat merah daging tebal ukuran seragam 8 sampai 10 buah per kg. Dipetik pada tingkat matang 85 persen agar tetap kokoh selama pengiriman ke dapur usaha.",
    reviews: [
      {
        buyer: "Warung Nasi Ampera",
        rating: 5,
        date: "18 Des 2026",
        text: "Tomat keras dan segar, tahan simpan di chiller sampai seminggu.",
      },
    ],
    img: "/images/tomat-merah.webp",
    bg: "#FCE9E3",
    bgDark: "#33201B",
  },
  {
    slug: "bawang_merah",
    name: "Bawang Merah Super",
    short: "Bawang Merah",
    promptName: "bawang merah",
    cat: "UMBI",
    harvestKey: "NEXT3",
    harvestLabel: "Panen 2 Hari Lagi",
    harvestDateText: "2 Hari Lagi",
    storage: "Teduh Berventilasi (segar 18 hari)",
    price: 27000,
    market: 35000,
    minOrder: 10,
    stockKg: 310,
    farmers: 2,
    origin: "Majalengka",
    distKm: 24,
    farmerId: "frm_mjl_005",
    farmerName: "Teh Sari (Poktan Majalengka)",
    farmerRating: 4.9,
    farmerDeals: 29,
    shelfLifeDays: 18,
    description:
      "Bawang merah kering askip kadar air rendah, aroma tajam dan kulit mengilap. Sudah dibersihkan dari tanah dan siap kupas untuk kebutuhan katering harian.",
    reviews: [
      {
        buyer: "Katering Sunda Rasa",
        rating: 5,
        date: "12 Des 2026",
        text: "Kering dan tidak kopong, rendemen gorengnya tinggi.",
      },
    ],
    img: "/images/bawang-merah.webp",
    bg: "#F3E6F0",
    bgDark: "#2C1E2B",
  },
  {
    slug: "kentang",
    name: "Kentang Granola Grade A",
    short: "Kentang",
    promptName: "kentang",
    cat: "UMBI",
    harvestKey: "NEXT3",
    harvestLabel: "Panen 3 Hari Lagi",
    harvestDateText: "3 Hari Lagi",
    storage: "Teduh Berventilasi (segar 21 hari)",
    price: 13500,
    market: 18500,
    minOrder: 20,
    stockKg: 820,
    farmers: 5,
    origin: "Cisurupan, Garut",
    distKm: 26,
    farmerId: "frm_grt_008",
    farmerName: "Mang Endang (Gapoktan Cisurupan)",
    farmerRating: 4.8,
    farmerDeals: 54,
    shelfLifeDays: 21,
    description:
      "Kentang Granola ukuran AB (6 sampai 8 buah per kg) berkulit kuning mulus. Cocok untuk perkedel, rendang, dan menu prasmanan skala besar.",
    reviews: [
      {
        buyer: "RM Segar Pagi",
        rating: 5,
        date: "15 Des 2026",
        text: "Ukuran rata dan minim cacat, sangat hemat waktu kupas di dapur.",
      },
    ],
    img: "/images/kentang-granola.webp",
    bg: "#F5ECD8",
    bgDark: "#2D271C",
  },
  {
    slug: "cabai_rawit_merah",
    name: "Cabai Rawit Merah",
    short: "Cabai Rawit",
    promptName: "cabai rawit merah",
    cat: "CABAI",
    harvestKey: "TODAY",
    harvestLabel: "Panen Hari Ini",
    harvestDateText: "Hari Ini",
    storage: "Teduh Berventilasi (segar 7 hari)",
    price: 34000,
    market: 45000,
    minOrder: 10,
    stockKg: 190,
    farmers: 2,
    origin: "Pangalengan, Kab. Bandung",
    distKm: 19,
    farmerId: "frm_kbb_019",
    farmerName: "Mang Ujang (Gapoktan Pangalengan)",
    farmerRating: 4.8,
    farmerDeals: 36,
    shelfLifeDays: 7,
    description:
      "Cabai rawit merah domba pedas tinggi, petik pagi langsung dari kebun dataran tinggi. Dikemas dalam keranjang berongga agar tidak lembap.",
    reviews: [
      {
        buyer: "Warteg Sifren Lodaya",
        rating: 5,
        date: "16 Des 2026",
        text: "Rawitnya segar dan pedas mantap, harga jauh lebih stabil dari pasar induk.",
      },
    ],
    img: "/images/cabai-rawit-merah.webp",
    bg: "#FCE6DC",
    bgDark: "#332018",
  },
  {
    slug: "beras_medium_jabar",
    name: "Beras Medium Karawang Pulen",
    short: "Beras Jabar",
    promptName: "beras medium",
    cat: "PANGAN",
    harvestKey: "TODAY",
    harvestLabel: "Panen Hari Ini",
    harvestDateText: "Hari Ini",
    storage: "Teduh Berventilasi (tahan 90 hari)",
    price: 12200,
    market: 14500,
    minOrder: 25,
    stockKg: 1200,
    farmers: 6,
    origin: "Telagasari, Kab. Karawang",
    distKm: 24,
    farmerId: "frm_krw_001",
    farmerName: "Gapoktan Karawang Mandiri",
    farmerRating: 4.9,
    farmerDeals: 62,
    shelfLifeDays: 90,
    description:
      "Beras medium giling baru dari lumbung padi Karawang. Pulen, bersih tanpa pemutih, kadar air 13,5 persen, siap pasok harian restoran dan katering.",
    reviews: [
      {
        buyer: "Katering Sunda Rasa",
        rating: 5,
        date: "20 Des 2026",
        text: "Nasi pulen dan wangi, tidak banyak menir, sangat hemat untuk porsi katering.",
      },
    ],
    img: "/images/beras-pangan.webp",
    bg: "#F6EFE0",
    bgDark: "#2E281C",
  },
  {
    slug: "pisang_ambon",
    name: "Pisang Ambon Cianjur Matang Pohon",
    short: "Pisang Ambon",
    promptName: "pisang ambon",
    cat: "BUAH",
    harvestKey: "TODAY",
    harvestLabel: "Panen Hari Ini",
    harvestDateText: "Hari Ini",
    storage: "Teduh Berventilasi (segar 8 hari)",
    price: 9000,
    market: 14000,
    minOrder: 20,
    stockKg: 600,
    farmers: 4,
    origin: "Cugenang, Kab. Cianjur",
    distKm: 22,
    farmerId: "frm_cjr_001",
    farmerName: "Poktan Cianjur Makmur",
    farmerRating: 4.8,
    farmerDeals: 41,
    shelfLifeDays: 8,
    description:
      "Pisang Ambon manis harum sentra Cianjur, komoditas buah bervolume terbesar di Jawa Barat. Dipetik tua 85 persen agar aman saat pengiriman.",
    reviews: [
      {
        buyer: "RM Dapur Parahyangan",
        rating: 5,
        date: "19 Des 2026",
        text: "Sisir utuh mulus, matang seragam pas untuk pencuci mulut prasmanan.",
      },
    ],
    img: "/images/pisang-ambon.webp",
    bg: "#FAF2D8",
    bgDark: "#302B1A",
  },
  {
    slug: "kopi_arabika_jabar",
    name: "Kopi Arabika Java Preanger",
    short: "Kopi Arabika",
    promptName: "kopi arabika",
    cat: "KOPI_TEH",
    harvestKey: "NEXT3",
    harvestLabel: "Panen 2 Hari Lagi",
    harvestDateText: "2 Hari Lagi",
    storage: "Teduh Berventilasi (tahan 180 hari)",
    price: 78000,
    market: 105000,
    minOrder: 10,
    stockKg: 180,
    farmers: 3,
    origin: "Pangalengan, Kab. Bandung",
    distKm: 25,
    farmerId: "frm_tsm_001",
    farmerName: "Koperasi Perkebunan Priangan",
    farmerRating: 4.9,
    farmerDeals: 45,
    shelfLifeDays: 180,
    description:
      "Biji kopi Arabika Java Preanger petik merah dataran tinggi Pangalengan 1.450 mdpl. Proses full wash dengan profil rasa citrus dan floral.",
    reviews: [
      {
        buyer: "Kedai Kopi Braga",
        rating: 5,
        date: "17 Des 2026",
        text: "Kadar air stabil dan defect sangat minim, cocok untuk house blend kafe.",
      },
    ],
    img: "/images/kopi-arabika.webp",
    bg: "#EFE6DE",
    bgDark: "#2B221D",
  },
];

export const AGRILINK_FAQS = [
  {
    q: "Bagaimana penggabungan stok petani radius 30 km bekerja?",
    a: "Saat restoran memesan 80 hingga 500 kg sementara tiap petani memanen 50 sampai 150 kg, AgriLink menggabungkan stok dari beberapa petani terdekat dalam radius maksimal 30 km ke dalam satu pengiriman.",
  },
  {
    q: "Bagaimana pembagian uang hasil panen antar petani dihitung?",
    a: "Dana dihitung proporsional berdasarkan berat timbangan aktual saat barang diterima: berat aktual petani dibagi total berat nota dikalikan total nilai transaksi.",
  },
  {
    q: "Dari mana acuan harga Hijau, Kuning, dan Merah berasal?",
    a: "Acuan harga diambil dari data resmi Open Data Jawa Barat (Bapanas dan SILINDA Jabar) agar transaksi tetap adil bagi petani dan terukur untuk usaha kuliner.",
  },
  {
    q: "Apa yang terjadi jika hasil kebun turun sebelum hari panen?",
    a: "Petani melapor melalui tombol Lapor Stok Turun. Sistem akan mengalihkan sisa kuota ke petani cadangan terdekat tanpa denda dan mencatat perubahan di nota pembeli.",
  },
];

export const DEFAULT_CHATS: ChatThread[] = [
  {
    id: "chat_1",
    txId: "INV/AGL/2026/12-0042",
    slug: "cabai_merah_keriting",
    qtyKg: 80,
    buyerName: "Katering Sunda Rasa",
    buyerId: "byr_bdg_091",
    buyerArea: "Kota Bandung",
    farmerName: "Kang Asep (Poktan Lembang)",
    farmerArea: "Lembang, Kab. Bandung Barat",
    messages: [
      {
        from: "BUYER",
        time: "19:10",
        text: "Halo Kang Asep, untuk pesanan 80 kg Cabai Merah besok apakah bisa dikirim jam 05.30 WIB?",
      },
      {
        from: "FARMER",
        time: "19:14",
        text: "Halo Katering Sunda Rasa, siap. Besok subuh jam 04.00 kami panen dan sortir dulu supaya sampai jam 05.30 WIB.",
      },
      {
        from: "BUYER",
        time: "19:16",
        text: "Baik Kang, terima kasih. Nanti langsung kita timbang aktual saat tiba di dapur.",
      },
    ],
  },
  {
    id: "chat_2",
    txId: "INV/AGL/2026/12-0039",
    slug: "tomat_merah",
    qtyKg: 120,
    buyerName: "RM Dapur Parahyangan",
    buyerId: "byr_bdg_095",
    buyerArea: "Bandung Wetan",
    farmerName: "Mang Ujang (Gapoktan Pangalengan)",
    farmerArea: "Pangalengan, Kab. Bandung",
    messages: [
      {
        from: "BUYER",
        time: "17:40",
        text: "Halo Mang, tomat merah 120 kg mohon pilih yang matang 85 persen agar tahan di chiller.",
      },
      {
        from: "FARMER",
        time: "17:45",
        text: "Siap Bu, sudah kami catat untuk panen besok pagi.",
      },
    ],
  },
];

export function normalizeSlug(raw: string): string {
  const low = (raw || "").toLowerCase();
  if (low === "cabai_merah" || low.includes("merah keriting")) {
    return "cabai_merah_keriting";
  }
  if (low.includes("merah besar") || low === "cabai_merah_besar") {
    return "cabai_merah_besar";
  }
  if (low === "cabai_rawit" || low.includes("rawit")) {
    return "cabai_rawit_merah";
  }
  if (low.includes("tomat")) return "tomat_merah";
  if (low.includes("bawang daun") || low.includes("daun bawang") || low === "bawang_daun") {
    return "bawang_daun";
  }
  if (low.includes("bawang")) return "bawang_merah";
  if (low.includes("kentang")) return "kentang";
  if (low.includes("kubis") || low.includes("kol")) return "kubis_hijau";
  if (low.includes("sawi") || low.includes("petsai")) return "sawi_petsai";
  if (low.includes("wortel")) return "wortel_lembang";
  if (low.includes("ketimun") || low.includes("timun")) return "ketimun_segar";
  if (low.includes("beras")) return "beras_medium_jabar";
  if (low.includes("gabah") || low.includes("padi")) return "gabah_kering_giling";
  if (low.includes("jagung")) return "jagung_manis";
  if (low.includes("ubi")) return "ubi_cilembu";
  if (low.includes("jahe")) return "jahe_merah";
  if (low.includes("kunyit")) return "kunyit_segar";
  if (low.includes("pisang")) return "pisang_ambon";
  if (low.includes("jeruk")) return "jeruk_siam_garut";
  if (low.includes("pepaya")) return "pepaya_california";
  if (low.includes("mangga")) return "mangga_gedong_gincu";
  if (low.includes("alpukat")) return "alpukat_mentega";
  if (low.includes("manggis")) return "manggis_tasik";
  if (low.includes("kopi")) return "kopi_arabika_jabar";
  if (low.includes("teh")) return "teh_hijau_preanger";
  if (low.includes("kelapa")) return "kelapa_tua_jabar";
  if (low.includes("tebu")) return "tebu_cirebon";
  if (low.includes("tembakau")) return "tembakau_garut";
  return raw;
}

export function buildCatalogProducts(
  apiCommodities: Commodity[],
  benchmarks: LatestBenchmarkSummary[],
  overrides: Record<string, ProductOverride>
): MarketplaceProduct[] {
  const benchMap = new Map(benchmarks.map((b) => [b.commodity_slug, b]));
  const baseMap = new Map(BASE_PRODUCTS.map((p) => [p.slug, p]));

  const slugs: string[] = [];
  if (apiCommodities.length > 0) {
    apiCommodities.forEach((c) => slugs.push(c.commodity_slug));
  } else {
    BASE_PRODUCTS.forEach((p) => slugs.push(p.slug));
  }

  return slugs.map((slug) => {
    const base = baseMap.get(slug);
    const apiItem = apiCommodities.find((c) => c.commodity_slug === slug);
    const bench = benchMap.get(slug);
    const ov = overrides[slug];

    const fallbackPrice = base?.price || 15000;
    const liveProducer = bench?.producer_price_per_kg || fallbackPrice;
    const liveConsumer =
      bench?.consumer_price_per_kg ||
      base?.market ||
      Math.round((liveProducer * 1.32) / 500) * 500;

    const shelfDays =
      apiItem?.shelf_life_ventilated_shade_days || base?.shelfLifeDays || 7;

    const merged: MarketplaceProduct = base
      ? {
          ...base,
          name: apiItem?.display_name || base.name,
          price: liveProducer,
          market: Math.max(liveConsumer, liveProducer + 1500),
          shelfLifeDays: shelfDays,
        }
      : {
          slug,
          name: apiItem?.display_name || slug.replaceAll("_", " "),
          short: apiItem?.display_name || slug.replaceAll("_", " "),
          promptName: (apiItem?.display_name || slug).toLowerCase(),
          cat: isValidCategory(apiItem?.category)
            ? apiItem.category
            : inferCommodityCategory(slug),
          harvestKey: "TOMORROW",
          harvestLabel: "Panen Besok",
          harvestDateText: "Besok Pagi",
          storage: `Teduh Berventilasi (segar ${shelfDays} hari)`,
          price: liveProducer,
          market: Math.max(liveConsumer, liveProducer + 1500),
          minOrder: 10,
          stockKg: 250,
          farmers: 2,
          origin: "Lembang, Kab. Bandung Barat",
          distKm: 18,
          farmerId: "frm_kbb_014",
          farmerName: "Kang Asep (Poktan Lembang)",
          farmerRating: 4.9,
          farmerDeals: 48,
          shelfLifeDays: shelfDays,
          description: `Hasil panen langsung dari petani Jawa Barat dengan ketahanan segar sekitar ${shelfDays} hari.`,
          reviews: [
            {
              buyer: "Katering Sunda Rasa",
              rating: 5,
              date: "18 Des 2026",
              text: "Mutu segar dan pengiriman tepat waktu dari sentra Jawa Barat.",
            },
          ],
          img: apiItem?.image_url || commodityImage(slug),
          bg: "#E4F3E7",
          bgDark: "#1B2E20",
        };

    if (!ov) return merged;
    return {
      ...merged,
      name: ov.name || merged.name,
      price: typeof ov.price === "number" ? ov.price : merged.price,
      stockKg: typeof ov.stockKg === "number" ? ov.stockKg : merged.stockKg,
      minOrder: typeof ov.minOrder === "number" ? ov.minOrder : merged.minOrder,
      origin: ov.origin || merged.origin,
      harvestDateText: ov.harvestDateText || merged.harvestDateText,
      storage: ov.storage || merged.storage,
      description: ov.description || merged.description,
      img: ov.img || merged.img,
    };
  });
}

export function calcSavePct(product: Pick<MarketplaceProduct, "price" | "market">): number {
  if (!product.market || product.market <= product.price) return 0;
  return Math.round(((product.market - product.price) / product.market) * 100);
}

interface VocabEntry {
  freq: number;
  isPrimary: boolean;
}

function normalizeSearchText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[_\-/,.\(\)]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function splitUniqueWords(...fields: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const f of fields) {
    for (const w of f.split(" ")) {
      if (w && !seen.has(w)) {
        seen.add(w);
        out.push(w);
      }
    }
  }
  return out;
}

function damerauLevenshtein(a: string, b: string): number {
  const la = a.length;
  const lb = b.length;
  if (la === 0) return lb;
  if (lb === 0) return la;

  const dp: number[][] = Array.from({ length: la + 1 }, (_, i) => {
    const row = new Array<number>(lb + 1).fill(0);
    row[0] = i;
    return row;
  });
  for (let j = 0; j <= lb; j++) dp[0][j] = j;

  for (let i = 1; i <= la; i++) {
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let m = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        m = Math.min(m, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = m;
    }
  }
  return dp[la][lb];
}

function allTokensPrefixMatch(tokens: string[], words: string[]): boolean {
  return tokens.every((tok) => words.some((w) => w.startsWith(tok)));
}

function allTokensFuzzyMatch(tokens: string[], words: string[]): boolean {
  return tokens.every((tok) =>
    words.some((w) => {
      if (w.startsWith(tok) || w.includes(tok)) return true;
      if (tok.length < 3) return false;
      const maxDist = tok.length >= 6 ? 2 : 1;
      return damerauLevenshtein(tok, w) <= maxDist;
    })
  );
}

function scoreProduct(p: MarketplaceProduct, qNorm: string, qTokens: string[]): number {
  const nameNorm = normalizeSearchText(p.name);
  const shortNorm = normalizeSearchText(p.short || "");
  const slugNorm = normalizeSearchText(p.slug || "");
  const originNorm = normalizeSearchText(p.origin);
  const farmerNorm = normalizeSearchText(p.farmerName);

  if (nameNorm === qNorm || slugNorm === qNorm || (shortNorm && shortNorm === qNorm)) {
    return 100;
  }
  if (
    nameNorm.startsWith(qNorm) ||
    slugNorm.startsWith(qNorm) ||
    (shortNorm && shortNorm.startsWith(qNorm))
  ) {
    return 85;
  }

  const primaryWords = splitUniqueWords(nameNorm, slugNorm, shortNorm);
  const allWords = splitUniqueWords(nameNorm, slugNorm, shortNorm, originNorm, farmerNorm);

  if (allTokensPrefixMatch(qTokens, primaryWords)) return 75;
  if (allTokensPrefixMatch(qTokens, allWords)) return 70;
  if (
    nameNorm.includes(qNorm) ||
    slugNorm.includes(qNorm) ||
    (shortNorm && shortNorm.includes(qNorm))
  ) {
    return 60;
  }
  if (originNorm.includes(qNorm) || farmerNorm.includes(qNorm)) return 45;
  if (allTokensFuzzyMatch(qTokens, allWords)) return 30;
  return 0;
}

function buildSearchVocab(products: MarketplaceProduct[]): Map<string, VocabEntry> {
  const vocab = new Map<string, VocabEntry>();
  const add = (raw: string, isPrimary: boolean) => {
    for (const w of normalizeSearchText(raw).split(" ")) {
      if (w.length < 3) continue;
      const cur = vocab.get(w);
      if (cur) {
        cur.freq += 1;
        if (isPrimary) cur.isPrimary = true;
      } else {
        vocab.set(w, { freq: 1, isPrimary });
      }
    }
  };
  for (const p of products) {
    add(p.name, true);
    add(p.slug || "", true);
    add(p.short || "", true);
    add(p.origin, false);
    add(p.farmerName, false);
  }
  return vocab;
}

function suggestQuery(
  qNorm: string,
  qTokens: string[],
  vocab: Map<string, VocabEntry>
): string | null {
  let changed = false;
  const suggested = qTokens.map((tok) => {
    if (tok.length < 3 || vocab.has(tok)) return tok;

    // 1. Prefer prefix completion (e.g. "bera" -> "beras").
    let best = "";
    let bestEntry: VocabEntry | null = null;
    for (const [w, e] of vocab) {
      if (w === tok || !w.startsWith(tok)) continue;
      const better =
        !bestEntry ||
        (e.isPrimary && !bestEntry.isPrimary) ||
        (e.isPrimary === bestEntry.isPrimary && w.length < best.length) ||
        (e.isPrimary === bestEntry.isPrimary && w.length === best.length && e.freq > bestEntry.freq);
      if (better) {
        best = w;
        bestEntry = e;
      }
    }

    // 2. Fallback to Damerau-Levenshtein typo correction (e.g. "brras" -> "beras").
    if (!best) {
      const maxDist = tok.length >= 5 ? 2 : 1;
      let bestDist = maxDist + 1;
      for (const [w, e] of vocab) {
        const d = damerauLevenshtein(tok, w);
        if (d <= 0 || d > maxDist) continue;
        if (tok.length <= 4 && d > 1 && tok[0] !== w[0]) continue;
        if (tok.length === 5 && d === 2 && tok[0] !== w[0]) continue;
        const better =
          !bestEntry ||
          d < bestDist ||
          (d === bestDist && e.isPrimary && !bestEntry.isPrimary) ||
          (d === bestDist && e.isPrimary === bestEntry.isPrimary && e.freq > bestEntry.freq);
        if (better) {
          best = w;
          bestEntry = e;
          bestDist = d;
        }
      }
    }

    if (best) {
      changed = true;
      return best;
    }
    return tok;
  });

  if (!changed) return null;
  const joined = suggested.join(" ");
  return joined === qNorm ? null : joined;
}

export function searchProducts(
  products: MarketplaceProduct[],
  filters: ProductFilterState
): { items: MarketplaceProduct[]; suggestion: string | null } {
  const qNorm = normalizeSearchText(filters.query);
  const qTokens = qNorm ? qNorm.split(" ") : [];

  const matches: Array<{ product: MarketplaceProduct; score: number }> = [];
  for (const p of products) {
    if (filters.fCat !== "ALL" && p.cat !== filters.fCat) continue;
    if (
      filters.fGrade !== "ALL" &&
      (p.qualityGrade || "GRADE_A") !== filters.fGrade
    ) {
      continue;
    }
    if (filters.fHarvest !== "ALL" && p.harvestKey !== filters.fHarvest) continue;
    if (filters.fPrice === "UNDER15" && p.price >= 15000) continue;
    if (filters.fPrice === "MID15_25" && (p.price < 15000 || p.price > 25000)) {
      continue;
    }
    if (filters.fPrice === "OVER25" && p.price <= 25000) continue;
    if (p.distKm > filters.fDist) continue;

    if (!qNorm) {
      matches.push({ product: p, score: 0 });
      continue;
    }
    const score = scoreProduct(p, qNorm, qTokens);
    if (score > 0) matches.push({ product: p, score });
  }

  if (filters.fSort === "CHEAPEST") {
    matches.sort((a, b) => a.product.price - b.product.price);
  } else if (filters.fSort === "NEAREST") {
    matches.sort((a, b) => a.product.distKm - b.product.distKm);
  } else if (qNorm) {
    matches.sort((a, b) => b.score - a.score);
  }

  const suggestion =
    qTokens.length > 0 ? suggestQuery(qNorm, qTokens, buildSearchVocab(products)) : null;

  return {
    items: matches.map((m) => m.product),
    suggestion,
  };
}

export function filterProducts(
  products: MarketplaceProduct[],
  filters: ProductFilterState
): MarketplaceProduct[] {
  return searchProducts(products, filters).items;
}

export function countActiveFilters(filters: ProductFilterState): number {
  let c = 0;
  if (filters.fCat !== "ALL") c++;
  if (filters.fGrade !== "ALL") c++;
  if (filters.fHarvest !== "ALL") c++;
  if (filters.fPrice !== "ALL") c++;
  if (filters.fDist !== 30) c++;
  if (filters.fSort !== "RELEVANCE") c++;
  return c;
}
