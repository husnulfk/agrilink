"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge, formatDateIndo } from "@/components/StatusBadges";
import { buyerApi, formatRupiah } from "@/lib/api";
import type { BuyerOrderSummary } from "@/types/api";

const STEPS = [
  "Pesanan Dibuat",
  "Konfirmasi Petani",
  "Siap Panen",
  "Selesai Diterima",
];

function stepIndex(status: string): number {
  if (status === "COMPLETED") return 3;
  if (status === "CONFIRMED_FOR_HARVEST") return 2;
  if (status === "WAITING_FARMER_CONFIRMATION") return 1;
  return 0;
}

export default function BuyerOrdersPage() {
  const [orders, setOrders] = useState<BuyerOrderSummary[]>([]);
  const [filter, setFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    buyerApi
      .listOrders()
      .then((res) => setOrders(res.data || []))
      .finally(() => setLoading(false));
  }, []);

  const filtered =
    filter === "ALL"
      ? orders
      : orders.filter((o) => o.order_status === filter);

  return (
    <AppShell requiredRole="BUYER" badgeCount={orders.length}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.025em] text-[#14281D]">
            Riwayat Pesanan &amp; Pengiriman
          </h1>
          <p className="text-xs text-[#637469] mt-0.5">
            Pantau konfirmasi petani, jadwal panen, hingga serah terima timbangan aktual.
          </p>
        </div>

        <Link
          href="/buyer"
          className="min-h-11 px-5 rounded-full bg-[#62A441] hover:bg-[#569438] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          <span>Buat Pesanan Baru</span>
        </Link>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {[
          ["ALL", "Semua"],
          ["WAITING_FARMER_CONFIRMATION", "Menunggu Petani"],
          ["CONFIRMED_FOR_HARVEST", "Siap Panen"],
          ["COMPLETED", "Selesai"],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition ${
              filter === key
                ? "bg-[#122B1D] text-white"
                : "bg-[#F2F4EF] text-[#4D6055] hover:bg-[#E5EAE1]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-[24px] border border-[#E6EBE2] p-6 text-sm text-[#5C6E63]">
          Memuat riwayat pesanan...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-[24px] border border-[#E6EBE2] bg-[#FCFDFB] p-8 text-center space-y-3">
          <div className="text-sm text-[#5C6E63]">Belum ada pesanan pada filter ini.</div>
          <Link
            href="/buyer"
            className="inline-flex min-h-11 items-center gap-1.5 px-5 rounded-full bg-[#62A441] text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Pesanan Pertama Anda</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((o) => {
            const idx = stepIndex(o.order_status);
            return (
              <div
                key={o.order_id}
                className="rounded-[24px] border border-[#E6EBE2] bg-white p-5 space-y-4 botanical-shadow"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#5C6E63]">
                        {o.invoice_number}
                      </span>
                      <StatusBadge status={o.order_status} />
                    </div>
                    <h2 className="text-lg font-bold text-[#14281D] mt-1">
                      {o.commodity} • {o.total_volume_kg} kg
                    </h2>
                    <p className="text-xs text-[#5C6E63]">
                      Asal: <strong className="text-[#192E22]">{o.origin_area}</strong> ({o.farmer_count} petani) • Kirim{" "}
                      <strong className="text-[#192E22]">{formatDateIndo(o.delivery_date)}</strong>
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-[#5C6E63]">Total Transaksi</div>
                    <div className="text-xl font-bold text-[#236B2D] tabular-nums">
                      {formatRupiah(o.total_amount)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 pt-1">
                  {STEPS.map((st, sIdx) => (
                    <div key={st} className="space-y-1.5">
                      <div
                        className={`h-2 rounded-full ${
                          sIdx <= idx ? "bg-[#62A441]" : "bg-[#E6EBE2]"
                        }`}
                      />
                      <div
                        className={`text-[11px] font-semibold ${
                          sIdx <= idx ? "text-[#14281D]" : "text-[#829287]"
                        }`}
                      >
                        {st}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-3 border-t border-[#EDF0EA] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[#5C6E63]">
                    Harga disepakati:{" "}
                    <strong className="font-semibold text-[#192E22]">
                      {formatRupiah(o.agreed_price_per_kg)}/kg
                    </strong>
                  </span>
                  <div className="flex gap-2">
                    <Link
                      href="/buyer"
                      className="min-h-10 px-4 inline-flex items-center rounded-full border border-[#DCE3D7] bg-white text-xs font-medium text-[#192E22] hover:bg-[#EDF5E8] transition"
                    >
                      Pesan Lagi
                    </Link>
                    <Link
                      href={`/buyer/orders/${o.order_id}`}
                      className="min-h-10 px-5 inline-flex items-center gap-1.5 rounded-full bg-[#122B1D] text-[#9CE07D] text-xs font-semibold hover:bg-[#193A27] transition"
                    >
                      <span>Buka Invoice &amp; Handover</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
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