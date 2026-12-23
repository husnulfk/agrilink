"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Calculator,
  Check,
  CheckCheck,
  Download,
  MessageCircle,
  Printer,
  Repeat,
  Scale,
  TrendingDown,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { StatusBadge, formatDateIndo } from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import {
  buildAdminWhatsAppUrl,
  buyerApi,
  formatRupiah,
  publicApi,
} from "@/lib/api";
import type { BuyerOrderDetail, HandoverResult, MarketBenchmark } from "@/types/api";

function commodityNameToSlug(name: string): string {
  const low = (name || "").toLowerCase();
  if (low.includes("rawit")) return "cabai_rawit_merah";
  if (low.includes("cabai")) return "cabai_merah_keriting";
  if (low.includes("tomat")) return "tomat_merah";
  if (low.includes("bawang")) return "bawang_merah";
  if (low.includes("kentang")) return "kentang";
  return "cabai_merah_keriting";
}

function BuyerOrderDetailContent() {
  const { user } = useAuth();
  const params = useParams();
  const orderId = Array.isArray(params.id) ? params.id[0] : (params.id as string);

  const [order, setOrder] = useState<BuyerOrderDetail | null>(null);
  const [benchmark, setBenchmark] = useState<MarketBenchmark | null>(null);
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [handoverRes, setHandoverRes] = useState<HandoverResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmHandoverOpen, setConfirmHandoverOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [yieldPct, setYieldPct] = useState<number>(85);
  const [gramsPerPortion, setGramsPerPortion] = useState<number>(25);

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

      const slug = commodityNameToSlug(res.data.commodity);
      publicApi
        .benchmark(slug)
        .then((bRes) => setBenchmark(bRes.data || null))
        .catch(() => {});
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memuat detail nota. Periksa koneksi internet Anda."
      );
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    if (user?.role === "BUYER") {
      loadOrder();
    }
  }, [user, loadOrder]);

  const handleMatchAllQuota = () => {
    if (!order) return;
    const matched: Record<string, number> = {};
    order.allocations.forEach((al) => {
      matched[al.allocation_id] = al.allocated_kg;
    });
    setWeights(matched);
  };

  const executeHandover = async () => {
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
      setConfirmHandoverOpen(false);
      await loadOrder();
    } catch (err) {
      setConfirmHandoverOpen(false);
      setError(
        err instanceof Error
          ? err.message
          : "Konfirmasi serah terima belum bisa diproses. Pastikan semua petani sudah menyetujui kuota."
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

  const consumerPrice = benchmark?.consumer_price_per_kg || 0;
  const marketComparableTotal = consumerPrice > 0 ? liveTotalWeight * consumerPrice : 0;
  const hppSavingTotal =
    marketComparableTotal > liveTotalValue ? marketComparableTotal - liveTotalValue : 0;
  const hppSavingPct =
    marketComparableTotal > 0 && hppSavingTotal > 0
      ? Math.round((hppSavingTotal / marketComparableTotal) * 100)
      : 0;

  const safeYield = Math.max(10, Math.min(100, yieldPct || 85));
  const safeGram = Math.max(5, gramsPerPortion || 25);
  const cookedWeightKg = Number(((liveTotalWeight * safeYield) / 100).toFixed(1));
  const estimatedPortions = Math.floor((cookedWeightKg * 1000) / safeGram);
  const hppPerPortion =
    estimatedPortions > 0 ? Math.round(liveTotalValue / estimatedPortions) : 0;
  const marketHppPerPortion =
    estimatedPortions > 0 && marketComparableTotal > 0
      ? Math.round(marketComparableTotal / estimatedPortions)
      : 0;
  const savingPerPortion =
    marketHppPerPortion > hppPerPortion ? marketHppPerPortion - hppPerPortion : 0;

  const handleDownloadCSV = () => {
    if (!order) return;
    const esc = (val: string | number) => `"${String(val).replaceAll('"', '""')}"`;
    const rows: (string | number)[][] = [
      ["NOTA RESMI AGRILINK JABAR"],
      ["No. Nota", order.invoice_number],
      ["Pembeli", user?.name || "Buyer Bisnis"],
      ["Komoditas", order.commodity],
      ["Asal Panen", order.origin_area],
      ["Tanggal Panen", formatDateIndo(order.estimated_harvest_date)],
      ["Tanggal Pengiriman", formatDateIndo(order.delivery_date)],
      ["Status Pesanan", order.order_status],
      ["Harga Satuan (Rp/kg)", order.agreed_price_per_kg],
      ["Biaya Layanan (Rp)", 0],
      ["Ongkos Kirim", "Dikonfirmasi bersama armada"],
      ["Total Berat Aktual (kg)", liveTotalWeight],
      ["Total Pembayaran (Rp)", liveTotalValue],
      [],
      ["Petani", "Kuota Kontrak (kg)", "Berat Aktual (kg)", "Porsi (%)", "Nominal Pembayaran (Rp)"],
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
    const win = window.open("", "_blank", "width=900,height=720");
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
        ? "SELESAI & NOTA TERBIT"
        : order.order_status === "CONFIRMED_FOR_HARVEST"
        ? "SIAP PANEN & KIRIM"
        : "MENUNGGU KONFIRMASI PETANI";

    win.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Nota ${order.invoice_number} | AgriLink Jabar</title>
  <style>
    body { font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif; color: #112416; margin: 36px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0D2914; padding-bottom: 16px; margin-bottom: 24px; }
    .brand { font-size: 26px; font-weight: 800; }
    .badge { display: inline-block; padding: 6px 14px; border-radius: 999px; background: #0D2914; color: #86E076; font-size: 12px; font-weight: 700; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 24px; font-size: 14px; }
    .box { background: #F7F9F5; border: 1px solid #D8E0D4; border-radius: 12px; padding: 14px 16px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 14px; }
    th { background: #0D2914; color: #FFFFFF; padding: 10px 12px; text-align: left; }
    td { border-bottom: 1px solid #E6ECE3; padding: 10px 12px; }
    .total-box { margin-top: 22px; margin-left: auto; width: 360px; background: #0D2914; color: #FFFFFF; border-radius: 14px; padding: 16px 20px; }
    .total-row { display: flex; justify-content: space-between; font-size: 14px; margin-bottom: 6px; color: #C8F2C1; }
    .total-grand { display: flex; justify-content: space-between; font-size: 18px; font-weight: 800; color: #86E076; border-top: 1px solid rgba(255,255,255,0.2); padding-top: 10px; margin-top: 10px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">AgriLink Jabar</div>
      <div>Pasar Panen &amp; Pasokan Hortikultura Jawa Barat</div>
    </div>
    <div style="text-align:right">
      <div>NOTA RESMI</div>
      <div style="font-size:18px;font-weight:800;margin:4px 0 8px">${order.invoice_number}</div>
      <span class="badge">${statusText}</span>
    </div>
  </div>
  <div class="grid">
    <div class="box">
      <strong>Pembeli</strong><br />
      ${user?.name || "Buyer AgriLink"} (${user?.regency || "Kota Bandung"})
    </div>
    <div class="box">
      <strong>Detail Pengiriman</strong><br />
      ${order.commodity} (${order.total_volume_kg} kg)<br />
      Asal: ${order.origin_area} | Kirim: ${formatDateIndo(order.delivery_date)}
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Petani</th>
        <th style="text-align:right">Kuota</th>
        <th style="text-align:right">Berat Aktual</th>
        <th style="text-align:right">Porsi</th>
        <th style="text-align:right">Pembayaran</th>
      </tr>
    </thead>
    <tbody>${allocRows}</tbody>
  </table>
  <div class="total-box">
    <div class="total-row"><span>Total Berat Aktual</span><strong>${liveTotalWeight} kg</strong></div>
    <div class="total-row"><span>Harga Satuan</span><strong>${formatRupiah(order.agreed_price_per_kg)}/kg</strong></div>
    <div class="total-row"><span>Biaya Layanan</span><strong>Rp0</strong></div>
    <div class="total-row"><span>Ongkos Kirim</span><strong>Konfirmasi Armada</strong></div>
    <div class="total-grand"><span>Total Pembayaran</span><span>${formatRupiah(liveTotalValue)}</span></div>
  </div>
</body>
</html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
  };

  const reorderHref = order
    ? `/buyer?commodity=${encodeURIComponent(
        commodityNameToSlug(order.commodity)
      )}&kg=${encodeURIComponent(order.total_volume_kg)}&price=${encodeURIComponent(
        order.agreed_price_per_kg
      )}`
    : "/buyer";

  const waOrderUrl = buildAdminWhatsAppUrl(
    `Halo Admin AgriLink Jabar, saya ${user?.name || "Buyer"} butuh bantuan terkait nota ${order?.invoice_number || orderId} (${order?.commodity || ""}).`
  );

  const rightPanel = order ? (
    <div className="space-y-5 flex flex-col justify-between h-full">
      <div className="space-y-4">
        <div className="pb-3 border-b border-[#D8E0D4]">
          <div className="text-lg font-extrabold text-[#112416]">
            Ringkasan Nota &amp; Bagi Hasil
          </div>
          <p className="text-sm text-[#4F6153] mt-1">
            Setiap petani menerima dana sesuai berat timbangan aktual saat diterima.
          </p>
        </div>

        <dl className="rounded-2xl bg-white border border-[#D8E0D4] p-4 space-y-2.5 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-[#4F6153]">Total Berat Aktual</dt>
            <dd className="font-mono-code text-base font-extrabold text-[#112416]">
              {liveTotalWeight} kg
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-[#4F6153]">Harga Satuan</dt>
            <dd className="font-mono-code text-base font-bold text-[#112416]">
              {formatRupiah(order.agreed_price_per_kg)}/kg
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-[#4F6153]">Biaya Layanan</dt>
            <dd className="font-mono-code font-bold text-[#164E1C]">Rp0</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-[#4F6153]">Ongkos Kirim</dt>
            <dd className="font-semibold text-[#334738] text-right">Konfirmasi armada</dd>
          </div>
          <div className="pt-3 border-t border-[#E6ECE3] flex justify-between items-baseline">
            <dt className="text-base font-extrabold text-[#112416]">Total Tagihan</dt>
            <dd className="font-mono-code text-xl font-extrabold text-[#164E1C]">
              {formatRupiah(liveTotalValue)}
            </dd>
          </div>
        </dl>

        <div className="space-y-2.5">
          <div className="text-base font-extrabold text-[#112416]">Bagian per Petani</div>
          {order.allocations.map((al) => {
            const w = Number(weights[al.allocation_id] ?? al.allocated_kg);
            const share = liveTotalWeight > 0 ? (w / liveTotalWeight) * 100 : 0;
            const payout = w * order.agreed_price_per_kg;
            return (
              <div
                key={al.allocation_id}
                className="rounded-xl bg-white border border-[#D8E0D4] px-4 py-3 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-sm font-extrabold text-[#112416]">{al.farmer_alias}</div>
                  <div className="font-mono-code text-xs text-[#4F6153]">
                    {w} kg ({share.toFixed(1)}%)
                  </div>
                </div>
                <div className="font-mono-code text-base font-extrabold text-[#164E1C]">
                  {formatRupiah(payout)}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-2.5 pt-3 border-t border-[#D8E0D4]">
        <button
          type="button"
          onClick={handlePrintPDF}
          className="agri-control w-full bg-[#0D2914] hover:bg-[#13351A] text-white text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Printer className="w-5 h-5 text-[#86E076]" aria-hidden="true" />
          <span>Cetak / Simpan PDF</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadCSV}
          className="agri-control w-full bg-white hover:bg-[#EDF6E8] border-2 border-[#C9D4C4] text-[#112416] text-base font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Download className="w-5 h-5 text-[#164E1C]" aria-hidden="true" />
          <span>Unduh CSV</span>
        </button>
        <Link
          href={reorderHref}
          className="agri-control w-full bg-white hover:bg-[#EDF6E8] border-2 border-[#C9D4C4] text-[#112416] text-base font-bold inline-flex items-center justify-center gap-2"
        >
          <Repeat className="w-5 h-5 text-[#164E1C]" aria-hidden="true" />
          <span>Pesan Lagi</span>
        </Link>
        <a
          href={waOrderUrl}
          target="_blank"
          rel="noreferrer"
          className="agri-control w-full bg-[#EDF6E8] hover:bg-[#E4F6E0] border-2 border-[#A8D69E] text-[#164E1C] text-base font-extrabold inline-flex items-center justify-center gap-2"
        >
          <MessageCircle className="w-5 h-5" aria-hidden="true" />
          <span>Hubungi WhatsApp Admin</span>
        </a>
      </div>
    </div>
  ) : undefined;

  return (
    <AppShell requiredRole="BUYER" rightPanel={rightPanel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/buyer/orders"
          className="min-h-12 lg:min-h-10 px-4 lg:px-3.5 rounded-xl border border-[#C9D4C4] bg-white hover:bg-[#F7F9F5] inline-flex items-center gap-2 text-base lg:text-sm font-bold text-[#112416]"
        >
          <ArrowLeft className="w-5 h-5 lg:w-4 lg:h-4 text-[#164E1C]" aria-hidden="true" />
          <span>Kembali ke Pesanan</span>
        </Link>
        {order ? <StatusBadge status={order.order_status} mode="hilir" /> : null}
      </div>

      {loading ? (
        <div className="agri-card p-6 text-base text-[#4F6153]">Memuat detail nota...</div>
      ) : !order ? (
        <div role="alert" className="rounded-2xl agri-guardrail-red p-5 text-base font-bold">
          {error || "Pesanan tidak ditemukan."}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="space-y-1.5">
            <div className="text-sm font-bold text-[#4F6153]">
              No. Nota:{" "}
              <span className="font-mono-code text-[#112416]">{order.invoice_number}</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#112416]">
              {order.commodity} •{" "}
              <span className="font-mono-code">{order.total_volume_kg} kg</span>
            </h1>
            <p className="text-base lg:text-sm text-[#334738]">
              Asal: <strong>{order.origin_area}</strong> • Kirim:{" "}
              <strong>{formatDateIndo(order.delivery_date)}</strong> • Segar sekitar{" "}
              <strong>{order.arrival_freshness_days} hari</strong>
            </p>
          </div>

          {error ? (
            <div role="alert" className="rounded-2xl agri-guardrail-red px-4 py-3.5 text-base font-bold">
              {error}
            </div>
          ) : null}

          {handoverRes ? (
            <div role="status" className="rounded-2xl agri-guardrail-green p-4 space-y-1 text-base">
              <div className="text-lg font-extrabold">
                Serah Terima Tersimpan! Nota &amp; Bagi Hasil Sudah Terkunci.
              </div>
              <div>
                Berat Aktual:{" "}
                <strong className="font-mono-code">{handoverRes.total_actual_weight_kg} kg</strong>{" "}
                • Total:{" "}
                <strong className="font-mono-code">
                  {formatRupiah(handoverRes.total_transaction_value)}
                </strong>
              </div>
            </div>
          ) : null}

          {order.repooling_history && order.repooling_history.length > 0 ? (
            <div className="rounded-2xl agri-guardrail-yellow p-4 space-y-2 text-base">
              <div className="font-extrabold">Catatan Penggantian Stok Otomatis</div>
              {order.repooling_history.map((h, i) => (
                <div key={i} className="text-sm">
                  <strong>{formatDateIndo(h.timestamp)}:</strong> {h.note}
                </div>
              ))}
            </div>
          ) : null}

          {/* Verifikasi Timbang Aktual */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setConfirmHandoverOpen(true);
            }}
            className="agri-card p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Scale className="w-5 h-5 text-[#164E1C]" aria-hidden="true" />
                <h2 className="text-xl font-extrabold text-[#112416]">
                  Timbang Aktual Saat Barang Tiba
                </h2>
              </div>
              {order.order_status === "CONFIRMED_FOR_HARVEST" ? (
                <button
                  type="button"
                  onClick={handleMatchAllQuota}
                  className="min-h-12 px-4 rounded-xl agri-guardrail-green text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
                >
                  <CheckCheck className="w-5 h-5" aria-hidden="true" />
                  <span>Semua Berat Sesuai Kuota</span>
                </button>
              ) : null}
            </div>

            <div className="space-y-3">
              {order.allocations.map((al) => (
                <div
                  key={al.allocation_id}
                  className="rounded-2xl border border-[#D8E0D4] bg-white p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-extrabold text-[#112416]">
                        {al.farmer_alias}
                      </span>
                      <StatusBadge status={al.allocation_status} mode="hilir" />
                    </div>
                    <div className="text-sm text-[#4F6153] mt-1">
                      Kuota Pesanan:{" "}
                      <strong className="font-mono-code text-base text-[#112416]">
                        {al.allocated_kg} kg
                      </strong>{" "}
                      ({al.share_percentage}%)
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <label
                      htmlFor={`weight-${al.allocation_id}`}
                      className="text-base font-bold text-[#334738]"
                    >
                      Berat (kg):
                    </label>
                    <input
                      id={`weight-${al.allocation_id}`}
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
                      className="agri-control w-28 border-2 border-[#C9D4C4] bg-white px-3 font-mono-code text-lg font-extrabold text-[#112416] disabled:opacity-60"
                    />
                  </div>
                </div>
              ))}
            </div>

            {order.order_status === "CONFIRMED_FOR_HARVEST" ? (
              <button
                type="submit"
                disabled={submitting}
                className="min-h-14 lg:min-h-11 w-full rounded-2xl lg:rounded-xl bg-[#0D2914] hover:bg-[#13351A] text-white text-lg lg:text-base font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Check className="w-5 h-5 text-[#86E076]" aria-hidden="true" />
                <span>Konfirmasi Serah Terima &amp; Bagi Hasil</span>
              </button>
            ) : (
              <div className="rounded-xl bg-[#F7F9F5] border border-[#D8E0D4] px-4 py-3.5 text-base text-[#334738]">
                {order.order_status === "COMPLETED"
                  ? "Barang sudah diterima dan nota selesai. Anda bisa mencetak PDF atau mengunduh CSV."
                  : "Tombol konfirmasi timbangan aktif setelah seluruh petani menyetujui kuota panen."}
              </div>
            )}
          </form>

          {/* Kalkulator HPP per Porsi */}
          <section className="rounded-2xl border-2 border-[#A8D69E] bg-[#EDF6E8]/50 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calculator className="w-5 h-5 text-[#164E1C]" aria-hidden="true" />
                <h2 className="text-lg font-extrabold text-[#112416]">
                  Kalkulator HPP Bahan per Porsi
                </h2>
              </div>
              {hppSavingTotal > 0 ? (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full agri-guardrail-green text-sm font-extrabold">
                  <TrendingDown className="w-4 h-4" aria-hidden="true" />
                  Hemat {formatRupiah(hppSavingTotal)} ({hppSavingPct}%) vs Pasar
                </span>
              ) : null}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="hpp-yield" className="block text-base font-bold text-[#112416]">
                  Estimasi Rendemen Matang (%)
                </label>
                <input
                  id="hpp-yield"
                  type="number"
                  min={20}
                  max={100}
                  value={yieldPct}
                  onChange={(e) => setYieldPct(Number(e.target.value))}
                  className="agri-control w-full border-2 border-[#C9D4C4] bg-white px-4 font-mono-code font-extrabold text-[#112416]"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="hpp-gram" className="block text-base font-bold text-[#112416]">
                  Takaran per Porsi (gram)
                </label>
                <input
                  id="hpp-gram"
                  type="number"
                  min={5}
                  max={500}
                  step={5}
                  value={gramsPerPortion}
                  onChange={(e) => setGramsPerPortion(Number(e.target.value))}
                  className="agri-control w-full border-2 border-[#C9D4C4] bg-white px-4 font-mono-code font-extrabold text-[#112416]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-xl bg-white border border-[#D8E0D4] p-3.5">
                <span className="text-sm text-[#4F6153] block">Berat Matang</span>
                <strong className="font-mono-code text-lg font-extrabold text-[#112416]">
                  {cookedWeightKg} kg
                </strong>
              </div>
              <div className="rounded-xl bg-white border border-[#D8E0D4] p-3.5">
                <span className="text-sm text-[#4F6153] block">Jumlah Porsi</span>
                <strong className="font-mono-code text-lg font-extrabold text-[#112416]">
                  {estimatedPortions.toLocaleString("id-ID")} porsi
                </strong>
              </div>
              <div className="rounded-xl bg-[#0D2914] text-white p-3.5">
                <span className="text-sm text-[#C8F2C1] block">HPP / Porsi</span>
                <strong className="font-mono-code text-lg font-extrabold text-[#86E076]">
                  {formatRupiah(hppPerPortion)}
                </strong>
              </div>
              <div className="rounded-xl agri-guardrail-green p-3.5">
                <span className="text-sm font-bold block">Hemat / Porsi</span>
                <strong className="font-mono-code text-lg font-extrabold">
                  {savingPerPortion > 0 ? formatRupiah(savingPerPortion) : "Optimal"}
                </strong>
              </div>
            </div>
          </section>
        </div>
      )}

      <ConfirmDialog
        open={confirmHandoverOpen}
        title="Konfirmasi Serah Terima Barang"
        description="Setelah dikonfirmasi, nota resmi terbit dan dana dicairkan proporsional ke tiap petani sesuai berat aktual."
        items={
          order
            ? [
                { label: "No. Nota", value: order.invoice_number },
                { label: "Total Berat Aktual", value: `${liveTotalWeight} kg` },
                {
                  label: "Harga Satuan",
                  value: `${formatRupiah(order.agreed_price_per_kg)}/kg`,
                },
                {
                  label: "Total Pembayaran",
                  value: formatRupiah(liveTotalValue),
                  highlight: true,
                },
              ]
            : []
        }
        confirmLabel="Ya, Kunci Serah Terima"
        busy={submitting}
        onConfirm={executeHandover}
        onCancel={() => setConfirmHandoverOpen(false)}
      />
    </AppShell>
  );
}

export default function BuyerOrderDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F3F5F1] flex items-center justify-center p-6 text-base font-bold text-[#112416]">
          Memuat detail nota...
        </div>
      }
    >
      <BuyerOrderDetailContent />
    </Suspense>
  );
}
