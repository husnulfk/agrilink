import type { Commodity } from "@/types/api";

export const FALLBACK_COMMODITIES: Commodity[] = [
  { commodity_id: "cmd_07", commodity_slug: "beras_medium_jabar", display_name: "Beras Medium Jabar", category: "PANGAN", shelf_life_room_temp_days: 60, shelf_life_ventilated_shade_days: 90, shelf_life_cold_storage_days: 120 },
  { commodity_id: "cmd_08", commodity_slug: "gabah_kering_giling", display_name: "Padi Gabah Kering Giling", category: "PANGAN", shelf_life_room_temp_days: 90, shelf_life_ventilated_shade_days: 120, shelf_life_cold_storage_days: 180 },
  { commodity_id: "cmd_18", commodity_slug: "jagung_manis", display_name: "Jagung Manis Jabar", category: "PALAWIJA", shelf_life_room_temp_days: 4, shelf_life_ventilated_shade_days: 7, shelf_life_cold_storage_days: 12 },
  { commodity_id: "cmd_19", commodity_slug: "ubi_cilembu", display_name: "Ubi Cilembu Sumedang", category: "PALAWIJA", shelf_life_room_temp_days: 14, shelf_life_ventilated_shade_days: 25, shelf_life_cold_storage_days: 35 },
  { commodity_id: "cmd_01", commodity_slug: "cabai_merah_keriting", display_name: "Cabai Merah Keriting", category: "CABAI", shelf_life_room_temp_days: 4, shelf_life_ventilated_shade_days: 7, shelf_life_cold_storage_days: 10 },
  { commodity_id: "cmd_09", commodity_slug: "cabai_merah_besar", display_name: "Cabai Merah Besar", category: "CABAI", shelf_life_room_temp_days: 4, shelf_life_ventilated_shade_days: 7, shelf_life_cold_storage_days: 10 },
  { commodity_id: "cmd_02", commodity_slug: "cabai_rawit_merah", display_name: "Cabai Rawit Merah", category: "CABAI", shelf_life_room_temp_days: 4, shelf_life_ventilated_shade_days: 7, shelf_life_cold_storage_days: 10 },
  { commodity_id: "cmd_06", commodity_slug: "kubis_hijau", display_name: "Kubis Hijau Segar", category: "SAYUR_DAUN", shelf_life_room_temp_days: 5, shelf_life_ventilated_shade_days: 8, shelf_life_cold_storage_days: 12 },
  { commodity_id: "cmd_10", commodity_slug: "bawang_daun", display_name: "Bawang Daun Segar", category: "SAYUR_DAUN", shelf_life_room_temp_days: 3, shelf_life_ventilated_shade_days: 6, shelf_life_cold_storage_days: 10 },
  { commodity_id: "cmd_20", commodity_slug: "sawi_petsai", display_name: "Petsai / Sawi Putih", category: "SAYUR_DAUN", shelf_life_room_temp_days: 3, shelf_life_ventilated_shade_days: 6, shelf_life_cold_storage_days: 10 },
  { commodity_id: "cmd_03", commodity_slug: "tomat_merah", display_name: "Tomat Merah", category: "SAYUR", shelf_life_room_temp_days: 5, shelf_life_ventilated_shade_days: 8, shelf_life_cold_storage_days: 12 },
  { commodity_id: "cmd_11", commodity_slug: "wortel_lembang", display_name: "Wortel Lembang", category: "SAYUR", shelf_life_room_temp_days: 7, shelf_life_ventilated_shade_days: 14, shelf_life_cold_storage_days: 21 },
  { commodity_id: "cmd_21", commodity_slug: "ketimun_segar", display_name: "Ketimun Segar", category: "SAYUR", shelf_life_room_temp_days: 5, shelf_life_ventilated_shade_days: 9, shelf_life_cold_storage_days: 14 },
  { commodity_id: "cmd_04", commodity_slug: "bawang_merah", display_name: "Bawang Merah", category: "UMBI", shelf_life_room_temp_days: 14, shelf_life_ventilated_shade_days: 21, shelf_life_cold_storage_days: 30 },
  { commodity_id: "cmd_05", commodity_slug: "kentang", display_name: "Kentang", category: "UMBI", shelf_life_room_temp_days: 14, shelf_life_ventilated_shade_days: 21, shelf_life_cold_storage_days: 30 },
  { commodity_id: "cmd_22", commodity_slug: "jahe_merah", display_name: "Jahe Merah Jabar", category: "REMPAH", shelf_life_room_temp_days: 21, shelf_life_ventilated_shade_days: 35, shelf_life_cold_storage_days: 60 },
  { commodity_id: "cmd_23", commodity_slug: "kunyit_segar", display_name: "Kunyit Segar", category: "REMPAH", shelf_life_room_temp_days: 21, shelf_life_ventilated_shade_days: 35, shelf_life_cold_storage_days: 60 },
  { commodity_id: "cmd_12", commodity_slug: "pisang_ambon", display_name: "Pisang Ambon Jabar", category: "BUAH", shelf_life_room_temp_days: 5, shelf_life_ventilated_shade_days: 8, shelf_life_cold_storage_days: 12 },
  { commodity_id: "cmd_24", commodity_slug: "jeruk_siam_garut", display_name: "Jeruk Siam Garut", category: "BUAH", shelf_life_room_temp_days: 7, shelf_life_ventilated_shade_days: 14, shelf_life_cold_storage_days: 21 },
  { commodity_id: "cmd_25", commodity_slug: "pepaya_california", display_name: "Pepaya California", category: "BUAH", shelf_life_room_temp_days: 4, shelf_life_ventilated_shade_days: 7, shelf_life_cold_storage_days: 12 },
  { commodity_id: "cmd_13", commodity_slug: "mangga_gedong_gincu", display_name: "Mangga Gedong Gincu", category: "BUAH_MUSIM", shelf_life_room_temp_days: 5, shelf_life_ventilated_shade_days: 9, shelf_life_cold_storage_days: 14 },
  { commodity_id: "cmd_14", commodity_slug: "alpukat_mentega", display_name: "Alpukat Mentega Garut", category: "BUAH_MUSIM", shelf_life_room_temp_days: 5, shelf_life_ventilated_shade_days: 8, shelf_life_cold_storage_days: 14 },
  { commodity_id: "cmd_26", commodity_slug: "manggis_tasik", display_name: "Manggis Tasikmalaya", category: "BUAH_MUSIM", shelf_life_room_temp_days: 5, shelf_life_ventilated_shade_days: 9, shelf_life_cold_storage_days: 14 },
  { commodity_id: "cmd_15", commodity_slug: "kopi_arabika_jabar", display_name: "Kopi Arabika Java Preanger", category: "KOPI_TEH", shelf_life_room_temp_days: 90, shelf_life_ventilated_shade_days: 180, shelf_life_cold_storage_days: 270 },
  { commodity_id: "cmd_16", commodity_slug: "teh_hijau_preanger", display_name: "Teh Hijau Preanger", category: "KOPI_TEH", shelf_life_room_temp_days: 90, shelf_life_ventilated_shade_days: 180, shelf_life_cold_storage_days: 270 },
  { commodity_id: "cmd_17", commodity_slug: "kelapa_tua_jabar", display_name: "Kelapa Tua Segar", category: "KELAPA_GULA", shelf_life_room_temp_days: 21, shelf_life_ventilated_shade_days: 35, shelf_life_cold_storage_days: 60 },
  { commodity_id: "cmd_27", commodity_slug: "tebu_cirebon", display_name: "Tebu Segar Cirebon", category: "KELAPA_GULA", shelf_life_room_temp_days: 7, shelf_life_ventilated_shade_days: 14, shelf_life_cold_storage_days: 21 },
  { commodity_id: "cmd_34", commodity_slug: "kedelai_lokal", display_name: "Kedelai Kuning Lokal Jabar", category: "KACANG_BIJI", shelf_life_room_temp_days: 90, shelf_life_ventilated_shade_days: 150, shelf_life_cold_storage_days: 240 },
  { commodity_id: "cmd_49", commodity_slug: "bawang_putih", display_name: "Bawang Putih Kating & Honan", category: "UMBI", shelf_life_room_temp_days: 30, shelf_life_ventilated_shade_days: 60, shelf_life_cold_storage_days: 90 },
  { commodity_id: "cmd_51", commodity_slug: "lengkuas_segar", display_name: "Lengkuas / Laja Segar Sukabumi", category: "REMPAH", shelf_life_room_temp_days: 14, shelf_life_ventilated_shade_days: 28, shelf_life_cold_storage_days: 45 },
  { commodity_id: "cmd_57", commodity_slug: "serai_segar", display_name: "Serai / Sereh Wangi Batang", category: "BUMBU_DAUN", shelf_life_room_temp_days: 5, shelf_life_ventilated_shade_days: 10, shelf_life_cold_storage_days: 18 },
  { commodity_id: "cmd_58", commodity_slug: "daun_jeruk_purut", display_name: "Daun Jeruk Purut Segar", category: "BUMBU_DAUN", shelf_life_room_temp_days: 4, shelf_life_ventilated_shade_days: 8, shelf_life_cold_storage_days: 16 },
  { commodity_id: "cmd_63", commodity_slug: "jamur_tiram_lembang", display_name: "Jamur Tiram Putih Lembang", category: "JAMUR", shelf_life_room_temp_days: 2, shelf_life_ventilated_shade_days: 4, shelf_life_cold_storage_days: 8 },
  { commodity_id: "cmd_72", commodity_slug: "daging_sapi_lokal", display_name: "Daging Sapi Lokal Segar (Paha/Rendang)", category: "DAGING_UNGGAS", shelf_life_room_temp_days: 1, shelf_life_ventilated_shade_days: 2, shelf_life_cold_storage_days: 14 },
  { commodity_id: "cmd_74", commodity_slug: "ayam_broiler_karkas", display_name: "Ayam Broiler Karkas Bersih Halal", category: "DAGING_UNGGAS", shelf_life_room_temp_days: 1, shelf_life_ventilated_shade_days: 2, shelf_life_cold_storage_days: 10 },
  { commodity_id: "cmd_77", commodity_slug: "telur_ayam_ras", display_name: "Telur Ayam Ras Segar Tray", category: "TELUR_SUSU", shelf_life_room_temp_days: 10, shelf_life_ventilated_shade_days: 18, shelf_life_cold_storage_days: 30 },
  { commodity_id: "cmd_80", commodity_slug: "susu_murni_pangalengan", display_name: "Susu Sapi Murni Pangalengan (Liter/Kg)", category: "TELUR_SUSU", shelf_life_room_temp_days: 1, shelf_life_ventilated_shade_days: 2, shelf_life_cold_storage_days: 7 },
  { commodity_id: "cmd_81", commodity_slug: "ikan_nila_cirata", display_name: "Ikan Nila Merah Segar Cirata", category: "IKAN_TAWAR", shelf_life_room_temp_days: 1, shelf_life_ventilated_shade_days: 2, shelf_life_cold_storage_days: 10 },
  { commodity_id: "cmd_83", commodity_slug: "ikan_lele_sangkuriang", display_name: "Ikan Lele Sangkuriang Konsumsi", category: "IKAN_TAWAR", shelf_life_room_temp_days: 1, shelf_life_ventilated_shade_days: 2, shelf_life_cold_storage_days: 10 },
  { commodity_id: "cmd_86", commodity_slug: "udang_vaname_pantura", display_name: "Udang Vaname Segar Pantura", category: "HASIL_LAUT", shelf_life_room_temp_days: 1, shelf_life_ventilated_shade_days: 2, shelf_life_cold_storage_days: 14 },
  { commodity_id: "cmd_91", commodity_slug: "tahu_cibuntu_bandung", display_name: "Tahu Putih & Kuning Cibuntu Bandung", category: "TAHU_TEMPE", shelf_life_room_temp_days: 2, shelf_life_ventilated_shade_days: 3, shelf_life_cold_storage_days: 7 },
  { commodity_id: "cmd_93", commodity_slug: "tempe_kedelai_lokal", display_name: "Tempe Kedelai Lokal Papan / Daun", category: "TAHU_TEMPE", shelf_life_room_temp_days: 3, shelf_life_ventilated_shade_days: 4, shelf_life_cold_storage_days: 8 },
  { commodity_id: "cmd_96", commodity_slug: "santan_kelapa_segar", display_name: "Santan Kelapa Kental Segar (Liter/Kg)", category: "OLAHAN_DAPUR", shelf_life_room_temp_days: 1, shelf_life_ventilated_shade_days: 2, shelf_life_cold_storage_days: 7 },
  { commodity_id: "cmd_102", commodity_slug: "gula_aren_cianjur", display_name: "Gula Aren / Kawung Murni Cianjur", category: "KELAPA_GULA", shelf_life_room_temp_days: 90, shelf_life_ventilated_shade_days: 150, shelf_life_cold_storage_days: 240 },
];

