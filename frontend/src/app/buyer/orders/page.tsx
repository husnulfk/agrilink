"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Plus, RefreshCw, Repeat, Star } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ReviewDialog } from "@/components/ReviewDialog";
import { StatusBadge, formatDateIndo } from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { buyerApi, formatRupiah } from "@/lib/api";
import { normalizeSlug } from "@/lib/marketplace";
import type { BuyerOrderSummary } from "@/types/api";

const STEPS = ["Pesanan Dibuat", "Konfirmasi Petani", "Siap Panen", "Nota Terbit"];

function stepIndex(status: string): number {
  if (status === "COMPLETED") return 3;
  if (status === "CONFIRMED_FOR_HARVEST") return 2;
  return 1;
}

export default function BuyerOrdersPage() {
  const { user } = useAuth();
  const { products, orderMeta, submitProductReview } = useMarketplace();
  const { dark, showSnack } = useTheme();

  const [orders, setOrders] = useState<BuyerOrderSummary[]>([]);
  const [filter, setFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reviewOrder, setReviewOrder] = useState<BuyerOrderSummary | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await buyerApi.listOrders(1, 50);
      setOrders(res.data || []);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Gagal memuat riwayat pesanan. Periksa koneksi internet Anda."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "BUYER") {
      Promise.resolve().then(() => loadOrders());
    }
  }, [user, loadOrders]);

  const filtered =
    filter === "ALL" ? orders : orders.filter((o) => o.order_status === filter);

  const reviewProduct = reviewOrder
    ? products.find((p) => p.slug === normalizeSlug(reviewOrder.commodity)) || products[0]
    : null;

  return (
    <AppShell requiredRole="BUYER" badgeCount={orders.length} showTopBar={false}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-medium m-0">Riwayat Pesanan dan Nota</h1>
          <div className="text-sm mt-0.5" style={{ color: "var(--m3-ink-sub)" }}>
            Pantau status pengiriman, timbang aktual, dan beri ulasan petani
          </div>
        </div>
        <Link href="/buyer" className="m3-btn m3-btn-filled">
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Pesan Bahan Baku</span>
        </Link>
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5">
        {[
          ["ALL", `Semua (${orders.length})`],
          ["WAITING_FARMER_CONFIRMATION", "Menunggu Konfirmasi"],
          ["CONFIRMED_FOR_HARVEST", "Siap Panen"],
          ["COMPLETED", "Selesai"],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className={`m3-chip ${filter === key ? "active" : ""}`}
          >
            {filter === key ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
            <span>{label}</span>
          </button>
        ))}
      </div>

      {loadError ? (
        <div role="alert" className="p-5 rounded-[24px] m3-guard-red space-y-3">
          <div className="text-base font-medium">{loadError}</div>
          <button
            type="button"
            onClick={loadOrders}
            className="m3-btn"
            style={{ backgroundColor: "var(--m3-error-fill)", color: "var(--m3-on-error-fill)" }}
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Coba Muat Ulang</span>
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className="m3-group" aria-busy="true">
          {[1, 2].map((i) => (
            <div key={i} className="m3-group-item space-y-3">
              <div
                className="h-5 w-48 rounded-lg animate-pulse"
                style={{ backgroundColor: "var(--m3-surface-mid)" }}
              />
              <div
                className="h-4 w-72 rounded-lg animate-pulse"
                style={{ backgroundColor: "var(--m3-surface-mid)" }}
              />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-12 text-center space-y-3">
          <div className="text-lg font-medium">
            Belum ada pesanan di kategori ini
          </div>
          {filter !== "ALL" ? (
            <button
              type="button"
              onClick={() => setFilter("ALL")}
              className="m3-btn m3-btn-tonal"
            >
              Tampilkan Semua
            </button>
          ) : (
            <Link href="/buyer" className="m3-btn m3-btn-filled">
              Pesan Bahan Baku
            </Link>
          )}
        </div>
      ) : (
        <div className="m3-group">
          {filtered.map((o) => {
            const slug = normalizeSlug(o.commodity);
            const p = products.find((item) => item.slug === slug) || products[0];
            const idx = stepIndex(o.order_status);
            const reviewed = Boolean(o.reviewed || orderMeta[o.order_id]?.reviewed);
            const reorderHref = `/buyer?commodity=${encodeURIComponent(
              slug
            )}&kg=${encodeURIComponent(o.total_volume_kg)}&price=${encodeURIComponent(
              o.agreed_price_per_kg
            )}&view=checkout`;

            return (
              <div key={o.order_id} className="m3-group-item space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    {p ? (
                      <div
                        className="photo-tile w-16 h-16 rounded-2xl shrink-0"
                        style={{ backgroundColor: dark ? p.bgDark : p.bg }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element -- product thumbnail */}
                        <img src={p.img} alt={o.commodity} />
                      </div>
                    ) : null}
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={o.order_status} mode="hilir" />
                        <span
                          className="num text-xs"
                          style={{ color: "var(--m3-ink-muted)" }}
                        >
                          {o.invoice_number}
                        </span>
                      </div>
                      <div className="text-lg font-medium truncate">
                        {o.total_volume_kg} kg {o.commodity}
                      </div>
                      <div
                        className="text-sm"
                        style={{ color: "var(--m3-ink-sub)" }}
                      >
                        {o.origin_area} ({formatDateIndo(o.delivery_date)})
                      </div>
                    </div>
                  </div>

                  <div className="sm:text-right">
                    <div className="text-xs" style={{ color: "var(--m3-ink-sub)" }}>
                      Total Transaksi
                    </div>
                    <div
                      className="num text-xl font-semibold"
                      style={{ color: "var(--m3-primary)" }}
                    >
                      {formatRupiah(o.total_amount)}
                    </div>
                  </div>
                </div>

                {/* 4-Step Progress Tracker */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {STEPS.map((st, sIdx) => (
                    <div key={st} className="space-y-1">
                      <div
                        className="h-1.5 rounded-full"
                        style={{
                          backgroundColor:
                            sIdx <= idx
                              ? "var(--m3-primary)"
                              : "var(--m3-surface-high)",
                        }}
                      />
                      <div
                        className={`text-xs ${sIdx <= idx ? "font-medium" : ""}`}
                        style={{
                          color:
                            sIdx <= idx ? "var(--m3-ink)" : "var(--m3-ink-muted)",
                        }}
                      >
                        {st}
                      </div>
                    </div>
                  ))}
                </div>

                <div
                  className="flex flex-wrap items-center justify-between gap-3 pt-2"
                  style={{ borderTop: "1px solid var(--m3-divider)" }}
                >
                  <span className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                    Harga disepakati{" "}
                    <strong className="num" style={{ color: "var(--m3-ink)" }}>
                      {formatRupiah(o.agreed_price_per_kg)}/kg
                    </strong>
                  </span>
                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full sm:w-auto">
                    {o.order_status === "COMPLETED" && !reviewed ? (
                      <button
                        type="button"
                        onClick={() => setReviewOrder(o)}
                        className="m3-btn m3-btn-primary-tonal"
                      >
                        <Star
                          className="w-4 h-4 fill-current"
                          style={{ color: "#E3A008" }}
                          aria-hidden="true"
                        />
                        <span>Beri Ulasan</span>
                      </button>
                    ) : reviewed ? (
                      <span className="inline-flex items-center gap-1.5 px-3.5 min-h-[48px] rounded-full text-sm font-medium m3-guard-green">
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>Sudah Diulas</span>
                      </span>
                    ) : null}
                    <Link href={reorderHref} className="m3-btn m3-btn-outlined">
                      <Repeat className="w-4 h-4" aria-hidden="true" />
                      <span>Pesan Lagi</span>
                    </Link>
                    <Link
                      href={`/buyer/orders/${o.order_id}`}
                      className="m3-btn m3-btn-filled"
                    >
                      Buka Nota
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ReviewDialog
        open={Boolean(reviewOrder && reviewProduct)}
        productName={reviewProduct?.name || reviewOrder?.commodity || ""}
        farmerName={reviewProduct?.farmerName || "Petani Mitra Jabar"}
        onSubmit={async (rating, text) => {
          if (!reviewOrder) return;
          try {
            await submitProductReview({
              orderId: reviewOrder.order_id,
              slug: normalizeSlug(reviewOrder.commodity),
              buyerName: user?.name || "Buyer Bisnis",
              rating,
              text,
            });
            showSnack(`Ulasan untuk ${reviewOrder.commodity} berhasil dikirim`);
            setReviewOrder(null);
            await loadOrders();
          } catch (err) {
            showSnack(
              err instanceof Error ? err.message : "Gagal mengirim ulasan."
            );
          }
        }}
        onCancel={() => setReviewOrder(null)}
      />
    </AppShell>
  );
}
