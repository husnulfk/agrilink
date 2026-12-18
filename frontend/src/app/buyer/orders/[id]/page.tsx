"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Check, Download, Printer, Scale } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge, formatDateIndo } from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { buyerApi, formatRupiah } from "@/lib/api";
import type { BuyerOrderDetail, HandoverResult } from "@/types/api";

function BuyerOrderDetailContent() {
  const { user } = useAuth();
  const params = useParams();
  const orderId = Array.isArray(params.id) ? params.id[0] : (params.id as string);

  const [order, setOrder] = useState<BuyerOrderDetail | null>(null);
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [handoverRes, setHandoverRes] = useState<HandoverResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOrder = useCallback(async () => {
    if (!orderId) return;
    try {
      const res = await buyerApi.getOrder(orderId);
      setOrder(res.data);
      const initW: Record<string, number> = {};
      (res.data.allocations || []).forEach((al) => {
        initW[al.allocation_id] = al.allocated_kg;
      });
      setWeights(initW);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat detail invoice.");
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleHandover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setSubmitting(true);
    setError(null);
    try {
      const deliveries = order.allocations.map((al) => ({
        allocation_id: al.allocation_id,
        actual_weight_kg: Number(weights[al.allocation_id] ?? al.allocated_kg),
      }));
      const res = await buyerApi.completeHandover(order.order_id, deliveries);
      setHandoverRes(res.data);
      await loadOrder();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Konfirmasi serah terima belum bisa dilakukan — pastikan semua petani sudah menyetujui kuota."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const liveTotalWeight = order
    ? order.allocations.reduce(
        (sum, al) => sum + Number(weights[al.allocation_id] ?? al.allocated_kg),
        0
      )
    : 0;
  const liveTotalValue = order ? liveTotalWeight * order.agreed_price_per_kg : 0;

  const handleDownloadCSV = () => {
    if (!order) return;
    const esc = (val: string | number) => `"${String(val).replaceAll('"', '""')}"`;
    const rows: (string | number)[][] = [
      ["INVOICE RESMI AGRILINK JABAR"],
      ["No. Invoice", order.invoice_number],
      ["Pembeli", user?.name || "Buyer B2B"],
      ["Komoditas", order.commodity],
      ["Asal Panen", order.origin_area],
      ["Tanggal Panen", formatDateIndo(order.estimated_harvest_date)],
      ["Tanggal Pengiriman", formatDateIndo(order.delivery_date)],
      ["Status Pesanan", order.order_status],
      ["Harga Disepakati (Rp/kg)", order.agreed_price_per_kg],
      ["Total Berat Aktual (kg)", liveTotalWeight],
      ["Total Pembayaran (Rp)", liveTotalValue],
      [],
      [
        "Petani",
        "Kuota Kontrak (kg)",
        "Berat Aktual (kg)",
        "Porsi (%)",
        "Nominal Pembayaran (Rp)",
      ],
      ...order.allocations.map((al) => {
        const w = Number(weights[al.allocation_id] ?? al.allocated_kg);
        const share = liveTotalWeight > 0 ? ((w / liveTotalWeight) * 100).toFixed(1) : "0.0";
        const payout = w * order.agreed_price_per_kg;
        return [al.farmer_alias, al.allocated_kg, w, `${share}%`, payout];
      }),
    ];

    const csv = "\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${order.invoice_number.replaceAll("/", "-")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrintPDF = () => {
    if (!order) return;
    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) return;

    const allocRows = order.allocations
      .map((al) => {
        const w = Number(weights[al.allocation_id] ?? al.allocated_kg);
        const share = liveTotalWeight > 0 ? ((w / liveTotalWeight) * 100).toFixed(1) : "0.0";
        const payout = w * order.agreed_price_per_kg;
        return `
          <tr>
            <td>${al.farmer_alias}</td>
            <td style="text-align:right">${al.allocated_kg} kg</td>
            <td style="text-align:right"><strong>${w} kg</strong></td>
            <td style="text-align:right">${share}%</td>
            <td style="text-align:right"><strong>${formatRupiah(payout)}</strong></td>
          </tr>
        `;
      })
      .join("");

    const statusText =
      order.order_status === "COMPLETED"
        ? "SELESAI & BAGI HASIL"
        : order.order_status === "CONFIRMED_FOR_HARVEST"
        ? "SIAP PANEN & KIRIM"
        : "MENUNGGU KONFIRMASI PETANI";

    win.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Invoice ${order.invoice_number} — AgriLink Jabar</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #14281D; margin: 36px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #122B1D; padding-bottom: 16px; margin-bottom: 24px; }
    .brand { font-size: 26px; font-weight: 800; letter-spacing: -0.5px; }
    .brand span { color: #4E9435; }
    .sub { font-size: 11px; letter-spacing: 3px; color: #5B6E62; font-weight: 700; margin-top: 2px; }
    .badge { display: inline-block; padding: 6px 14px; border-radius: 999px; background: #122B1D; color: #9CE07D; font-size: 11px; font-weight: 700; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; font-size: 13px; }
    .box { background: #F6F8F4; border: 1px solid #E2E8DD; border-radius: 14px; padding: 14px 16px; }
    .label { font-size: 11px; color: #637469; text-transform: uppercase; letter-spacing: 0.6px; font-weight: 700; margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 13px; }
    th { background: #122B1D; color: #FFFFFF; padding: 10px 12px; text-align: left; font-size: 12px; }
    td { border-bottom: 1px solid #E5EAE1; padding: 10px 12px; }
    .total-box { margin-top: 22px; margin-left: auto; width: 320px; background: #122B1D; color: #FFFFFF; border-radius: 16px; padding: 16px 20px; }
    .total-row { display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 6px; color: #D8EBD9; }
    .total-grand { display: flex; justify-content: space-between; font-size: 18px; font-weight: 800; color: #9CE07D; border-top: 1px solid rgba(255,255,255,0.2); padding-top: 10px; margin-top: 10px; }
    .footer { margin-top: 36px; font-size: 11px; color: #637469; border-top: 1px solid #E5EAE1; padding-top: 12px; display: flex; justify-content: space-between; }
    @media print { body { margin: 18px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">Agri<span>Link</span></div>
      <div class="sub">JAWA BARAT • RANTAI PASOK B2B</div>
    </div>
    <div style="text-align:right">
      <div style="font-size:12px;color:#637469">INVOICE RESMI</div>
      <div style="font-size:16px;font-weight:700;margin:2px 0 8px">${order.invoice_number}</div>
      <span class="badge">${statusText}</span>
    </div>
  </div>

  <div class="grid">
    <div class="box">
      <div class="label">Pembeli (B2B / UMKM)</div>
      <div style="font-weight:700;font-size:15px">${user?.name || "Buyer AgriLink"}</div>
      <div style="color:#5C6E63;margin-top:2px">${user?.regency || "Kota Bandung"}</div>
    </div>
    <div class="box">
      <div class="label">Detail Pengiriman &amp; Komoditas</div>
      <div style="font-weight:700;font-size:15px">${order.commodity} (${order.total_volume_kg} kg)</div>
      <div style="color:#5C6E63;margin-top:2px">Asal: ${order.origin_area}</div>
      <div style="color:#5C6E63;margin-top:2px">Panen: ${formatDateIndo(order.estimated_harvest_date)} • Kirim: ${formatDateIndo(order.delivery_date)}</div>
    </div>
  </div>

  <div class="label">Rincian Pembagian Hasil Proporsional Berdasarkan Berat Aktual</div>
  <table>
    <thead>
      <tr>
        <th>Petani</th>
        <th style="text-align:right">Kuota Kontrak</th>
        <th style="text-align:right">Berat Aktual</th>
        <th style="text-align:right">Porsi</th>
        <th style="text-align:right">Nominal Pembayaran</th>
      </tr>
    </thead>
    <tbody>
      ${allocRows}
    </tbody>
  </table>

  <div class="total-box">
    <div class="total-row"><span>Total Timbangan Aktual</span><strong>${liveTotalWeight} kg</strong></div>
    <div class="total-row"><span>Harga Kontrak</span><strong>${formatRupiah(order.agreed_price_per_kg)}/kg</strong></div>
    <div class="total-grand"><span>Total Pembayaran</span><span>${formatRupiah(liveTotalValue)}</span></div>
  </div>

  <div class="footer">
    <span>Dokumen ini dihasilkan otomatis oleh sistem AgriLink Jabar • Acuan Harga Open Data Jabar</span>
    <span>${order.invoice_number}</span>
  </div>
</body>
</html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  };

  const rightPanel = order ? (
    <div className="space-y-4 flex flex-col justify-between h-full">
      <div className="space-y-4">
        <div className="pb-3 border-b border-white/10">
          <div className="text-xs text-[#9CE07D] font-semibold uppercase tracking-wider">
            Ringkasan Pembagian Hasil
          </div>
          <div className="text-lg font-bold text-white mt-0.5">
            Bagi Hasil Sesuai Timbangan
          </div>
          <p className="text-xs text-white/70 mt-1">
            Setiap petani menerima dana persis sesuai berat aktual yang disetor.
          </p>
        </div>

        <div className="rounded-2xl bg-[#16381D] border border-white/10 p-4 space-y-2">
          <div className="flex justify-between text-xs text-white/75">
            <span>Total Timbangan Aktual</span>
            <strong className="font-bold text-white tabular-nums">
              {liveTotalWeight} kg
            </strong>
          </div>
          <div className="flex justify-between text-xs text-white/75">
            <span>Harga Disepakati</span>
            <strong className="font-semibold text-white tabular-nums">
              {formatRupiah(order.agreed_price_per_kg)}/kg
            </strong>
          </div>
          <div className="pt-2 border-t border-white/10 flex justify-between items-baseline">
            <span className="text-xs text-white/80">Total Pembayaran</span>
            <span className="text-xl font-bold text-[#9CE07D] tabular-nums">
              {formatRupiah(liveTotalValue)}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-semibold text-white/80">
            Rincian Bagian per Petani
          </div>
          {order.allocations.map((al) => {
            const w = Number(weights[al.allocation_id] ?? al.allocated_kg);
            const share = liveTotalWeight > 0 ? (w / liveTotalWeight) * 100 : 0;
            const payout = w * order.agreed_price_per_kg;
            return (
              <div
                key={al.allocation_id}
                className="rounded-2xl bg-white/10 border border-white/15 px-3.5 py-2.5 text-xs flex items-center justify-between gap-2"
              >
                <div>
                  <div className="font-semibold text-white">{al.farmer_alias}</div>
                  <div className="text-[11px] text-white/70">
                    {w} kg ({share.toFixed(1)}%)
                  </div>
                </div>
                <div className="font-bold text-[#9CE07D] tabular-nums">
                  {formatRupiah(payout)}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tombol Unduh Invoice langsung di Panel Kanan */}
      <div className="space-y-2 pt-2 border-t border-white/10">
        <button
          type="button"
          onClick={handlePrintPDF}
          className="min-h-10 w-full rounded-full bg-[#62A441] hover:bg-[#569438] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Cetak / Simpan Invoice PDF</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadCSV}
          className="min-h-10 w-full rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Unduh Data Excel (.CSV)</span>
        </button>
      </div>
    </div>
  ) : undefined;

  return (
    <AppShell requiredRole="BUYER" rightPanel={rightPanel}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/buyer/orders"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#225C30] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke Daftar Pesanan</span>
        </Link>
        {order ? <StatusBadge status={order.order_status} /> : null}
      </div>

      {loading ? (
        <div className="rounded-[24px] border border-[#E6EBE2] p-6 text-sm text-[#5C6E63]">
          Memuat detail pesanan...
        </div>
      ) : !order ? (
        <div className="rounded-[24px] border border-[#F6CCCC] bg-[#FDEEEE] p-5 text-sm text-[#A92D26]">
          {error || "Pesanan tidak ditemukan."}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-[#5C6E63]">
                No. Invoice:{" "}
                <span className="font-mono text-[#14281D]">{order.invoice_number}</span>
              </div>
              <h1 className="text-[26px] font-bold tracking-[-0.025em] text-[#14281D] mt-0.5">
                {order.commodity} • {order.total_volume_kg} kg
              </h1>
              <p className="text-xs text-[#5C6E63] mt-1">
                Asal: <strong className="text-[#192E22]">{order.origin_area}</strong> •
                Panen: <strong className="text-[#192E22]">{formatDateIndo(order.estimated_harvest_date)}</strong> •
                Kirim: <strong className="text-[#192E22]">{formatDateIndo(order.delivery_date)}</strong> •
                Perkiraan Segar: <strong className="text-[#225C30]">±{order.arrival_freshness_days} hari</strong>
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadCSV}
                className="min-h-10 px-4 rounded-full border border-[#DCE3D7] bg-white hover:bg-[#EDF5E8] text-xs font-semibold text-[#192E22] inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh CSV</span>
              </button>
              <button
                type="button"
                onClick={handlePrintPDF}
                className="min-h-10 px-4 rounded-full bg-[#122B1D] hover:bg-[#193A27] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Simpan PDF</span>
              </button>
            </div>
          </div>

          {error ? (
            <div className="rounded-2xl border border-[#F6CCCC] bg-[#FDEEEE] px-4 py-3 text-xs font-medium text-[#A92D26]">
              {error}
            </div>
          ) : null}

          {handoverRes ? (
            <div className="rounded-2xl border border-[#CDE6C2] bg-[#EAF5E4] p-4 space-y-1.5 text-xs text-[#225C30]">
              <div className="text-sm font-bold">
                Serah Terima Berhasil! Pembagian Dana Petani Sudah Terkunci.
              </div>
              <div>
                Total Berat Aktual: <strong>{handoverRes.total_actual_weight_kg} kg</strong> •
                Total Pembayaran: <strong>{formatRupiah(handoverRes.total_transaction_value)}</strong>
              </div>
            </div>
          ) : null}

          {order.repooling_history && order.repooling_history.length > 0 ? (
            <div className="rounded-2xl border border-[#F5DFB3] bg-[#FEF6E6] p-4 space-y-2">
              <div className="text-xs font-bold text-[#8F5A12]">
                Catatan Penggantian Stok Otomatis
              </div>
              {order.repooling_history.map((h, i) => (
                <div key={i} className="text-xs text-[#72470D]">
                  <strong>{formatDateIndo(h.timestamp)}</strong> — {h.note}
                </div>
              ))}
            </div>
          ) : null}

          <form
            onSubmit={handleHandover}
            className="rounded-[24px] border border-[#E6EBE2] bg-[#FCFDFB] p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Scale className="w-4 h-4 text-[#225C30]" />
                <h2 className="text-[15px] font-bold text-[#14281D]">
                  Rincian Petani &amp; Input Timbangan Saat Barang Tiba
                </h2>
              </div>
              <span className="text-xs text-[#5C6E63]">
                {order.allocations.length} petani
              </span>
            </div>

            <div className="space-y-3">
              {order.allocations.map((al) => (
                <div
                  key={al.allocation_id}
                  className="rounded-2xl border border-[#E6EBE2] bg-white p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[#14281D]">
                        {al.farmer_alias}
                      </span>
                      <StatusBadge status={al.allocation_status} />
                    </div>
                    <div className="text-xs text-[#5C6E63] mt-0.5">
                      Kuota Pesanan: <strong>{al.allocated_kg} kg</strong> ({al.share_percentage}%)
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-xs font-semibold text-[#5C6E63]">
                      Berat Timbang (kg):
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      disabled={order.order_status !== "CONFIRMED_FOR_HARVEST"}
                      value={weights[al.allocation_id] ?? al.allocated_kg}
                      onChange={(e) =>
                        setWeights((prev) => ({
                          ...prev,
                          [al.allocation_id]: Number(e.target.value),
                        }))
                      }
                      className="min-h-10 w-24 rounded-full border border-[#DCE3D7] bg-[#F8FAF6] px-4 text-sm font-bold text-[#14281D] tabular-nums disabled:opacity-60"
                    />
                  </div>
                </div>
              ))}
            </div>

            {order.order_status === "CONFIRMED_FOR_HARVEST" ? (
              <button
                type="submit"
                disabled={submitting}
                className="min-h-12 w-full rounded-full bg-[#62A441] hover:bg-[#569438] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
              >
                <Check className="w-4 h-4" />
                <span>
                  {submitting
                    ? "Menyimpan Serah Terima..."
                    : "Konfirmasi Barang Diterima & Bagi Hasil"}
                </span>
              </button>
            ) : (
              <div className="rounded-2xl bg-[#F2F4EF] px-4 py-3 text-xs text-[#5C6E63]">
                {order.order_status === "COMPLETED"
                  ? "Barang sudah diterima dan pembagian dana petani sudah selesai. Anda bisa mengunduh Invoice PDF atau CSV di atas."
                  : "Tombol konfirmasi timbangan akan otomatis aktif setelah seluruh petani menyetujui kuota panen."}
              </div>
            )}
          </form>
        </div>
      )}
    </AppShell>
  );
}

export default function BuyerOrderDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F2F4EF] flex items-center justify-center p-6 text-sm font-medium text-[#192E22]">
          Memuat detail pesanan...
        </div>
      }
    >
      <BuyerOrderDetailContent />
    </Suspense>
  );
}