import type { NotificationItem, UserRole } from "@/types/api";

export function resolveNotifHref(n: NotificationItem, role: UserRole): string {
  if (role === "FARMER") {
    if (n.entity_type === "FARMER_STOCK") return "/farmer/stocks";
    if (n.type?.toUpperCase().includes("PAYOUT")) return "/farmer/payouts";
    return "/farmer/allocations";
  }
  if (n.entity_type === "ORDER" && n.entity_id) {
    return `/buyer/orders/${n.entity_id}`;
  }
  return "/buyer/orders";
}

export interface GlideRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function applyGlidePill(
  ind: HTMLSpanElement,
  next: GlideRect,
  prev: GlideRect | null,
  isFirstMount: boolean
) {
  if (isFirstMount && prev) {
    ind.style.transition = "none";
    ind.style.opacity = "1";
    ind.style.width = `${prev.w}px`;
    ind.style.height = `${prev.h}px`;
    ind.style.transform = `translate3d(${prev.x}px, ${prev.y}px, 0)`;
    void ind.getBoundingClientRect();
    ind.style.transition = "";
  }
  ind.style.opacity = "1";
  ind.style.width = `${next.w}px`;
  ind.style.height = `${next.h}px`;
  ind.style.transform = `translate3d(${next.x}px, ${next.y}px, 0)`;
}
