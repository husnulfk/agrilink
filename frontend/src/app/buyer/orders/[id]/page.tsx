"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Calculator,
  Check,
  ChevronDown,
  Clock,
  Download,
  FileText,
  MapPin,
  MessageCircle,
  Printer,
  Repeat,
  ShieldCheck,
  Star,
  Truck,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ReviewDialog } from "@/components/ReviewDialog";
import { StatusBadge, fleetLabel, formatDateIndo } from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { buyerApi, formatRupiah, mediaApi, publicApi, resolveMediaUrl } from "@/lib/api";
import { compressEvidenceBlob } from "@/lib/activity";
import { normalizeSlug } from "@/lib/marketplace";
import type { BuyerOrderDetail, HandoverResult, MarketBenchmark } from "@/types/api";

const ORDER_STEPS = [
  "Pesanan Dibuat",
  "Konfirmasi Petani",
  "Siap Panen",
  "Nota Terbit",
];

function getOrderStepIndex(status: string): number {
  if (status === "COMPLETED") return 3;
  if (status === "CONFIRMED_FOR_HARVEST") return 2;
  return 1;
}

function BuyerOrderDetailContent() {
  const { user } = useAuth();
  const {
    products,
    orderMeta,
    deliveryAddress,
    deliveryNote,
    submitProductReview,
    openOrCreateChat,
  } = useMarketplace();
  const { showSnack } = useTheme();
  const router = useRouter();
  const params = useParams();
  const orderId = Array.isArray(params.id) ? params.id[0] : (params.id as string);

  const [order, setOrder] = useState<BuyerOrderDetail | null>(null);
  const [benchmark, setBenchmark] = useState<MarketBenchmark | null>(null);
  const [weights, setWeights] = useState<Record<string, number>>({});
  const [handoverRes, setHandoverRes] = useState<HandoverResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [confirmHandoverOpen, setConfirmHandoverOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [hppOpen, setHppOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [yieldPct, setYieldPct] = useState<number>(85);
  const [gramsPerPortion, setGramsPerPortion] = useState<number>(25);

  // Dual-signoff, Escrow, Cancel, & Complaint states (Section 3.2)
  const [handoverOtp, setHandoverOtp] = useState("");
  const [handoverPhoto, setHandoverPhoto] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const cancelReason = "Perubahan jadwal operasional dapur";
  const [cancelling, setCancelling] = useState(false);
  const [payingEscrow, setPayingEscrow] = useState(false);
  const [cmpOpen, setCmpOpen] = useState(false);
  const [cmpCategory, setCmpCategory] = useState<"BUSUK" | "SUSUT_BERAT" | "MUTU_TIDAK_SESUAI">("BUSUK");
  const [cmpKg, setCmpKg] = useState<number>(2);
  const [cmpDesc, setCmpDesc] = useState("");
  const [cmpPhoto, setCmpPhoto] = useState("");
  const [cmpSubmitting, setCmpSubmitting] = useState(false);

  const compressEvidencePhoto = async (
    file: File,
    onDone: (url: string) => void,
    category: "handover" | "complaint" = "handover"
  ) => {
    try {
      const compressed = await compressEvidenceBlob(file);
      try {
        const uploaded = await mediaApi.uploadEvidence(
          compressed.blob,
          category,
          compressed.filename
        );
        onDone(resolveMediaUrl(uploaded.data?.url) || compressed.dataUrl);
      } catch {
        onDone(compressed.dataUrl);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memproses foto bukti."
      );
    }
  };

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

      const slug = normalizeSlug(res.data.commodity);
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
      Promise.resolve().then(() => loadOrder());
    }
  }, [user, loadOrder]);

  const handleMatchAllQuota = () => {
    if (!order) return;
    const matched: Record<string, number> = {};
    order.allocations.forEach((al) => {
      matched[al.allocation_id] = al.allocated_kg;
    });
    setWeights(matched);
    showSnack("Semua berat disamakan dengan kuota kontrak");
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
      const res = await buyerApi.completeHandover(
        order.order_id,
        deliveries,
        handoverPhoto || undefined,
        handoverOtp.trim() || undefined
      );
      setHandoverRes(res.data);
      setConfirmHandoverOpen(false);
      showSnack("Serah terima dan nota resmi berhasil dikunci");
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

  const executeCancel = async () => {
    if (!order) return;
    setCancelling(true);
    setError(null);
    try {
      await buyerApi.cancelOrder(order.order_id, cancelReason);
      setCancelOpen(false);
      showSnack("Pesanan dibatalkan dan dana Anda dikembalikan penuh");
      await loadOrder();
    } catch (err) {
      setCancelOpen(false);
      setError(err instanceof Error ? err.message : "Gagal membatalkan pesanan.");
    } finally {
      setCancelling(false);
    }
  };

  const handlePayFullEscrow = async () => {
    if (!order) return;
    setPayingEscrow(true);
    setError(null);
    try {
      await buyerApi.payEscrow(
        order.order_id,
        order.escrow_payment_method || "QRIS",
        100
      );
      showSnack("Pembayaran lunas berhasil diamankan di rekening bersama");
      await loadOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui pembayaran.");
    } finally {
      setPayingEscrow(false);
    }
  };

  const handleSubmitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setCmpSubmitting(true);
    setError(null);
    try {
      await buyerApi.createComplaint(order.order_id, {
        category: cmpCategory,
        damaged_kg: cmpKg,
        description: cmpDesc,
        photo_url: cmpPhoto || undefined,
      });
      setCmpDesc("");
      setCmpPhoto("");
      showSnack("Laporan komplain diterima. Kami tangani maksimal 12 jam.");
      await loadOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim komplain.");
    } finally {
      setCmpSubmitting(false);
    }
  };

  const liveTotalWeight = order
    ? order.allocations.reduce(
        (sum, al) => sum + Number(weights[al.allocation_id] ?? al.allocated_kg),
        0
      )
    : 0;
  const shrinkagePct =
    order && order.total_volume_kg > 0
      ? Math.max(0, ((order.total_volume_kg - liveTotalWeight) / order.total_volume_kg) * 100)
      : 0;
  const needsDualSignoff = shrinkagePct > 3;
  const canCancelOrder =
    order &&
    ["WAITING_FARMER_CONFIRMATION", "PARTIAL_FULFILLMENT_OFFERED", "REPOOLING_FAILED"].includes(
      order.order_status
    );
  const canComplain =
    order && ["CONFIRMED_FOR_HARVEST", "COMPLETED"].includes(order.order_status);
  const liveTotalValue = order ? liveTotalWeight * order.agreed_price_per_kg : 0;
  const shippingCost = order?.shipping_cost || 0;
  const grandTotal = liveTotalValue + shippingCost;
  const dpPercent = order?.escrow_dp_percent || 30;
  const dpAmount = order?.escrow_dp_amount || 0;
  const remainingBalance = Math.max(0, grandTotal - dpAmount);
  const paymentMethodLabel = (order?.escrow_payment_method || "QRIS").replace("_", " ");
  const canPayFullEscrow = Boolean(
    order &&
      order.escrow_status === "ESCROW_LOCKED" &&
      dpPercent < 100 &&
      order.order_status !== "CANCELLED" &&
      order.order_status !== "COMPLETED"
  );

  const prod = order
    ? products.find((p) => p.slug === normalizeSlug(order.commodity)) || products[0]
    : null;
  const consumerPrice =
    order?.market_price_per_kg || benchmark?.consumer_price_per_kg || prod?.market || 0;
  const marketComparableTotal = consumerPrice > 0 ? liveTotalWeight * consumerPrice : 0;

  const safeYield = Math.max(20, Math.min(100, yieldPct || 85));
  const safeGram = Math.max(5, gramsPerPortion || 25);
  const cookedWeightKg = Number(((liveTotalWeight * safeYield) / 100).toFixed(1));
  const estimatedPortions = Math.max(1, Math.floor((cookedWeightKg * 1000) / safeGram));
  const hppPerPortion = Math.round(liveTotalValue / estimatedPortions);
  const marketHppPerPortion =
    marketComparableTotal > 0 ? Math.round(marketComparableTotal / estimatedPortions) : 0;
  const savingPerPortion = Math.max(0, marketHppPerPortion - hppPerPortion);

  const meta = order ? orderMeta[order.order_id] : undefined;
  const displayAddress = order?.delivery_address || meta?.deliveryAddress || deliveryAddress;
  const displayNote = order?.delivery_note || meta?.deliveryNote || deliveryNote;
  const reviewed = Boolean(order?.reviewed || meta?.reviewed);

  const handleDownloadCSV = async () => {
    if (!order) return;
    const filename = `${order.invoice_number.replaceAll("/", "-")}.csv`;
    try {
      await buyerApi.downloadOrderCSV(order.order_id, filename);
      showSnack(`File CSV ${order.invoice_number} berhasil diunduh`);
      return;
    } catch {
      // Fall back to client-generated CSV if backend export is unavailable
    }
    const esc = (val: string | number) => `"${String(val).replaceAll('"', '""')}"`;
    const rows: (string | number)[][] = [
      ["NOTA RESMI AGRILINK JABAR"],
      ["No. Nota", order.invoice_number],
      ["Pembeli", user?.name || "Buyer Bisnis"],
      ["Komoditas", order.commodity],
      ["Asal Panen", order.origin_area],
      ["Tanggal Pengiriman", formatDateIndo(order.delivery_date)],
      ["Status Pesanan", order.order_status],
      ["Harga Satuan (Rp/kg)", order.agreed_price_per_kg],
      ["Biaya Layanan (Rp)", 0],
      ["Total Berat Aktual (kg)", liveTotalWeight],
      ["Total Pembayaran (Rp)", liveTotalValue],
      [],
      ["Petani", "Kuota Kontrak (kg)", "Berat Aktual (kg)", "Porsi (%)", "Nominal Pembayaran (Rp)"],
      ...order.allocations.map((al) => {
        const w = Number(weights[al.allocation_id] ?? al.allocated_kg);
        const share = liveTotalWeight > 0 ? ((w / liveTotalWeight) * 100).toFixed(1) : "0.0";
        return [al.farmer_alias, al.allocated_kg, w, `${share}%`, w * order.agreed_price_per_kg];
      }),
    ];

    const csv = "\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    showSnack(`File CSV ${order.invoice_number} berhasil diunduh`);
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

    win.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Nota ${order.invoice_number} | AgriLink Jabar</title>
  <style>
    body { font-family: 'Roboto', 'Segoe UI', Arial, sans-serif; color: #191C19; margin: 36px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #146C2E; padding-bottom: 16px; margin-bottom: 24px; }
    .brand { font-size: 24px; font-weight: 700; color: #146C2E; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 14px; }
    th { background: #146C2E; color: #FFFFFF; padding: 10px 12px; text-align: left; }
    td { border-bottom: 1px solid #DCE3DB; padding: 10px 12px; }
    .total-box { margin-top: 22px; margin-left: auto; width: 340px; background: #146C2E; color: #FFFFFF; border-radius: 16px; padding: 16px 20px; }
    .total-row { display: flex; justify-content: space-between; font-size: 14px; margin-bottom: 6px; color: #C4EED0; }
    .total-grand { display: flex; justify-content: space-between; font-size: 18px; font-weight: 700; color: #FFFFFF; border-top: 1px solid rgba(255,255,255,0.22); padding-top: 10px; margin-top: 10px; }
  </style>
</head>
<body>
  <div class="header">
    <div><div class="brand">AgriLink Jabar</div><div>Nota Resmi Transaksi Panen</div></div>
    <div style="text-align:right"><strong>${order.invoice_number}</strong><br />${formatDateIndo(order.delivery_date)}</div>
  </div>
  <div><strong>Pembeli:</strong> ${user?.name || "Buyer Bisnis"} | <strong>Komoditas:</strong> ${order.commodity} (${liveTotalWeight} kg)</div>
  <table>
    <thead><tr><th>Petani</th><th style="text-align:right">Kuota</th><th style="text-align:right">Aktual</th><th style="text-align:right">Porsi</th><th style="text-align:right">Pembayaran</th></tr></thead>
    <tbody>${allocRows}</tbody>
  </table>
  <div class="total-box">
    <div class="total-row"><span>Biaya Layanan</span><strong>Rp0</strong></div>
    <div class="total-row"><span>Ongkos Kirim</span><strong>${shippingCost ? formatRupiah(shippingCost) : "Konfirmasi Armada"}</strong></div>
    <div class="total-grand"><span>Total Tagihan</span><span>${formatRupiah(grandTotal)}</span></div>
  </div>
</body>
</html>`);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 250);
    showSnack(`Nota PDF ${order.invoice_number} siap dicetak`);
  };

  const reorderHref = order
    ? `/buyer?commodity=${encodeURIComponent(
        normalizeSlug(order.commodity)
      )}&kg=${encodeURIComponent(order.total_volume_kg)}&price=${encodeURIComponent(
        order.agreed_price_per_kg
      )}&view=checkout`
    : "/buyer";

  const handleOpenOrderChat = async () => {
    if (!order) return;
    try {
      await openOrCreateChat({
        slug: normalizeSlug(order.commodity),
        orderId: order.order_id,
        txId: order.invoice_number,
        qtyKg: order.total_volume_kg,
        buyerName: user?.name || "Buyer AgriLink",
        buyerId: user?.user_id?.slice(0, 12) || "byr_jabar",
        buyerArea: user?.regency || "Kota Bandung",
        farmerArea: order.origin_area,
      });
      router.push("/chat");
    } catch (err) {
      showSnack(
        err instanceof Error ? err.message : "Gagal membuka percakapan."
      );
    }
  };

  const currentStep = order ? getOrderStepIndex(order.order_status) : 1;

  const headerLeft = (
    <div className="flex flex-wrap items-center gap-2">
      <Link href="/buyer/orders" className="m3-btn m3-btn-tonal m3-btn-sm">
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Kembali ke Pesanan</span>
      </Link>
      {order ? (
        <Link href={reorderHref} className="m3-btn m3-btn-outlined m3-btn-sm">
          <Repeat className="w-4 h-4" aria-hidden="true" />
          <span>Pesan Lagi</span>
        </Link>
      ) : null}
    </div>
  );

  return (
    <AppShell requiredRole="BUYER" showTopBar={true} headerLeft={headerLeft}>

      {loading ? (
        <div className="tonal-card text-sm" style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
          Memuat detail nota...
        </div>
      ) : !order ? (
        <div role="alert" className="p-5 rounded-[24px] m3-guard-red text-base font-medium">
          {error || "Pesanan tidak ditemukan."}
        </div>
      ) : (
        <div className="space-y-6">
          {/* FULL-WIDTH ORDER STATUS HERO */}
          <section className="tonal-card space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={order.order_status} mode="hilir" />
                <span
                  className="font-mono-code text-xs px-3 py-1 rounded-full"
                  style={{
                    backgroundColor: "var(--md-sys-color-surface-container-high)",
                    color: "var(--md-sys-color-on-surface-variant)",
                  }}
                >
                  {order.invoice_number}
                </span>
                <span
                  className="text-xs font-medium"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
                  Kirim {formatDateIndo(order.delivery_date)}
                </span>
              </div>

              {order.order_status === "COMPLETED" && reviewed ? (
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold m3-guard-green">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ulasan Sudah Dikirim</span>
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <h1 className="text-2xl sm:text-[26px] font-extrabold m-0 leading-tight">
                  Nota Pesanan {order.commodity}
                </h1>
                <div
                  className="text-sm num"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
                  {liveTotalWeight} kg dari {order.origin_area} ({formatRupiah(order.agreed_price_per_kg)}/kg)
                </div>
              </div>

              <div className="sm:text-right">
                <div
                  className="text-xs font-semibold"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
                  Total Tagihan {shippingCost > 0 ? "(termasuk ongkir)" : ""}
                </div>
                <div
                  className="font-display num text-2xl sm:text-[30px] font-extrabold leading-tight mt-0.5"
                  style={{ color: "var(--md-sys-color-primary)" }}
                >
                  {formatRupiah(grandTotal)}
                </div>
              </div>
            </div>

            {/* Android 16 Thick 4-Step Progress Tracker */}
            {order.order_status !== "CANCELLED" ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                {ORDER_STEPS.map((label, idx) => {
                  const done = idx < currentStep;
                  const active = idx === currentStep;
                  return (
                    <div key={label} className="space-y-2">
                      <div
                        className="h-2 rounded-full transition-colors"
                        style={{
                          backgroundColor:
                            done || active
                              ? "var(--md-sys-color-primary)"
                              : "var(--md-sys-color-surface-container-highest)",
                          opacity: done ? 0.8 : 1,
                        }}
                      />
                      <div
                        className="font-display text-xs leading-tight"
                        style={{
                          color: active
                            ? "var(--md-sys-color-primary)"
                            : done
                            ? "var(--md-sys-color-on-surface)"
                            : "var(--md-sys-color-on-surface-variant)",
                          fontWeight: active ? 800 : done ? 700 : 500,
                        }}
                      >
                        {label}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {/* Calm Inline Status Note (Zero Giant Harsh Blocks) */}
            <div
              className="rounded-[18px] p-3.5 flex items-center gap-3"
              style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
            >
              {order.order_status === "CANCELLED" ? (
                <>
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: "var(--md-sys-color-error-container)",
                      color: "var(--md-sys-color-on-error-container)",
                    }}
                  >
                    <AlertCircle className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="text-sm">
                    <strong className="font-display">Pesanan dibatalkan.</strong>{" "}
                    <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                      {order.cancel_reason || "Dibatalkan sebelum konfirmasi panen"}. Dana pembayaran Anda dikembalikan penuh.
                    </span>
                  </div>
                </>
              ) : order.order_status === "COMPLETED" ? (
                <>
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: "var(--md-sys-color-primary-container)",
                      color: "var(--md-sys-color-on-primary-container)",
                    }}
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="text-sm">
                    <strong className="font-display">Serah terima selesai.</strong>{" "}
                    <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                      Dana telah diteruskan ke petani sesuai hasil timbangan aktual.
                    </span>
                  </div>
                </>
              ) : order.order_status === "CONFIRMED_FOR_HARVEST" ? (
                <>
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: "var(--md-sys-color-primary-container)",
                      color: "var(--md-sys-color-on-primary-container)",
                    }}
                  >
                    <Truck className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="text-sm">
                    <strong className="font-display">Petani siap panen &amp; kirim.</strong>{" "}
                    <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                      Masukkan berat aktual di bawah saat armada tiba untuk mengunci nota resmi.
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: "var(--md-sys-color-tertiary-container)",
                      color: "var(--md-sys-color-on-tertiary-container)",
                    }}
                  >
                    <Clock className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="text-sm">
                    <strong className="font-display">Menunggu konfirmasi petani.</strong>{" "}
                    <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                      Input timbangan aktual otomatis aktif setelah petani menyetujui kuota panen.
                    </span>
                  </div>
                </>
              )}
            </div>
          </section>

          {error ? (
            <div role="alert" className="p-4 rounded-2xl m3-guard-red text-sm font-medium">
              {error}
            </div>
          ) : null}

          {handoverRes ? (
            <div role="status" className="p-4 rounded-2xl m3-guard-green text-sm font-medium">
              Serah terima terkunci: {handoverRes.total_actual_weight_kg} kg senilai{" "}
              {formatRupiah(handoverRes.total_transaction_value)}.
            </div>
          ) : null}

          {/* BALANCED 2-COLUMN BODY */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT COLUMN (7 cols): Operational Details */}
            <div className="lg:col-span-7 space-y-5">
              {/* Transparansi Penggantian Stok Otomatis (H-3 Re-Pooling) */}
              {order.repooling_history && order.repooling_history.length > 0 ? (
                <section className="tonal-card space-y-2.5">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold m3-guard-yellow">
                      Penyesuaian Otomatis
                    </span>
                    <h2 className="text-sm font-extrabold m-0">
                      Catatan Penggantian Stok Petani
                    </h2>
                  </div>
                  <div className="space-y-1.5">
                    {order.repooling_history.map((h, i) => (
                      <div
                        key={i}
                        className="text-sm"
                        style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                      >
                        <strong style={{ color: "var(--md-sys-color-on-surface)" }}>
                          {formatDateIndo(h.timestamp)}:
                        </strong>{" "}
                        {h.note}
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              {/* Card 1: Pengiriman & Alamat Dapur */}
              <section className="tonal-card space-y-3.5">
                <h2 className="text-base font-extrabold m-0">
                  Pengiriman &amp; Alamat Dapur
                </h2>
                <div
                  className="rounded-[18px] p-4 space-y-3.5"
                  style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                      style={{
                        backgroundColor: "var(--md-sys-color-surface-container-high)",
                        color: "var(--md-sys-color-primary)",
                      }}
                    >
                      <MapPin className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div
                        className="text-xs font-semibold"
                        style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                      >
                        Alamat Tujuan
                      </div>
                      <div className="text-sm font-semibold mt-0.5">
                        {displayAddress}
                      </div>
                    </div>
                  </div>

                  {order.collection_hub ? (
                    <div className="flex items-start gap-3">
                      <div
                        className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                        style={{
                          backgroundColor: "var(--md-sys-color-surface-container-high)",
                          color: "var(--md-sys-color-primary)",
                        }}
                      >
                        <Truck className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <div
                          className="text-xs font-semibold"
                          style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                        >
                          Armada &amp; Titik Kumpul
                        </div>
                        <div className="text-sm font-medium mt-0.5">
                          {fleetLabel(order.fleet_type)}, {order.collection_hub}
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {displayNote ? (
                    <div className="flex items-start gap-3">
                      <div
                        className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                        style={{
                          backgroundColor: "var(--md-sys-color-surface-container-high)",
                          color: "var(--md-sys-color-primary)",
                        }}
                      >
                        <FileText className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <div
                          className="text-xs font-semibold"
                          style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                        >
                          Catatan Pengantaran
                        </div>
                        <div
                          className="text-sm mt-0.5"
                          style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                        >
                          {displayNote}
                        </div>
                      </div>
                    </div>
                  ) : null}
                </div>
              </section>

              {/* Card 2: Timbang Aktual Barang Tiba */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setConfirmHandoverOpen(true);
                }}
                className="tonal-card space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-extrabold m-0">
                      Timbang Aktual Barang Tiba
                    </h2>
                    <div
                      className="text-xs mt-0.5"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                    >
                      Tagihan akhir dihitung berdasarkan berat aktual saat diterima
                    </div>
                  </div>
                  {order.order_status === "CONFIRMED_FOR_HARVEST" ? (
                    <button
                      type="button"
                      onClick={handleMatchAllQuota}
                      className="m3-btn m3-btn-text m3-btn-sm"
                    >
                      Sesuai Kuota
                    </button>
                  ) : null}
                </div>

                <div className="space-y-2.5">
                  {order.allocations.map((al) => {
                    const w = Number(weights[al.allocation_id] ?? al.allocated_kg);
                    const share =
                      liveTotalWeight > 0 ? ((w / liveTotalWeight) * 100).toFixed(1) : "0";
                    const canWeigh = order.order_status === "CONFIRMED_FOR_HARVEST";
                    return (
                      <div
                        key={al.allocation_id}
                        className="rounded-[18px] p-4 flex flex-wrap items-center justify-between gap-3"
                        style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-sm font-bold">
                              {al.farmer_alias}
                            </span>
                            <StatusBadge status={al.allocation_status} mode="hilir" />
                          </div>
                          <div
                            className="text-xs num mt-1"
                            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                          >
                            Kuota {al.allocated_kg} kg ({share}%) senilai{" "}
                            <strong style={{ color: "var(--md-sys-color-on-surface)" }}>
                              {formatRupiah(w * order.agreed_price_per_kg)}
                            </strong>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <input
                            type="number"
                            min={0}
                            step="0.5"
                            disabled={!canWeigh}
                            value={w}
                            onChange={(e) =>
                              setWeights((prev) => ({
                                ...prev,
                                [al.allocation_id]: Math.max(0, Number(e.target.value) || 0),
                              }))
                            }
                            aria-label={`Berat aktual ${al.farmer_alias}`}
                            className="m3-input num w-24 text-right disabled:opacity-65"
                            style={{ minHeight: 42, padding: "6px 12px" }}
                          />
                          <span
                            className="text-sm font-medium"
                            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                          >
                            kg
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {order.order_status === "CONFIRMED_FOR_HARVEST" ? (
                  <div className="space-y-3.5 pt-1">
                    <div
                      className="p-4 rounded-[18px] space-y-3"
                      style={{
                        backgroundColor: needsDualSignoff
                          ? "var(--md-sys-color-tertiary-container)"
                          : "var(--md-sys-color-surface-container)",
                        color: needsDualSignoff
                          ? "var(--md-sys-color-on-tertiary-container)"
                          : "var(--md-sys-color-on-surface)",
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold">
                          Bukti Timbangan &amp; Kode Kurir
                        </span>
                        <span className="text-xs num font-semibold">
                          Selisih timbangan: {shrinkagePct.toFixed(1)}%
                          {needsDualSignoff ? " (Wajib foto & kode kurir)" : " (Batas normal ≤3%)"}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label htmlFor="otpIn" className="text-xs font-semibold block">
                            Kode Verifikasi Kurir (6 angka){" "}
                            {order.handover_otp ? `(Kode contoh: ${order.handover_otp})` : ""}
                          </label>
                          <input
                            id="otpIn"
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            placeholder="Masukkan 6 angka"
                            value={handoverOtp}
                            onChange={(e) => setHandoverOtp(e.target.value)}
                            className="m3-input num w-full"
                          />
                        </div>
                        <div className="space-y-1">
                          <label htmlFor="scalePhoto" className="text-xs font-semibold block">
                            Foto Indikator Timbangan {needsDualSignoff ? "(Wajib)" : "(Opsional)"}
                          </label>
                          <input
                            id="scalePhoto"
                            type="file"
                            accept="image/*"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) void compressEvidencePhoto(f, setHandoverPhoto, "handover");
                            }}
                            className="block w-full text-xs pt-2"
                          />
                          {handoverPhoto ? (
                            <span
                              className="text-xs font-semibold"
                              style={{ color: "var(--md-sys-color-primary)" }}
                            >
                              Foto bukti siap dikirim
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="m3-btn m3-btn-filled m3-btn-lg w-full"
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Selesaikan Pesanan &amp; Cairkan Dana Petani</span>
                    </button>
                  </div>
                ) : null}
              </form>

              {/* Card 3: Kalkulator HPP per Porsi (Collapsible Accordion) */}
              <section className="tonal-card p-0 overflow-hidden">
                <button
                  type="button"
                  aria-expanded={hppOpen}
                  onClick={() => setHppOpen((v) => !v)}
                  className="w-full p-5 flex items-center justify-between gap-3 bg-transparent border-none text-left cursor-pointer"
                  style={{ color: "var(--md-sys-color-on-surface)" }}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: "var(--md-sys-color-surface-container-high)",
                        color: "var(--md-sys-color-primary)",
                      }}
                    >
                      <Calculator className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <div className="font-display text-sm font-extrabold">
                        Hitung Biaya Bahan per Porsi
                      </div>
                      <div
                        className="text-xs num mt-0.5"
                        style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                      >
                        Estimasi {formatRupiah(hppPerPortion)} per porsi (hemat{" "}
                        {formatRupiah(savingPerPortion)} per porsi)
                      </div>
                    </div>
                  </div>
                  <ChevronDown
                    className="w-5 h-5 shrink-0 transition-transform"
                    style={{
                      transform: hppOpen ? "rotate(180deg)" : "rotate(0deg)",
                      color: "var(--md-sys-color-on-surface-variant)",
                    }}
                    aria-hidden="true"
                  />
                </button>

                <div className="m3-accordion" data-open={hppOpen}>
                  <div>
                    <div
                      className="px-5 pb-5 pt-4 space-y-4"
                      style={{
                        borderTop:
                          "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 45%, transparent)",
                      }}
                    >
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label
                          htmlFor="hppY"
                          className="text-xs font-semibold block"
                          style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                        >
                          Rendemen Matang (%)
                        </label>
                        <input
                          id="hppY"
                          type="number"
                          min={20}
                          max={100}
                          value={yieldPct}
                          onChange={(e) =>
                            setYieldPct(
                              Math.max(20, Math.min(100, Number(e.target.value) || 85))
                            )
                          }
                          className="m3-input num w-full"
                        />
                      </div>
                      <div className="space-y-1">
                        <label
                          htmlFor="hppG"
                          className="text-xs font-semibold block"
                          style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                        >
                          Takaran per Porsi (gram)
                        </label>
                        <input
                          id="hppG"
                          type="number"
                          min={5}
                          max={500}
                          step={5}
                          value={gramsPerPortion}
                          onChange={(e) =>
                            setGramsPerPortion(Math.max(5, Number(e.target.value) || 25))
                          }
                          className="m3-input num w-full"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      <div
                        className="p-3 rounded-2xl"
                        style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
                      >
                        <div
                          className="text-xs"
                          style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                        >
                          Berat Matang
                        </div>
                        <div className="font-display num text-base font-extrabold mt-0.5">
                          {cookedWeightKg} kg
                        </div>
                      </div>
                      <div
                        className="p-3 rounded-2xl"
                        style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
                      >
                        <div
                          className="text-xs"
                          style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                        >
                          Jumlah Porsi
                        </div>
                        <div className="font-display num text-base font-extrabold mt-0.5">
                          {estimatedPortions.toLocaleString("id-ID")}
                        </div>
                      </div>
                      <div
                        className="p-3 rounded-2xl"
                        style={{
                          backgroundColor: "var(--md-sys-color-primary-container)",
                          color: "var(--md-sys-color-on-primary-container)",
                        }}
                      >
                        <div className="text-xs opacity-85">Biaya per Porsi</div>
                        <div className="font-display num text-base font-extrabold mt-0.5">
                          {formatRupiah(hppPerPortion)}
                        </div>
                      </div>
                      <div
                        className="p-3 rounded-2xl"
                        style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
                      >
                        <div
                          className="text-xs"
                          style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                        >
                          Hemat per Porsi
                        </div>
                        <div
                          className="font-display num text-base font-extrabold mt-0.5"
                          style={{ color: "var(--md-sys-color-primary)" }}
                        >
                          {formatRupiah(savingPerPortion)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
                </div>
              </section>

              {/* Card 4: Pusat Resolusi Komplain Barang Segar (SLA < 12 Jam) */}
              {canComplain || (order.complaints && order.complaints.length > 0) ? (
                <section className="tonal-card p-0 overflow-hidden">
                  <button
                    type="button"
                    aria-expanded={cmpOpen}
                    onClick={() => setCmpOpen((v) => !v)}
                    className="w-full p-5 flex items-center justify-between gap-3 bg-transparent border-none text-left cursor-pointer"
                    style={{ color: "var(--md-sys-color-on-surface)" }}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: "var(--md-sys-color-surface-container-high)",
                          color: "var(--md-sys-color-tertiary)",
                        }}
                      >
                        <AlertCircle className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div>
                        <div className="font-display text-sm font-extrabold">
                          Komplain Barang Rusak atau Kurang (Maks. 12 Jam)
                        </div>
                        <div
                          className="text-xs mt-0.5"
                          style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                        >
                          {order.complaints?.length
                            ? `${order.complaints.length} laporan klaim tercatat`
                            : "Laporkan barang busuk, susut, atau tidak sesuai mutu"}
                        </div>
                      </div>
                    </div>
                    <ChevronDown
                      className="w-5 h-5 shrink-0 transition-transform"
                      style={{
                        transform: cmpOpen ? "rotate(180deg)" : "rotate(0deg)",
                        color: "var(--md-sys-color-on-surface-variant)",
                      }}
                      aria-hidden="true"
                    />
                  </button>

                  {cmpOpen ? (
                    <div
                      className="px-5 pb-5 pt-4 space-y-4"
                      style={{
                        borderTop:
                          "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 45%, transparent)",
                      }}
                    >
                      {canComplain ? (
                        <form onSubmit={handleSubmitComplaint} className="space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label htmlFor="cmpCat" className="text-xs font-semibold block">
                                Jenis Kendala
                              </label>
                              <select
                                id="cmpCat"
                                value={cmpCategory}
                                onChange={(e) =>
                                  setCmpCategory(
                                    e.target.value as
                                      | "BUSUK"
                                      | "SUSUT_BERAT"
                                      | "MUTU_TIDAK_SESUAI"
                                  )
                                }
                                className="m3-input w-full"
                              >
                                <option value="BUSUK">Barang Busuk / Rusak</option>
                                <option value="SUSUT_BERAT">Susut Berat Berlebih</option>
                                <option value="MUTU_TIDAK_SESUAI">
                                  Mutu Tidak Sesuai Grade
                                </option>
                              </select>
                            </div>
                            <div className="space-y-1">
                              <label htmlFor="cmpKg" className="text-xs font-semibold block">
                                Estimasi Berat Terdampak (kg)
                              </label>
                              <input
                                id="cmpKg"
                                type="number"
                                min={0.5}
                                step="0.5"
                                required
                                value={cmpKg}
                                onChange={(e) =>
                                  setCmpKg(Math.max(0.5, Number(e.target.value) || 0.5))
                                }
                                className="m3-input num w-full"
                              />
                            </div>
                          </div>
                          <div className="space-y-1">
                            <label htmlFor="cmpDesc" className="text-xs font-semibold block">
                              Kronologi Singkat
                            </label>
                            <textarea
                              id="cmpDesc"
                              rows={2}
                              required
                              minLength={5}
                              value={cmpDesc}
                              onChange={(e) => setCmpDesc(e.target.value)}
                              placeholder="Contoh: 4 kg cabai bagian bawah karung lembek saat tiba"
                              className="m3-input w-full py-2"
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <input
                              type="file"
                              accept="image/*"
                              aria-label="Foto bukti komplain"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) void compressEvidencePhoto(f, setCmpPhoto, "complaint");
                              }}
                              className="text-xs"
                            />
                            <button
                              type="submit"
                              disabled={cmpSubmitting}
                              className="m3-btn m3-btn-filled m3-btn-sm"
                            >
                              {cmpSubmitting ? "Mengirim..." : "Kirim Klaim Komplain"}
                            </button>
                          </div>
                        </form>
                      ) : null}

                      {order.complaints && order.complaints.length > 0 ? (
                        <div className="space-y-2.5">
                          {order.complaints.map((cm) => (
                            <div
                              key={cm.complaint_id}
                              className="rounded-[18px] p-4 space-y-1.5"
                              style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="font-display text-sm font-bold">
                                  {cm.category.replaceAll("_", " ")} ({cm.damaged_kg} kg)
                                </span>
                                <StatusBadge status={cm.status} mode="hilir" />
                              </div>
                              <div
                                className="text-sm"
                                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                              >
                                {cm.description}
                              </div>
                              <div
                                className="text-xs num"
                                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                              >
                                Perkiraan pengembalian: {formatRupiah(cm.claim_amount)}, batas
                                penanganan {formatDateIndo(cm.sla_deadline)}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </section>
              ) : null}
            </div>

            {/* RIGHT COLUMN (5 cols): Calm Sticky Financial Receipt & Disciplined Actions */}
            <aside className="lg:col-span-5 lg:sticky lg:top-4 tonal-card space-y-5">
              <h2 className="text-[17px] font-extrabold m-0">Rincian Biaya Nota</h2>

              <div className="space-y-2.5 text-sm num">
                {order.allocations.map((al) => {
                  const w = Number(weights[al.allocation_id] ?? al.allocated_kg);
                  return (
                    <div key={al.allocation_id} className="flex justify-between gap-3">
                      <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                        {al.farmer_alias} ({w} kg)
                      </span>
                      <strong style={{ color: "var(--md-sys-color-on-surface)" }}>
                        {formatRupiah(w * order.agreed_price_per_kg)}
                      </strong>
                    </div>
                  );
                })}
                <div className="flex justify-between gap-3">
                  <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                    Ongkir ({fleetLabel(order.fleet_type)})
                  </span>
                  <strong style={{ color: "var(--md-sys-color-on-surface)" }}>
                    {shippingCost ? formatRupiah(shippingCost) : "Rp0"}
                  </strong>
                </div>
                <div className="flex justify-between gap-3">
                  <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                    Biaya Layanan
                  </span>
                  <strong style={{ color: "var(--md-sys-color-primary)" }}>Rp0</strong>
                </div>
              </div>

              <div
                className="pt-4 flex justify-between items-baseline gap-2 num"
                style={{
                  borderTop:
                    "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 50%, transparent)",
                }}
              >
                <span className="font-display text-sm font-bold">Total Tagihan</span>
                <strong
                  className="font-display text-[22px] font-extrabold"
                  style={{ color: "var(--md-sys-color-primary)" }}
                >
                  {formatRupiah(grandTotal)}
                </strong>
              </div>

              {/* Escrow Status Sub-Card */}
              <div
                className="rounded-[20px] p-4 space-y-2.5 text-sm num"
                style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold">
                    <ShieldCheck
                      className="w-4 h-4 shrink-0"
                      style={{ color: "var(--md-sys-color-primary)" }}
                      aria-hidden="true"
                    />
                    <span>Rekening Bersama</span>
                  </span>
                  <StatusBadge
                    status={order.escrow_status || "ESCROW_LOCKED"}
                    mode="hilir"
                  />
                </div>

                <div className="flex justify-between gap-2">
                  <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                    {dpPercent === 100
                      ? `Dibayar Lunas (${paymentMethodLabel})`
                      : `Uang Muka (${dpPercent}% via ${paymentMethodLabel})`}
                  </span>
                  <strong style={{ color: "var(--md-sys-color-on-surface)" }}>
                    {formatRupiah(dpAmount)}
                  </strong>
                </div>

                {dpPercent < 100 && order.order_status !== "CANCELLED" ? (
                  <div className="flex justify-between gap-2">
                    <span style={{ color: "var(--md-sys-color-on-surface-variant)" }}>
                      Sisa Pelunasan
                    </span>
                    <strong style={{ color: "var(--md-sys-color-on-surface)" }}>
                      {formatRupiah(remainingBalance)}
                    </strong>
                  </div>
                ) : null}

                {order.escrow_ref_code ? (
                  <div
                    className="font-mono-code text-xs pt-1"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    Kode Bayar: {order.escrow_ref_code}
                  </div>
                ) : null}
              </div>

              {/* Disciplined Action Hierarchy: 1 Primary -> Calm Utilities -> Demoted Cancel */}
              <div className="space-y-3 pt-1">
                {canPayFullEscrow ? (
                  <button
                    type="button"
                    disabled={payingEscrow}
                    onClick={() => void handlePayFullEscrow()}
                    className="m3-btn m3-btn-filled m3-btn-lg w-full"
                  >
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {payingEscrow ? "Memproses..." : "Lunasi Pembayaran (100%)"}
                    </span>
                  </button>
                ) : order.order_status === "COMPLETED" && !reviewed ? (
                  <button
                    type="button"
                    onClick={() => setReviewOpen(true)}
                    className="m3-btn m3-btn-filled m3-btn-lg w-full"
                  >
                    <Star className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>Beri Ulasan Petani</span>
                  </button>
                ) : null}

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handlePrintPDF}
                    className="m3-btn m3-btn-tonal m3-btn-sm"
                  >
                    <Printer className="w-4 h-4" aria-hidden="true" />
                    <span>Cetak PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadCSV}
                    className="m3-btn m3-btn-tonal m3-btn-sm"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>Unduh CSV</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleOpenOrderChat}
                  className="m3-btn m3-btn-outlined w-full"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>Chat Petani</span>
                </button>

                {canCancelOrder ? (
                  <div
                    className="pt-2"
                    style={{
                      borderTop:
                        "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 40%, transparent)",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setCancelOpen(true)}
                      className="m3-btn m3-btn-danger-text m3-btn-sm w-full"
                    >
                      Batalkan Pesanan
                    </button>
                  </div>
                ) : null}
              </div>
            </aside>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={cancelOpen}
        title="Batalkan Pesanan?"
        description="Kuota stok kembali ke petani dan dana pembayaran Anda dikembalikan penuh."
        items={[
          { label: "Alasan", value: cancelReason || "-" },
          {
            label: "Dana Dikembalikan",
            value: formatRupiah(order?.escrow_locked_amount || order?.escrow_dp_amount || 0),
            highlight: true,
          },
        ]}
        confirmLabel="Ya, Batalkan"
        tone="danger"
        busy={cancelling}
        onConfirm={executeCancel}
        onCancel={() => setCancelOpen(false)}
      />

      <ConfirmDialog
        open={confirmHandoverOpen}
        title="Kunci Serah Terima?"
        description="Total berat aktual akan dipakai untuk menerbitkan nota resmi dan membagi dana ke tiap petani."
        items={
          order
            ? [
                { label: "No. Nota", value: order.invoice_number },
                { label: "Total Berat Aktual", value: `${liveTotalWeight} kg` },
                {
                  label: "Total Pembayaran",
                  value: formatRupiah(liveTotalValue),
                  highlight: true,
                },
              ]
            : []
        }
        confirmLabel="Kunci"
        busy={submitting}
        onConfirm={executeHandover}
        onCancel={() => setConfirmHandoverOpen(false)}
      />

      <ReviewDialog
        open={Boolean(reviewOpen && order)}
        productName={prod?.name || order?.commodity || ""}
        farmerName={prod?.farmerName || "Petani Mitra Jabar"}
        onSubmit={async (rating, text) => {
          if (!order) return;
          try {
            await submitProductReview({
              orderId: order.order_id,
              slug: normalizeSlug(order.commodity),
              buyerName: user?.name || "Buyer Bisnis",
              rating,
              text,
            });
            showSnack(`Ulasan untuk ${order.commodity} berhasil dikirim`);
            setReviewOpen(false);
            await loadOrder();
          } catch (err) {
            showSnack(
              err instanceof Error ? err.message : "Gagal mengirim ulasan."
            );
          }
        }}
        onCancel={() => setReviewOpen(false)}
      />
    </AppShell>
  );
}

export default function BuyerOrderDetailPage() {
  return (
    <Suspense
      fallback={
        <div
          className="min-h-screen flex items-center justify-center p-6 text-base font-medium"
          style={{ backgroundColor: "var(--m3-bg)", color: "var(--m3-ink)" }}
        >
          Memuat detail nota...
        </div>
      }
    >
      <BuyerOrderDetailContent />
    </Suspense>
  );
}
