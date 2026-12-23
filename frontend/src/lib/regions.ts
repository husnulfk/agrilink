export interface DistrictOption {
  name: string;
  lat: number;
  lng: number;
}

export interface RegencyOption {
  regency: string;
  districts: DistrictOption[];
}

// Sorted A-Z by regency and A-Z by district name.
export const JABAR_REGIONS: RegencyOption[] = [
  {
    regency: "Kab. Bandung",
    districts: [
      { name: "Banjaran", lat: -7.0472, lng: 107.5886 },
      { name: "Ciwidey", lat: -7.0942, lng: 107.4567 },
      { name: "Pangalengan", lat: -7.1778, lng: 107.5681 },
    ],
  },
  {
    regency: "Kab. Bandung Barat",
    districts: [
      { name: "Cisarua", lat: -6.8, lng: 107.56 },
      { name: "Lembang", lat: -6.8115, lng: 107.6175 },
      { name: "Parongpong", lat: -6.805, lng: 107.585 },
    ],
  },
  {
    regency: "Kab. Bogor",
    districts: [
      { name: "Cariu", lat: -6.506, lng: 107.129 },
      { name: "Ciawi", lat: -6.6562, lng: 106.8505 },
      { name: "Dramaga", lat: -6.5569, lng: 106.7314 },
    ],
  },
  {
    regency: "Kab. Cianjur",
    districts: [
      { name: "Cipanas", lat: -6.7354, lng: 107.0392 },
      { name: "Pacet", lat: -6.7322, lng: 107.0419 },
    ],
  },
  {
    regency: "Kab. Garut",
    districts: [
      { name: "Cisurupan", lat: -7.285, lng: 107.825 },
      { name: "Samarang", lat: -7.2116, lng: 107.8294 },
    ],
  },
  {
    regency: "Kab. Majalengka",
    districts: [
      { name: "Argapura", lat: -6.8902, lng: 108.3186 },
      { name: "Majalengka", lat: -6.8364, lng: 108.2275 },
    ],
  },
  {
    regency: "Kota Bandung",
    districts: [
      { name: "Bandung Wetan", lat: -6.9039, lng: 107.6186 },
      { name: "Coblong", lat: -6.8915, lng: 107.6107 },
      { name: "Sukasari", lat: -6.8632, lng: 107.5897 },
    ],
  },
  {
    regency: "Kota Bogor",
    districts: [
      { name: "Bogor Tengah", lat: -6.5892, lng: 106.8065 },
      { name: "Sukasari", lat: -6.6156, lng: 106.8116 },
    ],
  },
];

export function normalizeRegency(raw?: string): string {
  const clean = (raw || "").trim();
  if (!clean) return "Kab. Bandung Barat";
  const standardized = clean.replace(/^Kabupaten\s+/i, "Kab. ");
  const exact = JABAR_REGIONS.find(
    (r) => r.regency.toLowerCase() === standardized.toLowerCase()
  );
  if (exact) return exact.regency;
  if (standardized.toLowerCase() === "majalengka") return "Kab. Majalengka";
  return standardized;
}

export function getDistrictsForRegency(regency: string): DistrictOption[] {
  const norm = normalizeRegency(regency);
  const found = JABAR_REGIONS.find((r) => r.regency === norm);
  const list = found ? found.districts : JABAR_REGIONS[0].districts;
  return [...list].sort((a, b) => a.name.localeCompare(b.name, "id"));
}

export function findDistrictCoords(
  regency: string,
  district: string
): { lat: number; lng: number } {
  const norm = normalizeRegency(regency);
  const foundReg = JABAR_REGIONS.find((r) => r.regency === norm);
  const foundDist = foundReg?.districts.find(
    (d) => d.name.toLowerCase() === district.trim().toLowerCase()
  );
  if (foundDist) return { lat: foundDist.lat, lng: foundDist.lng };
  if (foundReg && foundReg.districts.length > 0) {
    return { lat: foundReg.districts[0].lat, lng: foundReg.districts[0].lng };
  }
  return { lat: -6.8115, lng: 107.6175 };
}

export function findNearestJabarRegion(
  lat: number,
  lng: number
): { regency: string; district: string; lat: number; lng: number } {
  let best = {
    regency: JABAR_REGIONS[1].regency,
    district: JABAR_REGIONS[1].districts[1].name,
    lat: JABAR_REGIONS[1].districts[1].lat,
    lng: JABAR_REGIONS[1].districts[1].lng,
  };
  let bestDist = Number.POSITIVE_INFINITY;
  for (const reg of JABAR_REGIONS) {
    for (const d of reg.districts) {
      const dLat = d.lat - lat;
      const dLng = d.lng - lng;
      const dist = dLat * dLat + dLng * dLng;
      if (dist < bestDist) {
        bestDist = dist;
        best = { regency: reg.regency, district: d.name, lat: d.lat, lng: d.lng };
      }
    }
  }
  return best;
}