export const REF_PRICES: Record<string, number> = {
  beras_medium_jabar: 12200, beras_pandan_wangi: 15500, beras_merah_organik: 17000, beras_ketan_putih: 16000, gabah_kering_giling: 6800,
  jagung_manis: 7500, ubi_cilembu: 11500, singkong_manggu: 4200, talas_bogor: 9500,
  kedelai_lokal: 11200, kacang_tanah: 26500, kacang_hijau: 22000, kemiri_kupas: 44000,
  cabai_merah_keriting: 22500, cabai_merah_besar: 25000, cabai_rawit_merah: 35000, cabai_rawit_hijau: 26000, cabai_hijau_besar: 17500,
  kubis_hijau: 6500, bawang_daun: 11000, sawi_petsai: 6000, pakcoy_lembang: 9500, bayam_hijau: 7500, kangkung_segar: 6800, selada_lembang: 13000,
  tomat_merah: 9500, wortel_lembang: 8500, ketimun_segar: 6500, buncis_lembang: 12000, kacang_panjang: 10500, terong_ungu: 8000, labu_siam: 6000, brokoli_lembang: 18500,
  bawang_merah: 28000, bawang_putih: 33000, bawang_bombay: 26000, kentang: 13000,
  jahe_merah: 26000, kunyit_segar: 13000, lengkuas_segar: 11000, kencur_segar: 28000, lada_putih: 125000, cengkeh_kering: 118000, pala_utuh: 92000, kayu_manis: 64000,
  serai_segar: 8500, daun_jeruk_purut: 24000, daun_salam: 12000, daun_kemangi: 16000, daun_pandan: 11000, seledri_lembang: 18000,
  jamur_tiram_lembang: 16500, jamur_kuping: 22000, jamur_merang_karawang: 32000, jamur_kancing: 36000,
  pisang_ambon: 9000, pisang_kepok: 10500, jeruk_siam_garut: 16000, jeruk_nipis: 15000, pepaya_california: 8000, nanas_subang: 9000,
  mangga_gedong_gincu: 24000, alpukat_mentega: 22000, manggis_tasik: 28000, stroberi_ciwidey: 42000, salak_lokal: 11500,
  daging_sapi_lokal: 118000, tetelan_sapi: 74000, ayam_broiler_karkas: 32500, ayam_kampung: 64000, daging_domba_garut: 122000,
  telur_ayam_ras: 26500, telur_ayam_kampung: 46000, telur_bebek_indramayu: 34000, susu_murni_pangalengan: 10500,
  ikan_nila_cirata: 27500, ikan_mas_segar: 29000, ikan_lele_sangkuriang: 21500, ikan_gurame: 44000, ikan_patin: 23000,
  udang_vaname_pantura: 68000, ikan_bandeng: 28000, ikan_kembung: 34000, cumi_segar: 64000, ikan_asin_jambal: 86000,
  tahu_cibuntu_bandung: 13500, tahu_sumedang_mentah: 14500, tempe_kedelai_lokal: 15000, oncom_bandung: 12000, tauge_segar: 10500,
  santan_kelapa_segar: 19000, tepung_tapioka_garut: 13500, asam_jawa: 24000, terasi_udang_cirebon: 52000, kerupuk_mentah_ikan: 26000,
  kelapa_tua_jabar: 5500, kelapa_parut_segar: 11500, gula_aren_cianjur: 26000, gula_merah_kelapa: 19500, tebu_cirebon: 4500, madu_hutan_priangan: 95000,
  kopi_arabika_jabar: 78000, kopi_robusta_jabar: 54000, teh_hijau_preanger: 42000, kakao_priangan: 58000,
};

export type HarvestUnit = "KG" | "KARUNG" | "KUINTAL";

export const UNIT_CONFIG: Record<HarvestUnit, { label: string; factorKg: number; presets: number[] }> = {
  KG: { label: "Kg", factorKg: 1, presets: [50, 100, 150, 200] },
  KARUNG: { label: "Karung (50 kg)", factorKg: 50, presets: [1, 2, 3, 5] },
  KUINTAL: { label: "Kuintal (100 kg)", factorKg: 100, presets: [1, 2, 3, 5] },
};

export async function compressImageFile(file: File): Promise<{ dataUrl: string; sizeKb: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca foto."));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("Format gambar tidak didukung."));
      img.onload = () => {
        const maxSide = 800;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Perangkat gagal memproses foto."));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.72);
        const approxBytes = Math.round((dataUrl.length * 3) / 4);
        resolve({ dataUrl, sizeKb: Math.max(1, Math.round(approxBytes / 1024)) });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
