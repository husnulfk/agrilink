export interface ProfileOverride {
  name?: string;
  phone?: string;
  district?: string;
  regency?: string;
  addressNote?: string;
  receivingWindow?: string;
  avatarUrl?: string;
  updatedAt?: string;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  category: "PROFIL" | "KEAMANAN" | "TRANSAKSI" | "STOK";
  title: string;
  detail: string;
}

const PROFILE_PREFIX = "agrilink_profile_override_";
const LOG_PREFIX = "agrilink_activity_logs_";
const STOCK_PHOTO_PREFIX = "agrilink_stock_photo_";
const AVATAR_PREFIX = "agrilink_user_avatar_";

export function getProfileOverride(userId: string): ProfileOverride | null {
  if (typeof window === "undefined" || !userId) return null;
  try {
    const raw = localStorage.getItem(`${PROFILE_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as ProfileOverride) : null;
  } catch {
    return null;
  }
}

export function saveProfileOverride(userId: string, data: ProfileOverride): void {
  if (typeof window === "undefined" || !userId) return;
  const payload: ProfileOverride = {
    ...getProfileOverride(userId),
    ...data,
    updatedAt: new Date().toISOString(),
  };
  localStorage.setItem(`${PROFILE_PREFIX}${userId}`, JSON.stringify(payload));
  window.dispatchEvent(new Event("agrilink-profile-updated"));
}

export function getActivityLogs(userId: string): ActivityLogEntry[] {
  if (typeof window === "undefined" || !userId) return [];
  try {
    const raw = localStorage.getItem(`${LOG_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as ActivityLogEntry[]) : [];
  } catch {
    return [];
  }
}

export function addActivityLog(
  userId: string,
  category: ActivityLogEntry["category"],
  title: string,
  detail: string
): ActivityLogEntry[] {
  if (typeof window === "undefined" || !userId) return [];
  const existing = getActivityLogs(userId);
  const entry: ActivityLogEntry = {
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    category,
    title,
    detail,
  };
  const next = [entry, ...existing].slice(0, 100);
  localStorage.setItem(`${LOG_PREFIX}${userId}`, JSON.stringify(next));
  return next;
}

export function saveStockPhotoLocal(stockId: string, dataUrl: string): void {
  if (typeof window === "undefined" || !stockId || !dataUrl) return;
  try {
    localStorage.setItem(`${STOCK_PHOTO_PREFIX}${stockId}`, dataUrl);
  } catch {
    // Ignore storage quota errors on device
  }
}

export function getStockPhotoLocal(stockId: string): string | null {
  if (typeof window === "undefined" || !stockId) return null;
  try {
    return localStorage.getItem(`${STOCK_PHOTO_PREFIX}${stockId}`);
  } catch {
    return null;
  }
}

export function getUserAvatar(userId?: string | null): string | null {
  if (typeof window === "undefined" || !userId) return null;
  try {
    return (
      localStorage.getItem(`${AVATAR_PREFIX}${userId}`) ||
      getProfileOverride(userId)?.avatarUrl ||
      null
    );
  } catch {
    return null;
  }
}

export function saveUserAvatar(userId: string, dataUrl: string): void {
  if (typeof window === "undefined" || !userId || !dataUrl) return;
  try {
    localStorage.setItem(`${AVATAR_PREFIX}${userId}`, dataUrl);
    window.dispatchEvent(new Event("agrilink-profile-updated"));
  } catch {
    throw new Error("Penyimpanan browser penuh. Pilih foto berukuran lebih kecil.");
  }
}

export function removeUserAvatar(userId: string): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    localStorage.removeItem(`${AVATAR_PREFIX}${userId}`);
    const existing = getProfileOverride(userId);
    if (existing?.avatarUrl) {
      const rest = { ...existing };
      delete rest.avatarUrl;
      localStorage.setItem(`${PROFILE_PREFIX}${userId}`, JSON.stringify(rest));
    }
    window.dispatchEvent(new Event("agrilink-profile-updated"));
  } catch {
    // Ignore storage errors
  }
}

export interface CompressedImageResult {
  blob: Blob;
  dataUrl: string;
  filename: string;
  sizeBytes: number;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca hasil kompresi gambar."));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
}

