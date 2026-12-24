"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calculator,
  Check,
  ChevronDown,
  Download,
  MessageCircle,
  Printer,
  Repeat,
  ShoppingCart,
  Star,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ReviewDialog } from "@/components/ReviewDialog";
import { StatusBadge, fleetLabel, formatDateIndo } from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { buyerApi, formatRupiah, publicApi } from "@/lib/api";
import { normalizeSlug } from "@/lib/marketplace";
import type { BuyerOrderDetail, HandoverResult, MarketBenchmark } from "@/types/api";

function BuyerOrderDetailContent() {
  const { user } = useAuth();
  const {
    products,
    cart,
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
  const [cancelReason, setCancelReason] = useState("Perubahan jadwal operasional dapur");
  const [cancelling, setCancelling] = useState(false);
  const [payingEscrow, setPayingEscrow] = useState(false);
  const [cmpOpen, setCmpOpen] = useState(false);
  const [cmpCategory, setCmpCategory] = useState<"BUSUK" | "SUSUT_BERAT" | "MUTU_TIDAK_SESUAI">("BUSUK");
  const [cmpKg, setCmpKg] = useState<number>(2);
  const [cmpDesc, setCmpDesc] = useState("");
  const [cmpPhoto, setCmpPhoto] = useState("");
  const [cmpSubmitting, setCmpSubmitting] = useState(false);

  const compressEvidencePhoto = (file: File, onDone: (dataUrl: string) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const scale = Math.min(1, 640 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
        onDone(canvas.toDataURL("image/jpeg", 0.65));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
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
    <div class="total-row"><span>Ongkos Kirim</span><strong>Konfirmasi Armada</strong></div>
    <div class="total-grand"><span>Total</span><span>${formatRupiah(liveTotalValue)}</span></div>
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

  const rightPanel = order ? (
    <div
      className="p-6 rounded-[26px] space-y-4"
      style={{
        backgroundColor: "var(--m3-surface)",
        boxShadow: "var(--m3-elev-1)",
      }}
    >
      <div className="text-lg font-medium">Rincian Biaya Nota</div>
      <div className="space-y-2.5 text-base">
        {order.allocations.map((al) => {
          const w = Number(weights[al.allocation_id] ?? al.allocated_kg);
          return (
            <div key={al.allocation_id} className="flex justify-between gap-2">
              <span style={{ color: "var(--m3-ink-sub)" }}>
                {al.farmer_alias} ({w} kg)
              </span>
              <span className="num font-medium">
                {formatRupiah(w * order.agreed_price_per_kg)}
              </span>
            </div>
          );
        })}
        <div className="flex justify-between">
          <span style={{ color: "var(--m3-ink-sub)" }}>Biaya Layanan</span>
          <span className="num font-medium" style={{ color: "var(--m3-green-ink)" }}>
            Rp0
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span style={{ color: "var(--m3-ink-sub)" }}>
            Ongkir ({fleetLabel(order.fleet_type)})
          </span>
          <span className="num font-medium">
            {order.shipping_cost ? formatRupiah(order.shipping_cost) : "Rp0"}
          </span>
        </div>
        {order.collection_hub ? (
          <div className="flex justify-between gap-2 text-xs">
            <span style={{ color: "var(--m3-ink-sub)" }}>Titik Kumpul</span>
            <span className="text-right font-medium">{order.collection_hub}</span>
          </div>
        ) : null}
        <div
          className="pt-2 mt-2 space-y-1.5 text-sm"
          style={{ borderTop: "1px solid var(--m3-divider)" }}
        >
          <div className="flex items-center justify-between gap-2">
            <span style={{ color: "var(--m3-ink-sub)" }}>Keamanan Dana</span>
            <StatusBadge status={order.escrow_status || "ESCROW_LOCKED"} mode="hilir" />
          </div>
          <div className="flex justify-between gap-2">
            <span style={{ color: "var(--m3-ink-sub)" }}>
              Uang Muka ({order.escrow_dp_percent || 30}% • {(order.escrow_payment_method || "QRIS").replace("_", " ")})
            </span>
            <span className="num font-medium">
              {formatRupiah(order.escrow_dp_amount || 0)}
            </span>
          </div>
          {order.escrow_ref_code ? (
            <div className="text-xs num" style={{ color: "var(--m3-ink-muted)" }}>
              Kode Pembayaran: {order.escrow_ref_code}
            </div>
          ) : null}
        </div>
      </div>
      {order.escrow_status === "ESCROW_LOCKED" && (order.escrow_dp_percent || 30) < 100 && order.order_status !== "CANCELLED" && order.order_status !== "COMPLETED" ? (
        <button
          type="button"
          disabled={payingEscrow}
          onClick={() => void handlePayFullEscrow()}
          className="m3-btn m3-btn-tonal w-full"
        >
          <span>{payingEscrow ? "Memproses..." : "Lunasi Pembayaran (100%)"}</span>
        </button>
      ) : null}
      {canCancelOrder ? (
        <button
          type="button"
          onClick={() => setCancelOpen(true)}
          className="m3-btn w-full"
          style={{ backgroundColor: "var(--m3-red-bg)", color: "var(--m3-red-ink)" }}
        >
          Batalkan Pesanan
        </button>
      ) : null}
      <div className="grid grid-cols-2 gap-2.5 pt-2">
        <button
          type="button"
          onClick={handlePrintPDF}
          className="m3-btn m3-btn-filled"
        >
          <Printer className="w-4 h-4" aria-hidden="true" />
          <span>Cetak PDF</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadCSV}
          className="m3-btn m3-btn-tonal"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Unduh CSV</span>
        </button>
      </div>
      <button
        type="button"
        onClick={handleOpenOrderChat}
        className="m3-btn m3-btn-primary-tonal w-full"
      >
        <MessageCircle className="w-4 h-4" aria-hidden="true" />
        <span>Chat Petani</span>
      </button>
    </div>
  ) : undefined;

  return (
    <AppShell requiredRole="BUYER" showTopBar={false} rightPanel={rightPanel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/buyer/orders"
          className="m3-btn m3-btn-outlined"
          style={{ padding: "0 18px" }}
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Pesanan</span>
        </Link>
        <div className="flex flex-wrap gap-2">
          <Link href={reorderHref} className="m3-btn m3-btn-tonal">
            <Repeat className="w-4 h-4" aria-hidden="true" />
            <span>Pesan Lagi</span>
          </Link>
          <Link href="/buyer/cart" className="m3-btn m3-btn-primary-tonal">
            <ShoppingCart className="w-4 h-4" aria-hidden="true" />
            <span>Keranjang{cart.length > 0 ? ` (${cart.length})` : ""}</span>
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="p-6 rounded-[24px]" style={{ backgroundColor: "var(--m3-surface)" }}>
          Memuat detail nota...
        </div>
      ) : !order ? (
        <div role="alert" className="p-5 rounded-[24px] m3-guard-red text-base font-medium">
          {error || "Pesanan tidak ditemukan."}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-medium m-0">
                Nota Pesanan {order.commodity}
              </h1>
              <div
                className="num text-3xl font-semibold mt-1"
                style={{ color: "var(--m3-primary)" }}
              >
                {formatRupiah(liveTotalValue)}
              </div>
              <div className="text-sm mt-0.5" style={{ color: "var(--m3-ink-sub)" }}>
                Nomor {order.invoice_number} dengan berat aktual {liveTotalWeight} kg (
                {formatDateIndo(order.delivery_date)})
              </div>
            </div>

            {order.order_status === "COMPLETED" && !reviewed ? (
              <button
                type="button"
                onClick={() => setReviewOpen(true)}
                className="m3-btn m3-btn-primary-tonal"
              >
                <Star
                  className="w-4 h-4 fill-current"
                  style={{ color: "#E3A008" }}
                  aria-hidden="true"
                />
                <span>Beri Ulasan Petani</span>
              </button>
            ) : reviewed ? (
              <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium m3-guard-green">
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Ulasan Sudah Dikirim</span>
              </span>
            ) : null}
          </div>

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

          {/* Transparansi Penggantian Stok Otomatis (H-3 Re-Pooling) */}
          {order.repooling_history && order.repooling_history.length > 0 ? (
            <div className="p-4 rounded-[20px] m3-guard-yellow space-y-1.5">
              <div className="text-base font-medium">
                Catatan Penggantian Stok Otomatis
              </div>
              {order.repooling_history.map((h, i) => (
                <div key={i} className="text-sm">
                  <strong>{formatDateIndo(h.timestamp)}:</strong> {h.note}
                </div>
              ))}
            </div>
          ) : null}

          {/* Info Alamat & Catatan Armada */}
          <div
            className="p-4 rounded-[20px] flex flex-wrap items-center justify-between gap-3 text-sm"
            style={{ backgroundColor: "var(--m3-surface-low)" }}
          >
            <div>
              <span style={{ color: "var(--m3-ink-sub)" }}>Alamat Kirim:</span>{" "}
              <strong>{displayAddress}</strong>
            </div>
            {displayNote ? (
              <div>
                <span style={{ color: "var(--m3-ink-sub)" }}>Catatan:</span>{" "}
                {displayNote}
              </div>
            ) : null}
          </div>

          {/* Timbang Aktual Barang Tiba */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setConfirmHandoverOpen(true);
            }}
            className="space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-medium m-0">Timbang Aktual Barang Tiba</h2>
              {order.order_status === "CONFIRMED_FOR_HARVEST" ? (
                <button
                  type="button"
                  onClick={handleMatchAllQuota}
                  className="m3-btn m3-btn-text"
                >
                  Sesuai Kuota
                </button>
              ) : null}
            </div>

            <div className="m3-group">
              {order.allocations.map((al) => {
                const w = Number(weights[al.allocation_id] ?? al.allocated_kg);
                const share =
                  liveTotalWeight > 0 ? ((w / liveTotalWeight) * 100).toFixed(1) : "0";
                const canWeigh = order.order_status === "CONFIRMED_FOR_HARVEST";
                return (
                  <div
                    key={al.allocation_id}
                    className="m3-group-item flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-medium">
                          {al.farmer_alias}
                        </span>
                        <StatusBadge status={al.allocation_status} mode="hilir" />
                      </div>
                      <div
                        className="text-sm num mt-0.5"
                        style={{ color: "var(--m3-ink-sub)" }}
                      >
                        Kuota {al.allocated_kg} kg ({share}%) senilai{" "}
                        {formatRupiah(w * order.agreed_price_per_kg)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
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
                      />
                      <span className="text-base" style={{ color: "var(--m3-ink-sub)" }}>
                        kg
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {order.order_status === "CONFIRMED_FOR_HARVEST" ? (
              <div className="space-y-3">
                <div
                  className="p-4 rounded-[20px] space-y-3"
                  style={{
                    backgroundColor: needsDualSignoff
                      ? "var(--m3-yellow-bg)"
                      : "var(--m3-surface-low)",
                    color: needsDualSignoff ? "var(--m3-yellow-ink)" : "var(--m3-ink)",
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold">
                      Bukti Timbangan &amp; Kode Kurir
                    </span>
                    <span className="text-xs num font-medium">
                      Selisih timbangan: {shrinkagePct.toFixed(1)}%
                      {needsDualSignoff ? " (Wajib foto & kode kurir)" : " (Batas normal ≤3%)"}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="otpIn" className="text-xs font-medium block">
                        Kode Verifikasi Kurir (6 angka) {order.handover_otp ? `(Kode contoh: ${order.handover_otp})` : ""}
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
                      <label htmlFor="scalePhoto" className="text-xs font-medium block">
                        Foto Indikator Timbangan {needsDualSignoff ? "(Wajib)" : "(Opsional)"}
                      </label>
                      <input
                        id="scalePhoto"
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) compressEvidencePhoto(f, setHandoverPhoto);
                        }}
                        className="block w-full text-xs"
                      />
                      {handoverPhoto ? (
                        <span className="text-xs font-medium" style={{ color: "var(--m3-green-ink)" }}>
                          Foto bukti siap dikirim
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="m3-btn m3-btn-filled w-full"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Selesaikan Pesanan &amp; Cairkan Dana Petani</span>
                </button>
              </div>
            ) : order.order_status === "CANCELLED" ? (
              <div className="p-4 rounded-[20px] m3-guard-red text-base">
                Pesanan dibatalkan: {order.cancel_reason || "sebelum konfirmasi panen"}. Dana pembayaran Anda dikembalikan.
              </div>
            ) : order.order_status === "COMPLETED" ? (
              <div className="p-4 rounded-[20px] m3-guard-green flex flex-wrap items-center justify-between gap-3">
                <span className="text-base font-medium">
                  Serah terima selesai dan dana telah dibagi sesuai berat aktual.
                </span>
                {!reviewed ? (
                  <button
                    type="button"
                    onClick={() => setReviewOpen(true)}
                    className="m3-btn m3-btn-filled"
                  >
                    Beri Ulasan
                  </button>
                ) : null}
              </div>
            ) : (
              <div className="p-4 rounded-[20px] m3-guard-yellow text-base">
                Menunggu konfirmasi petani sebelum timbangan aktual dapat dikunci.
              </div>
            )}
          </form>

          {/* Kalkulator HPP per Porsi Dapur (Collapsible Accordion matching mockup) */}
          <section
            className="rounded-[24px] overflow-hidden"
            style={{
              backgroundColor: "var(--m3-surface)",
              boxShadow: "var(--m3-elev-1)",
            }}
          >
            <button
              type="button"
              aria-expanded={hppOpen}
              onClick={() => setHppOpen((v) => !v)}
              className="w-full p-5 flex items-center justify-between gap-3 bg-transparent border-none text-left cursor-pointer"
              style={{ color: "var(--m3-ink)" }}
            >
              <div className="flex items-center gap-3">
                <Calculator
                  className="w-5 h-5 shrink-0"
                  style={{ color: "var(--m3-primary)" }}
                  aria-hidden="true"
                />
                <div>
                  <div className="text-base font-medium">
                    Hitung Biaya Bahan per Porsi
                  </div>
                  <div className="text-sm num" style={{ color: "var(--m3-ink-sub)" }}>
                    Estimasi {formatRupiah(hppPerPortion)} per porsi (hemat{" "}
                    {formatRupiah(savingPerPortion)} per porsi)
                  </div>
                </div>
              </div>
              <ChevronDown
                className="w-5 h-5 shrink-0 transition-transform"
                style={{
                  transform: hppOpen ? "rotate(180deg)" : "rotate(0deg)",
                  color: "var(--m3-ink-sub)",
                }}
                aria-hidden="true"
              />
            </button>

            {hppOpen ? (
              <div
                className="px-5 pb-5 pt-3 space-y-4"
                style={{ borderTop: "1px solid var(--m3-divider)" }}
              >
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="hppY"
                      className="text-xs font-medium block"
                      style={{ color: "var(--m3-ink-sub)" }}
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
                        setYieldPct(Math.max(20, Math.min(100, Number(e.target.value) || 85)))
                      }
                      className="m3-input num w-full"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="hppG"
                      className="text-xs font-medium block"
                      style={{ color: "var(--m3-ink-sub)" }}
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
                    style={{ backgroundColor: "var(--m3-surface-low)" }}
                  >
                    <div className="text-xs" style={{ color: "var(--m3-ink-sub)" }}>
                      Berat Matang
                    </div>
                    <div className="num text-base font-semibold mt-0.5">
                      {cookedWeightKg} kg
                    </div>
                  </div>
                  <div
                    className="p-3 rounded-2xl"
                    style={{ backgroundColor: "var(--m3-surface-low)" }}
                  >
                    <div className="text-xs" style={{ color: "var(--m3-ink-sub)" }}>
                      Jumlah Porsi
                    </div>
                    <div className="num text-base font-semibold mt-0.5">
                      {estimatedPortions.toLocaleString("id-ID")}
                    </div>
                  </div>
                  <div
                    className="p-3 rounded-2xl"
                    style={{
                      backgroundColor: "var(--m3-primary-container)",
                      color: "var(--m3-on-primary-container)",
                    }}
                  >
                    <div className="text-xs opacity-85">Biaya per Porsi</div>
                    <div className="num text-base font-semibold mt-0.5">
                      {formatRupiah(hppPerPortion)}
                    </div>
                  </div>
                  <div className="p-3 rounded-2xl m3-guard-green">
                    <div className="text-xs">Hemat per Porsi</div>
                    <div className="num text-base font-semibold mt-0.5">
                      {formatRupiah(savingPerPortion)}
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </section>

          {/* Pusat Resolusi Komplain Barang Segar (SLA < 12 Jam) */}
          {canComplain || (order.complaints && order.complaints.length > 0) ? (
            <section
              className="rounded-[24px] overflow-hidden"
              style={{
                backgroundColor: "var(--m3-surface)",
                boxShadow: "var(--m3-elev-1)",
              }}
            >
              <button
                type="button"
                aria-expanded={cmpOpen}
                onClick={() => setCmpOpen((v) => !v)}
                className="w-full p-5 flex items-center justify-between gap-3 bg-transparent border-none text-left cursor-pointer"
                style={{ color: "var(--m3-ink)" }}
              >
                <div>
                  <div className="text-base font-medium">
                    Komplain Barang Rusak atau Kurang (Proses Maks. 12 Jam)
                  </div>
                  <div className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                    {order.complaints?.length
                      ? `${order.complaints.length} laporan klaim tercatat`
                      : "Laporkan barang busuk, susut, atau tidak sesuai mutu"}
                  </div>
                </div>
                <ChevronDown
                  className="w-5 h-5 shrink-0 transition-transform"
                  style={{
                    transform: cmpOpen ? "rotate(180deg)" : "rotate(0deg)",
                    color: "var(--m3-ink-sub)",
                  }}
                  aria-hidden="true"
                />
              </button>

              {cmpOpen ? (
                <div
                  className="px-5 pb-5 pt-3 space-y-4"
                  style={{ borderTop: "1px solid var(--m3-divider)" }}
                >
                  {canComplain ? (
                    <form onSubmit={handleSubmitComplaint} className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label htmlFor="cmpCat" className="text-xs font-medium block">
                            Jenis Kendala
                          </label>
                          <select
                            id="cmpCat"
                            value={cmpCategory}
                            onChange={(e) =>
                              setCmpCategory(
                                e.target.value as "BUSUK" | "SUSUT_BERAT" | "MUTU_TIDAK_SESUAI"
                              )
                            }
                            className="m3-input w-full"
                          >
                            <option value="BUSUK">Barang Busuk / Rusak</option>
                            <option value="SUSUT_BERAT">Susut Berat Berlebih</option>
                            <option value="MUTU_TIDAK_SESUAI">Mutu Tidak Sesuai Grade</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label htmlFor="cmpKg" className="text-xs font-medium block">
                            Estimasi Berat Terdampak (kg)
                          </label>
                          <input
                            id="cmpKg"
                            type="number"
                            min={0.5}
                            step="0.5"
                            required
                            value={cmpKg}
                            onChange={(e) => setCmpKg(Math.max(0.5, Number(e.target.value) || 0.5))}
                            className="m3-input num w-full"
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="cmpDesc" className="text-xs font-medium block">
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
                            if (f) compressEvidencePhoto(f, setCmpPhoto);
                          }}
                          className="text-xs"
                        />
                        <button
                          type="submit"
                          disabled={cmpSubmitting}
                          className="m3-btn m3-btn-filled"
                        >
                          {cmpSubmitting ? "Mengirim..." : "Kirim Klaim Komplain"}
                        </button>
                      </div>
                    </form>
                  ) : null}

                  {order.complaints && order.complaints.length > 0 ? (
                    <div className="m3-group">
                      {order.complaints.map((cm) => (
                        <div key={cm.complaint_id} className="m3-group-item space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-sm font-medium">
                              {cm.category.replaceAll("_", " ")} • {cm.damaged_kg} kg
                            </span>
                            <StatusBadge status={cm.status} mode="hilir" />
                          </div>
                          <div className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                            {cm.description}
                          </div>
                          <div className="text-xs num" style={{ color: "var(--m3-ink-muted)" }}>
                            Perkiraan pengembalian dana: {formatRupiah(cm.claim_amount)} • Batas penanganan:{" "}
                            {formatDateIndo(cm.sla_deadline)}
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
