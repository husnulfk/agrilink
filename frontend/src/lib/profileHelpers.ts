import type { CompressedImageResult } from "@/lib/activity";

export const RECEIVING_WINDOWS = [
  "05.00 - 07.00 WIB",
  "08.00 - 10.00 WIB",
  "14.00 - 16.00 WIB",
];

export interface FAQDisplay {
  q: string;
  a: string;
}

export interface ProfileSnapshot {
  name: string;
  phone: string;
  regency: string;
  district: string;
  receivingWindow: string;
  defaultAddress: string;
  defaultNote: string;
}

export interface FarmSnapshot {
  bio: string;
  harvestWindow: string;
  facility: string;
}

export type PendingAvatarChange =
  | { action: "upload"; result: CompressedImageResult }
  | { action: "delete" }
  | null;

export function hasProfileFieldDiff(
  saved: ProfileSnapshot | null,
  current: ProfileSnapshot,
  isBuyer: boolean
): boolean {
  if (!saved) return false;
  if (current.name.trim() !== saved.name) return true;
  if (current.phone.trim() !== saved.phone) return true;
  if (current.regency !== saved.regency) return true;
  if (current.district !== saved.district) return true;
  if (current.receivingWindow !== saved.receivingWindow) return true;
  if (isBuyer) {
    if (current.defaultAddress.trim() !== saved.defaultAddress) return true;
    if (current.defaultNote.trim() !== saved.defaultNote) return true;
  }
  return false;
}

export function hasFarmDiff(saved: FarmSnapshot | null, current: FarmSnapshot): boolean {
  if (!saved) return false;
  return (
    current.bio.trim() !== saved.bio ||
    current.harvestWindow.trim() !== saved.harvestWindow ||
    current.facility.trim() !== saved.facility
  );
}
