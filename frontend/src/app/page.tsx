"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Minus, Plus, Sparkles } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { formatRupiah, publicApi } from "@/lib/api";
import type { LatestBenchmarkSummary } from "@/types/api";

const FALLBACK_BENCHMARKS: LatestBenchmarkSummary[] = [
  {
    commodity: "Cabai Merah Keriting",
    commodity_slug: "cabai_merah_keriting",
    region: "Jawa Barat",
    producer_price_per_kg: 22500,
    consumer_price_per_kg: 31000,
    anomaly_status: "NORMAL",
    source: "Bapanas & SILINDA",
    last_updated: "2026-12-11",
  },
  {
    commodity: "Cabai Rawit Merah",
    commodity_slug: "cabai_rawit_merah",
    region: "Jawa Barat",
    producer_price_per_kg: 34000,
    consumer_price_per_kg: 45000,
    anomaly_status: "NORMAL",
    source: "Bapanas & SILINDA",
    last_updated: "2026-12-11",
  },
  {
    commodity: "Tomat Merah",
    commodity_slug: "tomat_merah",
    region: "Jawa Barat",
    producer_price_per_kg: 9500,
    consumer_price_per_kg: 14000,
    anomaly_status: "NORMAL",
    source: "Bapanas & SILINDA",
    last_updated: "2026-12-11",
  },
  {
    commodity: "Bawang Merah",
    commodity_slug: "bawang_merah",
    region: "Jawa Barat",
    producer_price_per_kg: 27000,
    consumer_price_per_kg: 35000,
    anomaly_status: "NORMAL",
    source: "Bapanas & SILINDA",
    last_updated: "2026-12-11",
  },
  {
    commodity: "Kentang",
    commodity_slug: "kentang",
    region: "Jawa Barat",
    producer_price_per_kg: 13500,
    consumer_price_per_kg: 18500,
    anomaly_status: "NORMAL",
    source: "Bapanas & SILINDA",
    last_updated: "2026-12-11",
  },
];

const FAQS = [
  {
    q: "Bagaimana cara kerja Smart Pooling radius 30 km?",
    a: "Saat Buyer memesan 500 kg namun petani individu hanya panen 100–200 kg, AgriLink otomatis menggabungkan stok dari beberapa petani terdekat (maks. 30 km) dalam 1 paket kolaborasi plus 5–10% buffer cadangan.",
  },
  {
    q: "Bagaimana pembagian pendapatan antar petani dihitung?",
    a: "Tidak dibagi rata, melainkan proporsional murni berdasarkan berat aktual (kg) yang disetor masing-masing petani saat serah terima: (Berat Aktual Petani ÷ Total Berat) × Total Nilai Transaksi.",
  },
  {
    q: "Dari mana acuan harga Hijau, Kuning, dan Merah berasal?",
    a: "Menggunakan dataset terkurasi resmi Open Data / Satu Data Jawa Barat (Bapanas & SILINDA Jabar) sehingga 100% negosiasi bebas manipulasi dan tanpa halusinasi AI.",
  },
  {
    q: "Bagaimana jika ada petani gagal panen H-3 sebelum kirim?",
    a: "Petani cukup menekan tombol Lapor Kendala H-3. Sistem otomatis memicu Re-Pooling untuk mencari stok pengganti dari petani cadangan di radius terdekat dan mencatat riwayatnya secara transparan untuk Buyer.",
  },
];

