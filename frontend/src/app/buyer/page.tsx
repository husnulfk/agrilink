"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Clock, Search, ShoppingBag } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { BuyerAiPanel } from "@/components/BuyerAiPanel";
import { PriceBarChart } from "@/components/PriceBarChart";
import {
  PriceBadge,
  addDaysISO,
  commodityImage,
  formatDateIndo,
  todayIndo,
} from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { buyerApi, formatRupiah, publicApi } from "@/lib/api";
import type { MarketBenchmark, SmartPoolSearchResult } from "@/types/api";

const COMMODITY_OPTIONS = [
  { slug: "cabai_merah_keriting", name: "Cabai Merah Keriting", promptName: "cabai merah", defaultPrice: 22500 },
  { slug: "tomat_merah", name: "Tomat Merah", promptName: "tomat merah", defaultPrice: 9500 },
  { slug: "cabai_rawit_merah", name: "Cabai Rawit Merah", promptName: "cabai rawit merah", defaultPrice: 34000 },
  { slug: "bawang_merah", name: "Bawang Merah", promptName: "bawang merah", defaultPrice: 27000 },
  { slug: "kentang", name: "Kentang", promptName: "kentang", defaultPrice: 13500 },
];

export default function BuyerDashboardPage() {
  const { user } = useAuth();
  const router = useRouter();

  // Form Pemesanan Cepat (Ramah User 30+)
  const [selectedSlug, setSelectedSlug] = useState("cabai_merah_keriting");
  const [volumeKg, setVolumeKg] = useState<number>(200);
  const [bidPrice, setBidPrice] = useState<number>(22000);
  const [deliveryDate, setDeliveryDate] = useState<string>("");
  const [todayLabel, setTodayLabel] = useState<string>("");

  const [lastPrompt, setLastPrompt] = useState("");
  const [searchResult, setSearchResult] = useState<SmartPoolSearchResult | null>(null);
  const [searching, setSearching] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderCount, setOrderCount] = useState<number>(0);
  const [benchmark, setBenchmark] = useState<MarketBenchmark | null>(null);

  useEffect(() => {
    setTodayLabel(todayIndo()); setDeliveryDate(addDaysISO(1));
  }, []);

  const currentOpt =
    COMMODITY_OPTIONS.find((c) => c.slug === selectedSlug) || COMMODITY_OPTIONS[0];

  const runSearch = useCallback(
    async (promptText: string, overrideDate?: string) => {
      setLastPrompt(promptText);
      setSearching(true);
      setError(null);
      try {
        const res = await buyerApi.smartPoolSearch({
          prompt_text: promptText,
          delivery_date: overrideDate || deliveryDate,
          delivery_location: {
            city: user?.regency || "Kota Bandung",
            lat: user?.lat || -6.9175,
            lng: user?.lng || 107.6191,
          },
        });
        setSearchResult(res.data);
        if (res.data?.parsed_intent?.commodity_slug) {
          setSelectedSlug(res.data.parsed_intent.commodity_slug);
        }
        if (res.data?.parsed_intent?.requested_volume_kg) {
          setVolumeKg(res.data.parsed_intent.requested_volume_kg);
        }
        if (res.data?.parsed_intent?.buyer_bid_price_per_kg) {
          setBidPrice(res.data.parsed_intent.buyer_bid_price_per_kg);
        }
      } catch (err) {
        setSearchResult(null);
        setError(
          err instanceof Error
            ? err.message
            : "Stok belum mencukupi untuk jumlah atau tanggal tersebut."
        );
      } finally {
        setSearching(false);
      }
    },
    [deliveryDate, user]
  );

  const handleFormSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const prompt = `Butuh ${volumeKg} kg ${currentOpt.promptName}, penawaran Rp ${bidPrice}/kg`;
    await runSearch(prompt);
  };

  useEffect(() => {
    buyerApi
      .listOrders()
      .then((res) => setOrderCount(res.data?.length || 0))
      .catch(() => {});
  }, []);

  useEffect(() => {
    publicApi
      .benchmark(selectedSlug)
      .then((res) => setBenchmark(res.data))
      .catch(() => {});
  }, [selectedSlug]);

  // Pencarian awal otomatis dengan jumlah aman (200 kg) agar hasil langsung terlihat
  useEffect(() => {
    if (user && deliveryDate && !lastPrompt) {
      runSearch("Butuh 200 kg cabai merah, penawaran Rp 22.000/kg");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, deliveryDate]);

  const handleCheckout = async () => {
    if (!searchResult?.pooling_package) return;
    setCheckingOut(true);
    setError(null);
    try {
      const res = await buyerApi.checkoutOrder({
        package_id: searchResult.pooling_package.package_id,
        delivery_date: deliveryDate,
      });
      router.push(`/buyer/orders/${res.data.order_id}`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Pesanan gagal diproses. Silakan klik Cari Stok Petani Terdekat sekali lagi."
      );
    } finally {
      setCheckingOut(false);
    }
  };

  const pkg = searchResult?.pooling_package || null;
  const intent = searchResult?.parsed_intent || null;
  const priceBench = searchResult?.price_benchmark || null;
  const ratioPct =
    intent && priceBench && priceBench.reference_price_per_kg > 0
      ? Math.round(
          (intent.buyer_bid_price_per_kg / priceBench.reference_price_per_kg) * 100
        )
      : null;

  return (
    <AppShell
      requiredRole="BUYER"
      badgeCount={orderCount}
      rightPanel={
        <BuyerAiPanel
          onSearchPrompt={(p) => runSearch(p)}
          searching={searching}
          result={searchResult}
          lastPrompt={lastPrompt}
        />
      }
    >
      {/* Header Ramah + Tanggal Realtime */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-[26px] font-bold tracking-[-0.025em] text-[#14281D]">
            Pesan Bahan Baku • {user?.name || "Pembeli"}
          </h1>
          <p className="text-xs text-[#637469] mt-0.5">
            {user?.regency || "Kota Bandung"} {todayLabel ? `• ${todayLabel}` : ""}
          </p>
        </div>

        <Link
          href="/buyer/orders"
          className="min-h-10 px-4 py-2 rounded-full bg-[#122B1D] text-white text-xs font-semibold hover:bg-[#193A27] transition inline-flex items-center gap-2"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>Lihat Pesanan Saya ({orderCount})</span>
        </Link>
      </div>

      {/* LANGKAH 1: FORM PESAN CEPAT (SANGAT JELAS & RAMAH USER 30+) */}
      <form
        onSubmit={handleFormSearch}
        className="rounded-[26px] border border-[#E6EBE2] bg-[#F8FAF6] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#3C7B30]">
              Langkah 1 • Pilih Kebutuhan Anda
            </span>
            <h2 className="text-base font-bold text-[#14281D]">
              Mau pesan komoditas apa hari ini?
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EDF5E8] text-[#225C30] text-xs font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#4F9236]" />
            Gabung Petani Radius ≤30 km
          </span>
        </div>

        {/* Pilihan Komoditas */}
        <div className="flex flex-wrap gap-2">
          {COMMODITY_OPTIONS.map((c) => {
            const active = selectedSlug === c.slug;
            return (
              <button
                key={c.slug}
                type="button"
                onClick={() => {
                  setSelectedSlug(c.slug);
                  setBidPrice(c.defaultPrice);
                }}
                className={`min-h-10 px-4 rounded-full text-xs font-semibold transition cursor-pointer ${
                  active
                    ? "bg-[#122B1D] text-white shadow-sm"
                    : "bg-white border border-[#DCE3D7] text-[#192E22] hover:border-[#62A441]"
                }`}
              >
                {c.name}
              </button>
            );
          })}
        </div>

        {/* Berat, Harga Tawar, Tanggal Kirim */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#192E22] ml-1">
              Jumlah Kebutuhan (kg)
            </label>
            <input
              type="number"
              min={10}
              required
              value={volumeKg}
              onChange={(e) => setVolumeKg(Number(e.target.value))}
              className="min-h-11 w-full rounded-full border border-[#DCE3D7] bg-white px-4 text-sm font-bold text-[#14281D] tabular-nums"
            />
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {[100, 200, 300, 500].map((kg) => (
                <button
                  key={kg}
                  type="button"
                  onClick={() => setVolumeKg(kg)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
                    volumeKg === kg
                      ? "bg-[#62A441] text-white"
                      : "bg-[#EDF5E8] text-[#225C30]"
                  }`}
                >
                  {kg} kg
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#192E22] ml-1">
              Harga Tawar Anda (Rp / kg)
            </label>
            <input
              type="number"
              min={1000}
              step={500}
              required
              value={bidPrice}
              onChange={(e) => setBidPrice(Number(e.target.value))}
              className="min-h-11 w-full rounded-full border border-[#DCE3D7] bg-white px-4 text-sm font-bold text-[#14281D] tabular-nums"
            />
            <button
              type="button"
              onClick={() =>
                setBidPrice(
                  benchmark?.producer_price_per_kg || currentOpt.defaultPrice
                )
              }
              className="text-[11px] font-semibold text-[#225C30] hover:underline ml-1 cursor-pointer"
            >
              Ikuti acuan Jabar (
              {formatRupiah(
                benchmark?.producer_price_per_kg || currentOpt.defaultPrice
              )}
              /kg)
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#192E22] ml-1">
              Tanggal Pengiriman
            </label>
            <input
              type="date"
              required
              value={deliveryDate}
              onChange={(e) => setDeliveryDate(e.target.value)}
              className="min-h-11 w-full rounded-full border border-[#DCE3D7] bg-white px-4 text-sm font-semibold text-[#14281D]"
            />
            <div className="text-[11px] text-[#637469] ml-1">
              Target tiba: {formatDateIndo(deliveryDate)}
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={searching}
          className="min-h-12 w-full sm:w-auto px-6 rounded-full bg-[#122B1D] hover:bg-[#193A27] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
        >
          <Search className="w-4 h-4" />
          <span>
            {searching
              ? "Mencari Stok Petani Terdekat..."
              : "Cari Stok Petani Terdekat"}
          </span>
        </button>
      </form>

      {/* PESAN ERROR DENGAN SOLUSI 1-KLIK (TIDAK PERNAH BUNTU) */}
      {error ? (
        <div className="rounded-[24px] border border-[#F6CCCC] bg-[#FDEEEE] p-4 space-y-3">
          <div className="text-sm font-bold text-[#A92D26]">{error}</div>
          <p className="text-xs text-[#7F231E]">
            Sisa stok untuk jumlah atau tanggal tersebut sedang terbatas. Coba
            kurangi jumlah pesanan atau pilih komoditas lain yang tersedia:
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedSlug("cabai_merah_keriting");
                setVolumeKg(150);
                setBidPrice(22000);
                runSearch("Butuh 150 kg cabai merah, penawaran Rp 22.000/kg");
              }}
              className="min-h-9 px-4 rounded-full bg-white border border-[#E5B8B5] text-xs font-semibold text-[#14281D] hover:bg-[#FFF8F8] cursor-pointer"
            >
              Coba 150 kg Cabai Merah
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedSlug("tomat_merah");
                setVolumeKg(200);
                setBidPrice(9500);
                const tmrw = addDaysISO(2);
                setDeliveryDate(tmrw);
                runSearch("Butuh 200 kg tomat merah, penawaran Rp 9.500/kg", tmrw);
              }}
              className="min-h-9 px-4 rounded-full bg-[#122B1D] text-xs font-semibold text-white hover:bg-[#193A27] cursor-pointer"
            >
              Coba 200 kg Tomat Merah
            </button>
          </div>
        </div>
      ) : null}

      {/* LANGKAH 2: HASIL PAKET & TOMBOL PESAN SEKARANG (CHECKOUT) */}
      {searchResult ? (
        <section className="rounded-[26px] border border-[#CDE6C2] bg-white p-5 space-y-4 botanical-shadow">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <img
                src={commodityImage(intent?.commodity_slug || selectedSlug)}
                alt={intent?.commodity || "Komoditas"}
                className="w-20 h-20 rounded-2xl object-cover shrink-0"
              />
              <div className="space-y-1 min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#3C7B30]">
                  Langkah 2 • Paket Siap Dipesan
                </span>
                <h3 className="text-lg font-bold text-[#14281D]">
                  {pkg
                    ? `${intent?.commodity} • ${pkg.total_volume_kg} kg (${pkg.farmer_count} Petani)`
                    : "Penawaran Belum Memenuhi Batas Harga Wajar"}
                </h3>
                {intent && priceBench ? (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C6E63]">
                    <span>
                      Tawar{" "}
                      <strong className="font-bold text-[#14281D]">
                        {formatRupiah(intent.buyer_bid_price_per_kg)}/kg
                      </strong>{" "}
                      (Acuan {formatRupiah(priceBench.reference_price_per_kg)}/kg)
                    </span>
                    <PriceBadge
                      status={priceBench.price_status}
                      suffix={ratioPct ? `• ${ratioPct}%` : undefined}
                    />
                  </div>
                ) : null}
              </div>
            </div>

            {pkg ? (
              <div className="text-left sm:text-right">
                <div className="text-xs text-[#5C6E63]">Total Estimasi</div>
                <div className="text-2xl font-bold text-[#236B2D] tabular-nums">
                  {formatRupiah(pkg.total_price)}
                </div>
                <div className="text-[11px] text-[#637469] inline-flex items-center gap-1 mt-0.5">
                  <Clock className="w-3 h-3" /> Harga terkunci 15 menit
                </div>
              </div>
            ) : null}
          </div>

          {pkg ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-2xl bg-[#F6F8F4] px-3.5 py-2.5">
                  <span className="text-[#637469] block">Asal Panen</span>
                  <strong className="font-bold text-[#14281D]">
                    {pkg.origin_area}
                  </strong>
                </div>
                <div className="rounded-2xl bg-[#F6F8F4] px-3.5 py-2.5">
                  <span className="text-[#637469] block">Perkiraan Kesegaran Tiba</span>
                  <strong className="font-bold text-[#225C30]">
                    Tahan ±{pkg.arrival_freshness_days} hari
                  </strong>
                </div>
                <div className="rounded-2xl bg-[#F6F8F4] px-3.5 py-2.5">
                  <span className="text-[#637469] block">Stok Cadangan Wilayah</span>
                  <strong className="font-bold text-[#14281D]">
                    +{pkg.buffer_stock_kg} kg siaga
                  </strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EDF0EA]">
                <span className="text-xs text-[#5C6E63]">
                  Pembayaran dihitung adil berdasarkan berat timbangan aktual saat diterima.
                </span>
                <div className="flex flex-wrap gap-2">
                  {priceBench?.price_status !== "GREEN" ? (
                    <button
                      type="button"
                      disabled={searching}
                      onClick={() => {
                        const fair = priceBench?.reference_price_per_kg || 22500;
                        setBidPrice(fair);
                        runSearch(
                          `Butuh ${volumeKg} kg ${currentOpt.promptName}, penawaran Rp ${fair}/kg`
                        );
                      }}
                      className="min-h-11 px-4 rounded-full border border-[#DCE3D7] bg-white text-xs font-semibold text-[#192E22] hover:bg-[#EDF5E8] cursor-pointer"
                    >
                      Naikkan ke Harga Wajar
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={checkingOut}
                    onClick={handleCheckout}
                    className="min-h-12 px-6 rounded-full bg-[#62A441] hover:bg-[#569438] text-white text-sm font-bold inline-flex items-center gap-2 shadow-md transition cursor-pointer disabled:opacity-60"
                  >
                    <Check className="w-4 h-4" />
                    <span>
                      {checkingOut
                        ? "Membuat Pesanan..."
                        : "Pesan Sekarang (Checkout)"}
                    </span>
                  </button>
                </div>
              </div>
            </>
          ) : null}
        </section>
      ) : null}

      {/* GRAFIK HARGA PASAR & PORSI PETANI */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-6 space-y-2.5">
          <div>
            <h2 className="text-[15px] font-bold text-[#14281D]">
              Tren Harga Pasar Jawa Barat (7 Hari)
            </h2>
            <p className="text-xs text-[#6B7C71]">
              Klik komoditas untuk membandingkan harga resmi
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {COMMODITY_OPTIONS.map((c) => (
              <button
                key={c.slug}
                type="button"
                onClick={() => setSelectedSlug(c.slug)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition ${
                  selectedSlug === c.slug
                    ? "bg-[#122B1D] text-[#9CE07D]"
                    : "bg-[#F2F4EF] text-[#4D6055] hover:bg-[#E5EAE1]"
                }`}
              >
                {c.name.replace(" Keriting", "")}
              </button>
            ))}
          </div>
          <PriceBarChart
            benchmark={benchmark}
            bidPrice={intent?.buyer_bid_price_per_kg || bidPrice}
          />
        </div>

        <div className="xl:col-span-6 space-y-2.5">
          <div>
            <h2 className="text-[15px] font-bold text-[#14281D]">
              Pembagian Pasokan Petani
            </h2>
            <p className="text-xs text-[#6B7C71]">
              Identitas petani dijaga privasinya hingga pengiriman
            </p>
          </div>

          <div className="rounded-[24px] border border-[#E6EBE2] bg-[#FCFDFB] p-4 space-y-3.5">
            {pkg && pkg.allocations?.length ? (
              pkg.allocations.map((al) => (
                <div key={al.allocation_id} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-[#192E22]">{al.farmer_alias}</span>
                    <span className="tabular-nums text-[#14281D]">
                      {al.allocated_kg} kg ({al.share_percentage}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#E6EBE2] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#5E9E3D]"
                      style={{ width: `${Math.min(100, al.share_percentage)}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <div className="text-xs text-[#5C6E63] py-6 text-center">
                Klik <strong>Cari Stok Petani Terdekat</strong> di atas untuk melihat rincian gabungan petani.
              </div>
            )}
          </div>
        </div>
      </section>
    </AppShell>
  );
}