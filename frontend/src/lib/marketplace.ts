import type { Commodity, LatestBenchmarkSummary, QualityGrade } from "@/types/api";

export type CategoryFilter = "ALL" | "CABAI" | "SAYUR" | "UMBI";
export type HarvestFilter = "ALL" | "TODAY" | "TOMORROW" | "NEXT3";
export type PriceRangeFilter = "ALL" | "UNDER15" | "MID15_25" | "OVER25";
export type SortOption = "RELEVANCE" | "CHEAPEST" | "NEAREST";

export interface ProductFilterState {
  query: string;
  fCat: CategoryFilter;
  fHarvest: HarvestFilter;
  fPrice: PriceRangeFilter;
  fDist: number;
  fSort: SortOption;
}

export const DEFAULT_FILTERS: ProductFilterState = {
  query: "",
  fCat: "ALL",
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
    img: "/images/farmer-portrait.jpg",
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
    img: "/images/hero-lembang.jpg",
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
    img: "/images/aerial-plots.jpg",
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
    img: "/images/farmer-portrait.jpg",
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
    img: "/images/chili-harvest.jpg",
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
    img: "/images/tomat-merah.jpg",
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
    img: "/images/bawang-merah.jpg",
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
    img: "/images/kentang-granola.jpg",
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
    img: "/images/cabai-rawit-merah.jpg",
    bg: "#FCE6DC",
    bgDark: "#332018",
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
  if (low === "cabai_rawit" || low.includes("rawit")) {
    return "cabai_rawit_merah";
  }
  if (low.includes("tomat")) return "tomat_merah";
  if (low.includes("bawang")) return "bawang_merah";
  if (low.includes("kentang")) return "kentang";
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
          cat: slug.includes("cabai")
            ? "CABAI"
            : slug.includes("bawang") || slug.includes("kentang")
            ? "UMBI"
            : "SAYUR",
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
          img: slug.includes("rawit")
            ? "/images/cabai-rawit-merah.jpg"
            : slug.includes("cabai")
            ? "/images/chili-harvest.jpg"
            : slug.includes("tomat")
            ? "/images/tomat-merah.jpg"
            : slug.includes("bawang")
            ? "/images/bawang-merah.jpg"
            : slug.includes("kentang")
            ? "/images/kentang-granola.jpg"
            : slug.includes("kubis")
            ? "/images/kubis-hijau.jpg"
            : "/images/produce-crates.jpg",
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

export function filterProducts(
  products: MarketplaceProduct[],
  filters: ProductFilterState
): MarketplaceProduct[] {
  const q = filters.query.trim().toLowerCase();
  let res = products.filter((p) => {
    if (
      q &&
      !p.name.toLowerCase().includes(q) &&
      !p.origin.toLowerCase().includes(q) &&
      !p.farmerName.toLowerCase().includes(q)
    ) {
      return false;
    }
    if (filters.fCat !== "ALL" && p.cat !== filters.fCat) return false;
    if (filters.fHarvest !== "ALL" && p.harvestKey !== filters.fHarvest) return false;
    if (filters.fPrice === "UNDER15" && p.price >= 15000) return false;
    if (filters.fPrice === "MID15_25" && (p.price < 15000 || p.price > 25000)) {
      return false;
    }
    if (filters.fPrice === "OVER25" && p.price <= 25000) return false;
    if (p.distKm > filters.fDist) return false;
    return true;
  });

  if (filters.fSort === "CHEAPEST") {
    res = [...res].sort((a, b) => a.price - b.price);
  } else if (filters.fSort === "NEAREST") {
    res = [...res].sort((a, b) => a.distKm - b.distKm);
  }
  return res;
}

export function countActiveFilters(filters: ProductFilterState): number {
  let c = 0;
  if (filters.fCat !== "ALL") c++;
  if (filters.fHarvest !== "ALL") c++;
  if (filters.fPrice !== "ALL") c++;
  if (filters.fDist !== 30) c++;
  if (filters.fSort !== "RELEVANCE") c++;
  return c;
}
