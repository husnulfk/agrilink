export const STAGE_SIZE = 288;
export const CROP_SIZE = 224;
export const OUTPUT_SIZE = 360;
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3.5;

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function computeBaseScale(nat: { w: number; h: number } | null, rot: number): number {
  if (!nat || nat.w <= 0 || nat.h <= 0) return 1;
  const swapped = Math.abs(rot) % 180 === 90;
  return Math.max(CROP_SIZE / (swapped ? nat.h : nat.w), CROP_SIZE / (swapped ? nat.w : nat.h));
}

export function clampCropOffset(
  nextX: number,
  nextY: number,
  nextZoom: number,
  nextRot: number,
  nat: { w: number; h: number } | null
): { x: number; y: number } {
  if (!nat) return { x: 0, y: 0 };
  const swapped = Math.abs(nextRot) % 180 === 90;
  const base = computeBaseScale(nat, nextRot);
  const maxX = Math.max(0, ((swapped ? nat.h : nat.w) * base * nextZoom - CROP_SIZE) / 2);
  const maxY = Math.max(0, ((swapped ? nat.w : nat.h) * base * nextZoom - CROP_SIZE) / 2);
  return { x: clamp(nextX, -maxX, maxX), y: clamp(nextY, -maxY, maxY) };
}
