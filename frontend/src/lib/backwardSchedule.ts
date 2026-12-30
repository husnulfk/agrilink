export interface BackwardScheduleView {
  harvestDeadlineAt: Date;
  pickupReadyAt: Date;
  arrivalAt: Date;
  transitMinutes: number;
  distanceKm: number;
}

const wibTimeFmt = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const wibDateKeyFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const wibShortDateFmt = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  day: "numeric",
  month: "short",
});

export function formatWibTime(input: string | Date): string {
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "--:--";
  return wibTimeFmt.format(d).replace(".", ":");
}

export function formatWibDayPrefix(input: string | Date, now = new Date()): string {
  const d = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return "";
  const targetKey = wibDateKeyFmt.format(d);
  const todayKey = wibDateKeyFmt.format(now);
  if (targetKey === todayKey) return "";
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  if (targetKey === wibDateKeyFmt.format(tomorrow)) return "Besok ";
  return `${wibShortDateFmt.format(d)} `;
}

export function calcLocalBackwardSchedule(
  deliverySlot: string,
  distanceKm: number,
  daysOffset = 1
): BackwardScheduleView {
  const now = new Date();
  const baseDate = new Date(now.getTime() + daysOffset * 24 * 60 * 60 * 1000);
  const ymd = wibDateKeyFmt.format(baseDate);
  const match = /(\d{1,2})[.:](\d{2})/.exec(deliverySlot || "");
  const hh = match ? match[1].padStart(2, "0") : "05";
  const mm = match ? match[2] : "00";
  const arrivalAt = new Date(`${ymd}T${hh}:${mm}:00+07:00`);

  const safeDist = Math.max(0, distanceKm || 0);
  const rawMin = (safeDist / 40) * 60;
  const transitMinutes = Math.max(30, Math.ceil(rawMin / 15) * 15);
  const pickupReadyAt = new Date(arrivalAt.getTime() - transitMinutes * 60 * 1000);
  const harvestDeadlineAt = new Date(pickupReadyAt.getTime() - 120 * 60 * 1000);

  return {
    harvestDeadlineAt,
    pickupReadyAt,
    arrivalAt,
    transitMinutes,
    distanceKm: Math.round(safeDist * 10) / 10,
  };
}