async function compressImageCore(
  file: File,
  opts: {
    maxDim: number;
    square: boolean;
    maxBytes: number;
    initialQuality: number;
    baseName: string;
  }
): Promise<CompressedImageResult> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Pilih file gambar berformat JPG, PNG, atau WebP.");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Ukuran file awal maksimal 10 MB.");
  }

  const rawDataUrl = await blobToDataUrl(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new window.Image();
    el.onerror = () => reject(new Error("File gambar tidak valid."));
    el.onload = () => resolve(el);
    el.src = rawDataUrl;
  });

  const canvas = document.createElement("canvas");
  if (opts.square) {
    const minSide = Math.min(img.width, img.height);
    const sx = Math.floor((img.width - minSide) / 2);
    const sy = Math.floor((img.height - minSide) / 2);
    canvas.width = opts.maxDim;
    canvas.height = opts.maxDim;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Browser tidak mendukung pemrosesan gambar.");
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, opts.maxDim, opts.maxDim);
  } else {
    const scale = Math.min(1, opts.maxDim / Math.max(img.width, img.height));
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Browser tidak mendukung pemrosesan gambar.");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  }

  // Prefer WebP for best compression (~10-25 KB avatar, ~40-80 KB evidence); fall back to JPEG
  let mime = "image/webp";
  let ext = "webp";
  let quality = opts.initialQuality;
  let blob = await canvasToBlob(canvas, mime, quality);
  if (!blob || blob.type !== "image/webp") {
    mime = "image/jpeg";
    ext = "jpg";
    blob = await canvasToBlob(canvas, mime, quality);
  }

  // Progressively step down quality if still above target maxBytes
  while (blob && blob.size > opts.maxBytes && quality > 0.42) {
    quality = Number((quality - 0.1).toFixed(2));
    blob = await canvasToBlob(canvas, mime, quality);
  }

  if (!blob) {
    throw new Error("Gagal mengompresi gambar.");
  }
  if (blob.size > opts.maxBytes) {
    throw new Error(
      `Ukuran gambar setelah kompresi masih di atas ${Math.round(opts.maxBytes / 1024)} KB.`
    );
  }

  const dataUrl = await blobToDataUrl(blob);
  return {
    blob,
    dataUrl,
    filename: `${opts.baseName}.${ext}`,
    sizeBytes: blob.size,
  };
}

/** Compresses a pre-cropped square HTMLCanvasElement to a WebP/JPEG avatar strictly under 300 KB. */
export async function compressCanvasToAvatarBlob(
  canvas: HTMLCanvasElement,
  maxBytes = 300 * 1024,
  initialQuality = 0.86
): Promise<CompressedImageResult> {
  let mime = "image/webp";
  let ext = "webp";
  let quality = initialQuality;
  let blob = await canvasToBlob(canvas, mime, quality);
  if (!blob || blob.type !== "image/webp") {
    mime = "image/jpeg";
    ext = "jpg";
    blob = await canvasToBlob(canvas, mime, quality);
  }

  while (blob && blob.size > maxBytes && quality > 0.42) {
    quality = Number((quality - 0.08).toFixed(2));
    blob = await canvasToBlob(canvas, mime, quality);
  }

  if (!blob) {
    throw new Error("Gagal mengompresi hasil crop gambar.");
  }
  if (blob.size > maxBytes) {
    throw new Error(
      `Ukuran gambar setelah crop masih di atas ${Math.round(maxBytes / 1024)} KB.`
    );
  }

  const dataUrl = await blobToDataUrl(blob);
  return {
    blob,
    dataUrl,
    filename: `avatar.${ext}`,
    sizeBytes: blob.size,
  };
}

/** Compresses a user profile avatar to a 320x320 square WebP/JPEG strictly under 300 KB. */
export function compressAvatarBlob(file: File): Promise<CompressedImageResult> {
  return compressImageCore(file, {
    maxDim: 320,
    square: true,
    maxBytes: 300 * 1024,
    initialQuality: 0.8,
    baseName: "avatar",
  });
}

/** Compresses handover/complaint/stock evidence photos to max 800px WebP/JPEG strictly under 900 KB. */
export function compressEvidenceBlob(file: File): Promise<CompressedImageResult> {
  return compressImageCore(file, {
    maxDim: 800,
    square: false,
    maxBytes: 900 * 1024,
    initialQuality: 0.78,
    baseName: "evidence",
  });
}

export async function compressAvatarFile(file: File): Promise<string> {
  const res = await compressAvatarBlob(file);
  return res.dataUrl;
}
