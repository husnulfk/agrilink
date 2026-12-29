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

function orderMicroStatus(status: string): string {
  if (status === "COMPLETED") return "Transaksi selesai • Nota resmi tersedia";
  if (status === "CONFIRMED_FOR_HARVEST") {
    return "Pesanan diproses petani, siap untuk serah terima & timbang aktual";
  }
  if (status === "CANCELLED") return "Pesanan dibatalkan • Dana dikembalikan penuh";
  return "Menunggu konfirmasi petani (SLA 24 jam)";
}

export default function BuyerOrdersPage() {
  const { user } = useAuth();
  const { products, orderMeta, submitProductReview } = useMarketplace();
  const { dark, showSnack } = useTheme();

  const [orders, setOrders] = useState<BuyerOrderSummary[]>([]);
  const [filter, setFilter] = useState<string>("ALL");
  const [orderSearch, setOrderSearch] = useState<string>("");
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

  const filtered = orders.filter((o) => {
    if (filter !== "ALL" && o.order_status !== filter) return false;
    const q = orderSearch.trim().toLowerCase();
    if (!q) return true;
    return `${o.invoice_number} ${o.commodity} ${o.origin_area} ${o.order_id}`
      .toLowerCase()
      .includes(q);
  });

  const reviewProduct = reviewOrder
    ? products.find((p) => p.slug === normalizeSlug(reviewOrder.commodity)) || products[0]
    : null;

  return (
    <AppShell
      requiredRole="BUYER"
      badgeCount={orders.length}
      showTopBar={true}
      contextualSearch={{
        value: orderSearch,
        onChange: setOrderSearch,
        placeholder: "Cari nomor nota, komoditas, atau daerah panen...",
        ariaLabel: "Cari riwayat pesanan",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="m3-page-title">Riwayat Pesanan dan Nota</h1>
          <p className="m3-page-subtitle">
            Cek status kiriman, timbang barang tiba, dan kasih ulasan buat petani
          </p>
        </div>
        <Link href="/buyer" className="m3-btn m3-btn-filled m3-btn-sm">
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
            className={`m3-chip num ${filter === key ? "active" : ""}`}
          >
            {filter === key ? <Check className="w-4 h-4" aria-hidden="true" /> : null}
            <span>{label}</span>
          </button>
        ))}
      </div>

      {loadError ? (
        <div role="alert" className="p-5 rounded-3xl m3-guard-red space-y-3">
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
            {orderSearch.trim()
              ? `Tidak ada pesanan yang cocok dengan "${orderSearch.trim()}"`
              : "Belum ada pesanan di kategori ini"}
          </div>
          {orderSearch.trim() || filter !== "ALL" ? (
            <button
              type="button"
              onClick={() => {
                setOrderSearch("");
                setFilter("ALL");
              }}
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
        <div className="m3-stagger m3-group">
          {filtered.map((o) => {
            const slug = normalizeSlug(o.commodity);
            const p = products.find((item) => item.slug === slug) || products[0];
            const isDone = o.order_status === "COMPLETED";
            const isCancelled = o.order_status === "CANCELLED";
            const isReadyForHandover = o.order_status === "CONFIRMED_FOR_HARVEST";
            const canReorder = isDone || isCancelled;
            const reviewed = Boolean(o.reviewed || orderMeta[o.order_id]?.reviewed);
            const reorderHref = `/buyer?commodity=${encodeURIComponent(
              slug
            )}&kg=${encodeURIComponent(o.total_volume_kg)}&price=${encodeURIComponent(
              o.agreed_price_per_kg
            )}&view=checkout`;

            return (
              <div key={o.order_id} className="m3-group-item py-4 px-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {p ? (
                      <div
                        className="photo-tile w-14 h-14 rounded-2xl shrink-0"
                        style={{ backgroundColor: dark ? p.bgDark : p.bg }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element -- product thumbnail */}
                        <img src={p.img} alt={o.commodity} />
                      </div>
                    ) : null}
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={o.order_status} mode="hilir" />
                        <span
                          className="num text-xs"
                          style={{ color: "var(--m3-ink-muted)" }}
                        >
                          {o.invoice_number}
                        </span>
                      </div>
                      <div className="font-display text-base font-bold truncate num">
                        {o.total_volume_kg} kg {o.commodity}
                      </div>
                      <div
                        className="text-xs truncate"
                        style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                      >
                        {o.origin_area} ({formatDateIndo(o.delivery_date)})
                      </div>
                      <div
                        className="text-xs font-medium truncate"
                        style={{
                          color: isDone
                            ? "var(--md-sys-color-primary)"
                            : isCancelled
                            ? "var(--md-sys-color-error)"
                            : "var(--md-sys-color-on-surface-variant)",
                        }}
                      >
                        {orderMicroStatus(o.order_status)}
                      </div>
                    </div>
                  </div>

                  <div className="sm:text-right shrink-0">
                    <div
                      className="text-xs font-medium"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                    >
                      Total Transaksi
                    </div>
                    <div
                      className="font-display num text-base sm:text-lg font-extrabold"
                      style={{ color: "var(--md-sys-color-primary)" }}
                    >
                      {formatRupiah(o.total_amount)}
                    </div>
                  </div>
                </div>

                <div
                  className="flex flex-wrap items-center justify-between gap-3 pt-3"
                  style={{ borderTop: "1px solid var(--m3-divider)" }}
                >
                  <span className="text-xs sm:text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                    Harga disepakati{" "}
                    <strong className="num" style={{ color: "var(--m3-ink)" }}>
                      {formatRupiah(o.agreed_price_per_kg)}/kg
                    </strong>
                  </span>
                  <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                    {isDone && !reviewed ? (
                      <button
                        type="button"
                        onClick={() => setReviewOrder(o)}
                        className="m3-btn m3-btn-primary-tonal m3-btn-sm"
                      >
                        <Star
                          className="w-3.5 h-3.5 fill-current"
                          style={{ color: "var(--m3-warning-accent)" }}
                          aria-hidden="true"
                        />
                        <span>Beri Ulasan</span>
                      </button>
                    ) : isDone && reviewed ? (
                      <span className="inline-flex items-center gap-1 px-3 min-h-[36px] rounded-full text-xs font-medium m3-guard-green">
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Sudah Diulas</span>
                      </span>
                    ) : null}
                    {canReorder ? (
                      <Link href={reorderHref} className="m3-btn m3-btn-outlined m3-btn-sm">
                        <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Pesan Lagi</span>
                      </Link>
                    ) : null}
                    {isReadyForHandover ? (
                      <>
                        <Link
                          href={`/buyer/orders/${o.order_id}`}
                          className="m3-btn m3-btn-outlined m3-btn-sm"
                        >
                          Buka Nota
                        </Link>
                        <Link
                          href={`/buyer/orders/${o.order_id}`}
                          className="m3-btn m3-btn-filled m3-btn-sm"
                        >
                          Input Timbangan
                        </Link>
                      </>
                    ) : (
                      <Link
                        href={`/buyer/orders/${o.order_id}`}
                        className="m3-btn m3-btn-filled m3-btn-sm"
                      >
                        Buka Nota
                      </Link>
                    )}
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
        farmerName={reviewProduct?.farmerName || "Mitra Petani AgriLink"}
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
