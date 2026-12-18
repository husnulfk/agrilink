export interface ProfileOverride {
  name?: string;
  phone?: string;
  district?: string;
  regency?: string;
  addressNote?: string;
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