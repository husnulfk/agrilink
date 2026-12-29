"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Repeat } from "lucide-react";
import { downloadOrderCsvFallback, printOrderReceipt } from "@/lib/orderReceipt";
import { AppShell } from "@/components/AppShell";
import { OrderDialogs } from "@/components/orders/OrderDialogs";
import { OrderHandoverSection } from "@/components/orders/OrderHandoverSection";
import { OrderHeroTracker } from "@/components/orders/OrderHeroTracker";
import { OrderHppAndComplaint } from "@/components/orders/OrderHppAndComplaint";
import { OrderReceiptAside } from "@/components/orders/OrderReceiptAside";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { buyerApi, formatRupiah, mediaApi, publicApi, resolveMediaUrl } from "@/lib/api";
import { compressEvidenceBlob } from "@/lib/activity";
import { normalizeSlug } from "@/lib/marketplace";
import type { BuyerOrderDetail, HandoverResult, MarketBenchmark } from "@/types/api";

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

  const compressEvidencePhoto = async (file: File, onDone: (url: string) => void, category: "handover" | "complaint" = "handover") => {
    try {
      const compressed = await compressEvidenceBlob(file);
      try {
        const uploaded = await mediaApi.uploadEvidence(compressed.blob, category, compressed.filename);
        onDone(resolveMediaUrl(uploaded.data?.url) || compressed.dataUrl);
      } catch {
        onDone(compressed.dataUrl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memproses foto bukti.");
    }
  };

  const loadOrder = useCallback(async () => {
    if (!orderId) return;
    try {
      const res = await buyerApi.getOrder(orderId);
      setOrder(res.data);
      const initW: Record<string, number> = {};
      const isCompleted = res.data.order_status === "COMPLETED";
      (res.data.allocations || []).forEach((al) => {
        const hasActual =
          typeof al.actual_weight_kg === "number" && al.actual_weight_kg >= 0;
        initW[al.allocation_id] =
          isCompleted && hasActual && al.actual_weight_kg !== undefined
            ? al.actual_weight_kg
            : al.allocated_kg;
      });
      setWeights(initW);
      publicApi.benchmark(normalizeSlug(res.data.commodity)).then((bRes) => setBenchmark(bRes.data || null)).catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat detail nota. Periksa koneksi internet Anda.");
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    if (user?.role === "BUYER") Promise.resolve().then(() => loadOrder());
  }, [user, loadOrder]);

  const handleMatchAllQuota = () => {
    if (!order) return;
    const matched: Record<string, number> = {};
    order.allocations.forEach((al) => { matched[al.allocation_id] = al.allocated_kg; });
    setWeights(matched);
    showSnack("Semua berat disamakan dengan kuota kontrak");
  };

  const executeHandover = async () => {
    if (!order) return;
    setSubmitting(true);
    setError(null);
    try {
      const deliveries = order.allocations.map((al) => ({ allocation_id: al.allocation_id, actual_weight_kg: Number(weights[al.allocation_id] ?? al.allocated_kg) }));
      const res = await buyerApi.completeHandover(order.order_id, deliveries, handoverPhoto || undefined, handoverOtp.trim() || undefined);
      setHandoverRes(res.data);
      setConfirmHandoverOpen(false);
      showSnack("Serah terima dan nota resmi berhasil dikunci");
      await loadOrder();
    } catch (err) {
      setConfirmHandoverOpen(false);
      setError(err instanceof Error ? err.message : "Konfirmasi serah terima belum bisa diproses. Pastikan semua petani sudah menyetujui kuota.");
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
    ? order.allocations.reduce((sum, al) => {
        const fallbackW =
          order.order_status === "COMPLETED" &&
          typeof al.actual_weight_kg === "number"
            ? al.actual_weight_kg
            : al.allocated_kg;
        return sum + Number(weights[al.allocation_id] ?? fallbackW);
      }, 0)
    : 0;
  const shrinkagePct =
    order && order.total_volume_kg > 0
      ? Math.max(0, ((order.total_volume_kg - liveTotalWeight) / order.total_volume_kg) * 100)
      : 0;
  const needsDualSignoff = shrinkagePct > 3;
  const canCancelOrder = Boolean(
    order &&
      ["WAITING_FARMER_CONFIRMATION", "PARTIAL_FULFILLMENT_OFFERED", "REPOOLING_FAILED"].includes(
        order.order_status
      )
  );
  const canComplain = Boolean(
    order && ["CONFIRMED_FOR_HARVEST", "COMPLETED"].includes(order.order_status)
  );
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
    downloadOrderCsvFallback(
      order,
      user?.name || "Buyer Bisnis",
      weights,
      liveTotalWeight,
      liveTotalValue,
      filename
    );
    showSnack(`File CSV ${order.invoice_number} berhasil diunduh`);
  };

  const handlePrintPDF = () => {
    if (!order) return;
    if (
      printOrderReceipt(
        order,
        user?.name || "Buyer Bisnis",
        weights,
        liveTotalWeight,
        shippingCost,
        grandTotal
      )
    ) {
      showSnack(`Nota PDF ${order.invoice_number} siap dicetak`);
    }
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
        slug: normalizeSlug(order.commodity), orderId: order.order_id, txId: order.invoice_number,
        qtyKg: order.total_volume_kg, buyerName: user?.name || "Buyer AgriLink",
        buyerId: user?.user_id?.slice(0, 12) || "byr_jabar",
        buyerArea: user?.regency || "Kota Bandung", farmerArea: order.origin_area,
      });
      router.push("/chat");
    } catch (err) {
      showSnack(err instanceof Error ? err.message : "Gagal membuka percakapan.");
    }
  };

  const currentStep = order ? getOrderStepIndex(order.order_status) : 1;

  const headerLeft = (
    <div className="flex flex-wrap items-center gap-2">
      <Link href="/buyer/orders" className="m3-btn m3-btn-tonal m3-btn-sm">
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Kembali ke Pesanan</span>
      </Link>
      {order && (order.order_status === "COMPLETED" || order.order_status === "CANCELLED") ? (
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
        <div className="space-y-6" aria-busy="true" aria-label="Memuat detail nota">
          <div className="tonal-card space-y-4">
            <div className="flex gap-2">
              <div className="h-6 w-28 rounded-full animate-pulse bg-[var(--md-sys-color-surface-container-high)]" />
              <div className="h-6 w-36 rounded-full animate-pulse bg-[var(--md-sys-color-surface-container)]" />
            </div>
            <div className="h-8 w-64 max-w-full rounded-xl animate-pulse bg-[var(--md-sys-color-surface-container-high)]" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-8 rounded-xl animate-pulse bg-[var(--md-sys-color-surface-container)]" />
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 tonal-card h-56 animate-pulse" />
            <div className="lg:col-span-5 tonal-card h-56 animate-pulse" />
          </div>
        </div>
      ) : !order ? (
        <div role="alert" className="p-5 rounded-3xl m3-guard-red text-base font-medium">
          {error || "Pesanan tidak ditemukan."}
        </div>
      ) : (
        <div className="space-y-6">
          <OrderHeroTracker
            order={order}
            currentStep={currentStep}
            liveTotalWeight={liveTotalWeight}
            shippingCost={shippingCost}
            grandTotal={grandTotal}
            reviewed={reviewed}
          />

          {error ? (
            <div role="alert" className="p-4 rounded-2xl m3-guard-red text-sm font-medium">{error}</div>
          ) : null}

          {handoverRes ? (
            <div role="status" className="p-4 rounded-2xl m3-guard-green text-sm font-medium">
              Serah terima terkunci: {handoverRes.total_actual_weight_kg} kg senilai{" "}
              {formatRupiah(handoverRes.total_transaction_value)}.
            </div>
          ) : null}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-5">
              <OrderHandoverSection
                order={order}
                displayAddress={displayAddress}
                displayNote={displayNote}
                weights={weights}
                liveTotalWeight={liveTotalWeight}
                needsDualSignoff={needsDualSignoff}
                shrinkagePct={shrinkagePct}
                handoverOtp={handoverOtp}
                handoverPhoto={handoverPhoto}
                submitting={submitting}
                onWeightChange={(id, w) => setWeights((prev) => ({ ...prev, [id]: w }))}
                onMatchAllQuota={handleMatchAllQuota}
                onOtpChange={setHandoverOtp}
                onPhotoSelect={(f) => void compressEvidencePhoto(f, setHandoverPhoto, "handover")}
                onSubmitHandover={() => setConfirmHandoverOpen(true)}
              />

              <OrderHppAndComplaint
                order={order}
                hppOpen={hppOpen}
                onToggleHpp={() => setHppOpen((v) => !v)}
                yieldPct={yieldPct}
                gramsPerPortion={gramsPerPortion}
                cookedWeightKg={cookedWeightKg}
                estimatedPortions={estimatedPortions}
                hppPerPortion={hppPerPortion}
                savingPerPortion={savingPerPortion}
                onYieldChange={setYieldPct}
                onGramsChange={setGramsPerPortion}
                canComplain={canComplain}
                cmpOpen={cmpOpen}
                onToggleCmp={() => setCmpOpen((v) => !v)}
                cmpCategory={cmpCategory}
                cmpKg={cmpKg}
                cmpDesc={cmpDesc}
                cmpSubmitting={cmpSubmitting}
                onCmpCategoryChange={setCmpCategory}
                onCmpKgChange={setCmpKg}
                onCmpDescChange={setCmpDesc}
                onCmpPhotoSelect={(f) => void compressEvidencePhoto(f, setCmpPhoto, "complaint")}
                onSubmitComplaint={handleSubmitComplaint}
              />
            </div>

            <OrderReceiptAside
              order={order}
              weights={weights}
              shippingCost={shippingCost}
              grandTotal={grandTotal}
              dpPercent={dpPercent}
              dpAmount={dpAmount}
              remainingBalance={remainingBalance}
              paymentMethodLabel={paymentMethodLabel}
              canPayFullEscrow={canPayFullEscrow}
              payingEscrow={payingEscrow}
              reviewed={reviewed}
              canCancelOrder={canCancelOrder}
              onPayFullEscrow={() => void handlePayFullEscrow()}
              onOpenReview={() => setReviewOpen(true)}
              onPrintPDF={handlePrintPDF}
              onDownloadCSV={handleDownloadCSV}
              onOpenChat={handleOpenOrderChat}
              onOpenCancel={() => setCancelOpen(true)}
            />
          </div>
        </div>
      )}

      <OrderDialogs
        order={order}
        productName={prod?.name || order?.commodity || ""}
        farmerName={prod?.farmerName || "Mitra Petani AgriLink"}
        liveTotalWeight={liveTotalWeight}
        liveTotalValue={liveTotalValue}
        cancelOpen={cancelOpen}
        cancelReason={cancelReason}
        cancelling={cancelling}
        onConfirmCancel={executeCancel}
        onCloseCancel={() => setCancelOpen(false)}
        confirmHandoverOpen={confirmHandoverOpen}
        submitting={submitting}
        onConfirmHandover={executeHandover}
        onCloseHandover={() => setConfirmHandoverOpen(false)}
        reviewOpen={reviewOpen}
        onSubmitReview={async (rating, text) => {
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
        onCloseReview={() => setReviewOpen(false)}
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
