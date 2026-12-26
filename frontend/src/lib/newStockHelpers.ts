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
  { commodity_id: "cmd_28", commodity_slug: "tembakau_garut", display_name: "Tembakau Rajangan Garut", category: "PERKEBUNAN", shelf_life_room_temp_days: 120, shelf_life_ventilated_shade_days: 180, shelf_life_cold_storage_days: 365 },
];

export const REF_PRICES: Record<string, number> = {
  beras_medium_jabar: 12200, gabah_kering_giling: 6800, jagung_manis: 7500, ubi_cilembu: 11500,
  cabai_merah_keriting: 22500, cabai_merah_besar: 25000, cabai_rawit_merah: 35000,
  kubis_hijau: 6500, bawang_daun: 11000, sawi_petsai: 6000, tomat_merah: 9500,
  wortel_lembang: 8500, ketimun_segar: 6500, bawang_merah: 28000, kentang: 13000,
  jahe_merah: 26000, kunyit_segar: 13000, pisang_ambon: 9000, jeruk_siam_garut: 16000,
  pepaya_california: 8000, mangga_gedong_gincu: 24000, alpukat_mentega: 22000, manggis_tasik: 28000,
  kopi_arabika_jabar: 78000, teh_hijau_preanger: 42000, kelapa_tua_jabar: 5500, tebu_cirebon: 4500,
  tembakau_garut: 68000,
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
