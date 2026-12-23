"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  MessageCircle,
  Plus,
  RefreshCw,
  Repeat,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge, formatDateIndo } from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { buildAdminWhatsAppUrl, buyerApi, formatRupiah } from "@/lib/api";
import type { BuyerOrderSummary } from "@/types/api";

const STEPS = ["Pesanan Dibuat", "Konfirmasi Petani", "Siap Panen", "Nota Terbit"];

function stepIndex(status: string): number {
  if (status === "COMPLETED") return 3;
  if (status === "CONFIRMED_FOR_HARVEST") return 2;
  if (status === "WAITING_FARMER_CONFIRMATION") return 1;
  return 0;
}

function commodityToSlug(name: string): string {
  const low = (name || "").toLowerCase();
  if (low.includes("rawit")) return "cabai_rawit_merah";
  if (low.includes("cabai")) return "cabai_merah_keriting";
  if (low.includes("tomat")) return "tomat_merah";
  if (low.includes("bawang")) return "bawang_merah";
  if (low.includes("kentang")) return "kentang";
  return "cabai_merah_keriting";
}

export default function BuyerOrdersPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<BuyerOrderSummary[]>([]);
  const [filter, setFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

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
      loadOrders();
    }
  }, [user, loadOrders]);

  const filtered =
    filter === "ALL" ? orders : orders.filter((o) => o.order_status === filter);

  return (
    <AppShell requiredRole="BUYER" badgeCount={orders.length}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#112416]">
            Riwayat Pesanan &amp; Nota
          </h1>
          <p className="text-base lg:text-sm text-[#4F6153] mt-0.5">
            Pantau pengiriman, pesan ulang bahan baku rutin, dan unduh nota.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <a
            href={buildAdminWhatsAppUrl(
              `Halo Admin AgriLink Jabar, saya ${user?.name || "Buyer"} butuh bantuan terkait riwayat pesanan.`
            )}
            target="_blank"
            rel="noreferrer"
            className="agri-control px-4 bg-[#EDF6E8] border-2 border-[#A8D69E] text-[#164E1C] text-base lg:text-sm font-bold inline-flex items-center gap-2"
          >
            <MessageCircle className="w-5 h-5 lg:w-4 lg:h-4" aria-hidden="true" />
            <span>Hubungi WhatsApp Admin</span>
          </a>
          <Link
            href="/buyer"
            className="agri-control px-5 lg:px-4 bg-[#0D2914] hover:bg-[#13351A] text-white text-base lg:text-sm font-extrabold inline-flex items-center gap-2"
          >
            <Plus className="w-5 h-5 lg:w-4 lg:h-4 text-[#86E076]" aria-hidden="true" />
            <span>Pesan Barang Baru</span>
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          ["ALL", "Semua"],
          ["WAITING_FARMER_CONFIRMATION", "Menunggu Konfirmasi"],
          ["CONFIRMED_FOR_HARVEST", "Siap Panen"],
          ["COMPLETED", "Selesai"],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className={`min-h-12 lg:min-h-10 px-4 lg:px-3.5 rounded-xl text-base lg:text-sm font-bold cursor-pointer transition border-2 ${
              filter === key
                ? "bg-[#0D2914] text-white border-[#0D2914]"
                : "bg-white text-[#112416] border-[#C9D4C4] hover:bg-[#EDF6E8]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loadError ? (
        <div role="alert" className="rounded-2xl agri-guardrail-red p-5 space-y-3">
          <div className="text-base font-extrabold">{loadError}</div>
          <button
            type="button"
            onClick={loadOrders}
            className="agri-control px-5 bg-[#8F1717] text-white text-base font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-5 h-5" aria-hidden="true" />
            <span>Coba Muat Ulang</span>
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-4" aria-busy="true">
          {[1, 2].map((i) => (
            <div key={i} className="agri-card p-5 space-y-3">
              <div className="h-6 w-52 rounded bg-[#E6ECE3] animate-pulse" />
              <div className="h-5 w-72 rounded bg-[#E6ECE3] animate-pulse" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="agri-card p-8 text-center space-y-4">
          <div className="text-base text-[#334738]">
            Belum ada pesanan pada kategori ini.
          </div>
          <Link
            href="/buyer"
            className="inline-flex agri-control items-center gap-2 px-6 bg-[#0D2914] text-white text-base font-extrabold"
          >
            <Plus className="w-5 h-5 text-[#86E076]" aria-hidden="true" />
            <span>Buat Pesanan Pertama</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((o) => {
            const idx = stepIndex(o.order_status);
            const reorderHref = `/buyer?commodity=${encodeURIComponent(
              commodityToSlug(o.commodity)
            )}&kg=${encodeURIComponent(o.total_volume_kg)}&price=${encodeURIComponent(
              o.agreed_price_per_kg
            )}`;
            return (
              <div key={o.order_id} className="agri-card bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-code text-sm font-bold text-[#4F6153]">
                        {o.invoice_number}
                      </span>
                      <StatusBadge status={o.order_status} mode="hilir" />
                    </div>
                    <h2 className="text-xl font-extrabold text-[#112416]">
                      {o.commodity} •{" "}
                      <span className="font-mono-code">{o.total_volume_kg} kg</span>
                    </h2>
                    <p className="text-base text-[#334738]">
                      Asal: <strong>{o.origin_area}</strong> ({o.farmer_count} petani) • Kirim{" "}
                      <strong>{formatDateIndo(o.delivery_date)}</strong>
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <div className="text-sm font-semibold text-[#4F6153]">Total Transaksi</div>
                    <div className="font-mono-code text-2xl font-extrabold text-[#164E1C]">
                      {formatRupiah(o.total_amount)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  {STEPS.map((st, sIdx) => (
                    <div key={st} className="space-y-1.5">
                      <div
                        className={`h-2.5 rounded-full ${
                          sIdx <= idx ? "agri-bar-active" : "bg-[#E6ECE3]"
                        }`}
                      />
                      <div
                        className={`text-sm font-bold ${
                          sIdx <= idx ? "text-[#112416]" : "text-[#56685A]"
                        }`}
                      >
                        {st}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-[#E6ECE3] flex flex-wrap items-center justify-between gap-3">
                  <span className="text-base text-[#334738]">
                    Harga disepakati:{" "}
                    <strong className="font-mono-code text-lg font-extrabold text-[#112416]">
                      {formatRupiah(o.agreed_price_per_kg)}/kg
                    </strong>
                  </span>
                  <div className="flex flex-wrap gap-2.5">
                    <Link
                      href={reorderHref}
                      className="agri-control px-4 inline-flex items-center gap-2 border-2 border-[#C9D4C4] bg-white text-base font-bold text-[#112416] hover:bg-[#EDF6E8]"
                    >
                      <Repeat className="w-5 h-5 text-[#164E1C]" aria-hidden="true" />
                      <span>Pesan Lagi</span>
                    </Link>
                    <Link
                      href={`/buyer/orders/${o.order_id}`}
                      className="agri-control px-5 inline-flex items-center gap-2 bg-[#0D2914] text-white text-base font-extrabold hover:bg-[#13351A]"
                    >
                      <span>Buka Nota</span>
                      <ArrowRight className="w-5 h-5 text-[#86E076]" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