export default function LandingPage() {
  const [benchmarks, setBenchmarks] =
    useState<LatestBenchmarkSummary[]>(FALLBACK_BENCHMARKS);
  const [isLiveApi, setIsLiveApi] = useState(false);
  const [faqOpen, setFaqOpen] = useState<number>(0);

  useEffect(() => {
    publicApi
      .benchmarks("jawa_barat")
      .then((res) => {
        if (res.data && res.data.length > 0) {
          setBenchmarks(res.data);
          setIsLiveApi(true);
        }
      })
      .catch(() => {
        // Tetap tampilkan snapshot lokal jika backend belum menyala
      });
  }, []);

  const maxCons = Math.max(
    46000,
    ...benchmarks.map((b) => b.consumer_price_per_kg || 0)
  );

  return (
    <div className="min-h-screen bg-[#F2F4EF] text-[#192E22]">
      <div className="mx-auto max-w-[1380px]">
        {/* HERO SECTION */}
        <div className="p-3 sm:p-5">
          <div className="relative rounded-[28px] overflow-hidden min-h-[600px] flex flex-col justify-between shadow-xl">
            <img
              src="/images/hero-lembang.jpg"
              alt="Lahan Hortikultura Lembang Jawa Barat"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#0E2418]/60 via-[#0E2418]/30 to-[#0D2116]/85" />

            {/* Floating Pill Navbar */}
            <header className="relative z-10 flex items-center justify-between gap-3 p-4 sm:p-5">
              <Link
                href="/"
                className="rounded-full bg-white/95 backdrop-blur-md px-3.5 py-2 shadow-sm border border-white/60"
              >
                <BrandLogo variant="full" sizeClass="h-7" />
              </Link>

              <nav className="hidden md:flex items-center gap-1 rounded-full bg-white/95 backdrop-blur-md px-2 py-1.5 shadow-sm border border-white/60 text-sm font-medium text-[#3C5145]">
                <a
                  href="#cara-kerja"
                  className="px-3.5 py-1.5 rounded-full bg-[#EDF5E8] text-[#22582C] font-semibold"
                >
                  Cara Kerja
                </a>
                <a
                  href="#harga-jabar"
                  className="px-3.5 py-1.5 rounded-full hover:bg-[#F3F6F0] hover:text-[#192E22] transition"
                >
                  Open Data Jabar
                </a>
                <Link
                  href="/farmer"
                  className="px-3.5 py-1.5 rounded-full hover:bg-[#F3F6F0] hover:text-[#192E22] transition"
                >
                  Untuk Petani
                </Link>
                <Link
                  href="/buyer"
                  className="px-3.5 py-1.5 rounded-full hover:bg-[#F3F6F0] hover:text-[#192E22] transition"
                >
                  Untuk Buyer
                </Link>
              </nav>

              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="min-h-10 inline-flex items-center rounded-full bg-white/95 backdrop-blur-md px-4 text-sm font-medium text-[#192E22] hover:bg-white shadow-sm transition"
                >
                  Masuk
                </Link>
                <Link
                  href="/register"
                  className="hidden sm:inline-flex min-h-10 items-center gap-1.5 rounded-full bg-[#62A441] px-5 text-sm font-semibold text-white hover:bg-[#569438] shadow-sm transition"
                >
                  <span>Mulai Sekarang</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
            </header>

            {/* Center Editorial Headline + Botanical Green Trust Card */}
            <div className="relative z-10 px-5 sm:px-8 py-6 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 rounded-full glass-card px-3.5 py-1.5 text-xs font-medium text-[#EAF6E4] mb-4">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#8AD465]" />
                  Rantai Pasok &amp; Agregasi Hortikultura B2B • Jawa Barat
                </div>
                <h1 className="text-3xl sm:text-5xl font-bold text-white tracking-[-0.03em] leading-[1.08]">
                  Pasokan Segar Petani Jabar,
                  <br />
                  Terhubung Cerdas oleh AI.
                </h1>
                <p className="mt-3.5 text-[15px] text-white/85 max-w-xl leading-relaxed">
                  Gabungkan stok panen petani kecil dalam radius 30 km, validasi
                  harga adil berbasis{" "}
                  <strong className="font-semibold text-white">
                    Open Data Jabar
                  </strong>
                  , dan bagi hasil proporsional sesuai timbangan aktual.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link
                    href="/buyer"
                    className="min-h-12 inline-flex items-center gap-2 rounded-full bg-[#62A441] px-6 text-sm font-semibold text-white hover:bg-[#569438] shadow-md transition"
                  >
                    <span>Cari Stok via AI Buyer</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                  <Link
                    href="/farmer"
                    className="min-h-12 inline-flex items-center rounded-full glass-card px-6 text-sm font-medium text-white hover:bg-white/20 transition"
                  >
                    Catat Panen Petani
                  </Link>
                </div>
              </div>

              <div className="botanical-green-card rounded-[24px] p-5 text-white w-full lg:w-[272px] shrink-0 shadow-xl border border-white/15">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-[42px] font-bold tracking-[-0.03em] leading-none tabular-nums">
                      100%
                    </div>
                    <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/95 mt-1.5">
                      Transparansi Harga
                    </div>
                  </div>
                  <div className="w-9 h-9 rounded-full bg-[#122B1D]/85 text-[#9CE07D] flex items-center justify-center">
                    <Sparkles className="w-4 h-4" />
                  </div>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-white/90">
                  Terverifikasi acuan resmi Bapanas &amp; SILINDA Jawa Barat •
                  Kepastian pembeli sejak H-5 panen.
                </p>
                <div className="mt-3.5 pt-3 border-t border-white/20 flex items-center justify-between text-xs font-medium text-white/95">
                  <span>5 Sentra Pilot Jabar</span>
                  <span>Radius ≤30 km</span>
                </div>
              </div>
            </div>

            {/* 2 Solid Warm-Ivory Role Overlay Cards */}
            <div className="relative z-10 p-4 sm:p-6 pt-2 grid grid-cols-1 md:grid-cols-2 gap-4">
              <Link
                href="/buyer"
                className="group rounded-[22px] bg-[#F7F5EE] border border-white/80 p-3.5 flex items-center gap-4 hover:bg-white transition shadow-lg"
              >
                <img
                  src="/images/produce-crates.jpg"
                  alt="Peti Panen B2B"
                  className="w-24 h-24 rounded-2xl object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#3C7B30]">
                    Untuk Buyer Bisnis / UMKM
                  </div>
                  <h3 className="text-[18px] font-bold text-[#14281D] leading-snug mt-0.5">
                    Smart Pooling 1x Checkout
                  </h3>
                  <p className="text-xs text-[#5A6B60] mt-1 line-clamp-2 leading-relaxed">
                    Pesan 500 kg cabai atau tomat segar dari kolaborasi petani
                    terdekat dengan skor kesegaran terukur.
                  </p>
                </div>
                <div className="w-11 h-11 rounded-full bg-[#62A441] text-white flex items-center justify-center shrink-0 group-hover:bg-[#122B1D] transition shadow-sm">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
              </Link>

              <Link
                href="/farmer"
                className="group rounded-[22px] bg-[#F7F5EE] border border-white/80 p-3.5 flex items-center gap-4 hover:bg-white transition shadow-lg"
              >
                <img
                  src="/images/farmer-portrait.jpg"
                  alt="Petani Jawa Barat"
                  className="w-24 h-24 rounded-2xl object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#3C7B30]">
                    Untuk Petani &amp; Poktan
                  </div>
                  <h3 className="text-[18px] font-bold text-[#14281D] leading-snug mt-0.5">
                    Jual Panen Tanpa Tengkulak
                  </h3>
                  <p className="text-xs text-[#5A6B60] mt-1 line-clamp-2 leading-relaxed">
                    Stok &lt;150 kg tetap tembus pasar B2B. Terima notifikasi
                    harga wajar &amp; pembagian hasil proporsional.
                  </p>
                </div>
                <div className="w-11 h-11 rounded-full bg-[#122B1D] text-white flex items-center justify-center shrink-0 group-hover:bg-[#62A441] transition shadow-sm">
                  <ArrowUpRight className="w-4 h-4" />
                </div>
              </Link>
            </div>
          </div>
        </div>

        {/* 4-STEP WORKFLOW SECTION */}
        <section id="cara-kerja" className="px-4 sm:px-8 py-12">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#4A803A]">
                Alur End-to-End MVP
              </span>
              <h2 className="text-2xl sm:text-[32px] font-bold text-[#14281D] mt-1 tracking-[-0.025em]">
                4 Langkah Rantai Pasok Cerdas
              </h2>
            </div>
            <p className="text-sm text-[#5C6E63] max-w-md leading-relaxed">
              Dirancang ergonomis untuk petani usia 30+ di lapangan sekaligus
              cepat untuk pemilik restoran &amp; katering.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-[24px] bg-white border border-[#E7ECE3] p-5 botanical-shadow">
              <div className="w-11 h-11 rounded-2xl bg-[#E8F4E1] text-[#225C2C] text-sm font-bold flex items-center justify-center mb-4">
                01
              </div>
              <h3 className="text-[16px] font-bold text-[#14281D]">
                Petani Catat Panen
              </h3>
              <p className="text-[13px] text-[#586A5F] mt-2 leading-relaxed">
                Input cepat pakai{" "}
                <strong className="font-semibold text-[#192E22]">
                  pilihan chip
                </strong>{" "}
                (komoditas, kg, tanggal panen, cara simpan) untuk menghitung{" "}
                <strong className="font-semibold text-[#192E22]">
                  masa kesegaran
                </strong>
                .
              </p>
            </div>

            <div className="botanical-green-card rounded-[24px] p-5 text-white shadow-md">
              <div className="w-11 h-11 rounded-2xl bg-white/20 text-white text-sm font-bold flex items-center justify-center mb-4">
                02
              </div>
              <h3 className="text-[16px] font-bold text-white">
                Validasi Harga AI
              </h3>
              <p className="text-[13px] mt-2 leading-relaxed text-white/90">
                Buyer mengetik kebutuhan alami. AI langsung membandingkan
                tawaran dengan{" "}
                <strong className="font-semibold text-white">
                  Open Data Jabar
                </strong>{" "}
                (Hijau / Kuning / Merah).
              </p>
            </div>

            <div className="rounded-[24px] bg-white border border-[#E7ECE3] p-5 botanical-shadow">
              <div className="w-11 h-11 rounded-2xl bg-[#E8F4E1] text-[#225C2C] text-sm font-bold flex items-center justify-center mb-4">
                03
              </div>
              <h3 className="text-[16px] font-bold text-[#14281D]">
                Smart Pooling ≤30 km
              </h3>
              <p className="text-[13px] text-[#586A5F] mt-2 leading-relaxed">
                Stok beberapa petani terdekat digabung otomatis plus{" "}
                <strong className="font-semibold text-[#192E22]">
                  buffer 5–10%
                </strong>
                , dilengkapi{" "}
                <strong className="font-semibold text-[#192E22]">
                  auto Re-Pooling H-3
                </strong>{" "}
                jika ada kendala.
              </p>
            </div>

            <div className="rounded-[24px] bg-white border border-[#E7ECE3] p-5 botanical-shadow">
              <div className="w-11 h-11 rounded-2xl bg-[#E8F4E1] text-[#225C2C] text-sm font-bold flex items-center justify-center mb-4">
                04
              </div>
              <h3 className="text-[16px] font-bold text-[#14281D]">
                Bagi Hasil Proporsional
              </h3>
              <p className="text-[13px] text-[#586A5F] mt-2 leading-relaxed">
                Saat barang diterima &amp;{" "}
                <strong className="font-semibold text-[#192E22]">
                  ditimbang aktual
                </strong>
                , sistem menghitung pembagian dana setiap petani secara{" "}
                <strong className="font-semibold text-[#192E22]">
                  adil dan presisi
                </strong>
                .
              </p>
            </div>
          </div>
        </section>

        {/* DARK ANALYTICS & OPEN DATA JABAR SHOWCASE */}
        <section id="harga-jabar" className="px-3 sm:px-6 pb-12">
          <div className="rounded-[28px] bg-[#122B1D] text-white p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 space-y-4">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-[#B8E6A3]">
                Open Data / Satu Data Jawa Barat
                {isLiveApi ? " • Live API" : ""}
              </span>
              <h2 className="text-2xl sm:text-[30px] font-bold leading-snug tracking-[-0.025em]">
                Harga Pasar Terukur di 5 Sentra Hortikultura Jabar
              </h2>
              <p className="text-sm text-white/75 leading-relaxed">
                Dataset terkurasi Bapanas &amp; SILINDA Jabar disimpan lokal
                agar demo dan transaksi selalu instan, transparan, dan bebas
                halusinasi AI.
              </p>
              <div className="grid grid-cols-3 gap-2.5 pt-2">
                <div className="rounded-2xl bg-[#F7F5EE] text-[#192E22] p-3.5">
                  <div className="text-xl font-bold text-[#14281D]">H-5</div>
                  <div className="text-[11px] font-medium text-[#5A6B60] mt-0.5">
                    Kepastian Beli
                  </div>
                </div>
                <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
                  <div className="text-xl font-bold text-[#9CE07D]">30 km</div>
                  <div className="text-[11px] text-white/75 mt-0.5">
                    Radius Pooling
                  </div>
                </div>
                <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5">
                  <div className="text-xl font-bold text-[#F1C666]">5–10%</div>
                  <div className="text-[11px] text-white/75 mt-0.5">
                    Buffer Stok
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1 text-xs text-white/80">
                {[
                  "Kab. Bandung Barat",
                  "Sukabumi",
                  "Garut",
                  "Cianjur",
                  "Majalengka",
                ].map((reg) => (
                  <span
                    key={reg}
                    className="rounded-full border border-white/15 bg-white/5 px-3 py-1"
                  >
                    {reg}
                  </span>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 rounded-[22px] bg-white text-[#192E22] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <div className="text-[15px] font-bold text-[#14281D]">
                    Perbandingan Harga Produsen vs Konsumen
                  </div>
                  <div className="text-xs text-[#6B7C71] mt-0.5">
                    Snapshot Jawa Barat • Diperbarui harian
                  </div>
                </div>
                <div className="flex items-center gap-3 text-xs font-medium text-[#4A5D52]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#4F9236]" />
                    Produsen
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#E5A93C]" />
                    Konsumen
                  </span>
                </div>
              </div>

              <div className="space-y-3.5">
                {benchmarks.map((c) => {
                  const pW = Math.round((c.producer_price_per_kg / maxCons) * 100);
                  const cW = Math.round((c.consumer_price_per_kg / maxCons) * 100);
                  return (
                    <div key={c.commodity_slug}>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="font-semibold text-[#192E22]">
                          {c.commodity}
                        </span>
                        <span className="tabular-nums font-bold text-[#27632C]">
                          {formatRupiah(c.producer_price_per_kg)}{" "}
                          <span className="text-[#9E6E1A] font-semibold">
                            / {formatRupiah(c.consumer_price_per_kg)}
                          </span>
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-[#F1F4EE] overflow-hidden flex gap-0.5 p-0.5">
                        <div
                          className="h-full rounded-full bg-[#4F9236]"
                          style={{ width: `${Math.max(8, pW)}%` }}
                        />
                        <div
                          className="h-full rounded-full bg-[#E5A93C]"
                          style={{ width: `${Math.max(4, cW - pW)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* FAQ & IMPACT */}
        <section className="px-4 sm:px-8 pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#4A803A]">
                Tanya Jawab
              </span>
              <h2 className="text-[26px] font-bold text-[#14281D] mt-1 tracking-[-0.025em]">
                Pertanyaan yang Sering Diajukan
              </h2>
              <p className="text-sm text-[#5C6E63] mt-2 leading-relaxed">
                Transparansi mekanisme pooling, harga acuan, dan perlindungan
                petani kecil.
              </p>
              <div className="mt-4 rounded-[22px] overflow-hidden relative h-48 shadow-sm">
                <img
                  src="/images/farmer-portrait.jpg"
                  alt="Pak Asep Poktan Lembang"
                  className="w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0 flex items-end p-4"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(16,38,25,0.06) 0%, rgba(16,38,25,0.42) 48%, rgba(11,29,18,0.92) 100%)",
                  }}
                >
                  <div className="text-white">
                    <div className="text-[15px] font-bold">
                      Pak Asep — Poktan Lembang
                    </div>
                    <div className="text-xs text-white/90 mt-0.5 leading-relaxed">
                      &ldquo;Sekarang panen 150 kg pun langsung dapat pembeli
                      katering Bandung sebelum dipetik.&rdquo;
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-2.5">
              {FAQS.map((item, idx) => {
                const open = faqOpen === idx;
                return (
                  <button
                    key={item.q}
                    type="button"
                    onClick={() => setFaqOpen(open ? -1 : idx)}
                    className={`w-full text-left cursor-pointer rounded-2xl border transition p-4 ${
                      open
                        ? "bg-[#122B1D] text-white border-[#122B1D] shadow-md"
                        : "bg-white text-[#192E22] border-[#E6EBE2] hover:border-[#62A441]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-bold leading-snug">
                        {item.q}
                      </span>
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                          open
                            ? "bg-[#62A441] text-white"
                            : "bg-[#F2F4EF] text-[#192E22]"
                        }`}
                      >
                        {open ? (
                          <Minus className="w-3.5 h-3.5" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                      </span>
                    </div>
                    {open ? (
                      <p className="mt-2.5 text-xs leading-relaxed text-white/80">
                        {item.a}
                      </p>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* MONUMENTAL DARK FOREST FOOTER */}
        <footer className="bg-[#122B1D] text-white px-6 sm:px-10 pt-10 pb-6 rounded-t-[32px] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-8 border-b border-white/15">
            <div>
              <BrandLogo variant="light" sizeClass="h-9" />
              <p className="text-xs text-white/70 mt-3 max-w-sm leading-relaxed">
                Platform Rantai Pasok &amp; Agregasi Hortikultura B2B Berbasis
                AI untuk Petani &amp; UMKM Jawa Barat.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/buyer"
                className="min-h-11 inline-flex items-center gap-1.5 rounded-full bg-[#62A441] px-5 text-sm font-semibold text-white hover:bg-[#569438] transition"
              >
                <span>Masuk Dashboard Buyer</span>
                <ArrowUpRight className="w-4 h-4" />
              </Link>
              <Link
                href="/farmer"
                className="min-h-11 inline-flex items-center rounded-full border border-white/25 px-5 text-sm font-medium text-white hover:bg-white/10 transition"
              >
                Masuk Dashboard Petani
              </Link>
            </div>
          </div>

          <div className="pt-5 flex flex-wrap items-end justify-between gap-4">
            <div className="text-4xl sm:text-[76px] font-bold tracking-[-0.035em] leading-none select-none flex items-baseline gap-3">
              <span>
                <span className="text-white/15">Agri</span>
                <span className="text-[#7EC95B]/25">Link</span>
              </span>
              <span className="text-2xl sm:text-[42px] font-semibold tracking-[0.06em] uppercase text-white/10">
                Jabar
              </span>
            </div>
            <div className="text-xs text-white/55 text-right pb-2">
              © 2026 AgriLink Jabar
              <br />
              Open Data Jabar Ready
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}