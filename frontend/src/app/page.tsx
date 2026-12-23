"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Minus, Plus } from "lucide-react";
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
    q: "Bagaimana penggabungan stok petani radius 30 km bekerja?",
    a: "Saat restoran memesan 500 kg sedangkan satu petani panen 100-200 kg, AgriLink menggabungkan stok dari beberapa petani terdekat (maksimal 30 km) dalam satu pengiriman dengan cadangan stok 5-10%.",
  },
  {
    q: "Bagaimana pembagian uang hasil panen antar petani dihitung?",
    a: "Pembagian dihitung sesuai berat timbangan aktual (kg) yang disetor tiap petani saat barang diterima: (Berat Aktual Petani / Total Berat) x Total Nilai Nota.",
  },
  {
    q: "Dari mana acuan harga Hijau, Kuning, dan Merah berasal?",
    a: "Acuan harga diambil dari data resmi Open Data Jawa Barat (Bapanas dan SILINDA Jabar) agar transaksi adil bagi petani dan terukur bagi usaha kuliner.",
  },
  {
    q: "Apa yang terjadi jika hasil kebun turun sebelum hari panen?",
    a: "Petani melapor lewat tombol Lapor Stok Turun. Sistem mengalihkan sisa kuota ke petani cadangan di wilayah terdekat tanpa denda dan mencatat perubahannya di nota pembeli.",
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
      .catch(() => {});
  }, []);

  const maxCons = Math.max(
    46000,
    ...benchmarks.map((b) => b.consumer_price_per_kg || 0)
  );

  return (
    <div className="min-h-screen bg-[#F3F5F1] text-[#112416]">
      <header className="sticky top-0 z-30 border-b border-[#D8E0D4] bg-white">
        <div className="mx-auto max-w-[1120px] px-4 sm:px-6 py-3 lg:py-2.5 flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="min-h-12 lg:min-h-10 inline-flex items-center">
            <BrandLogo variant="full" sizeClass="h-10 w-10 lg:h-9 lg:w-9" />
          </Link>

          <nav
            aria-label="Navigasi beranda"
            className="hidden md:flex items-center gap-1.5 text-base lg:text-sm font-bold text-[#334738]"
          >
            <a
              href="#cara-kerja"
              className="min-h-12 lg:min-h-10 px-3.5 rounded-xl inline-flex items-center hover:bg-[#F7F9F5] hover:text-[#112416]"
            >
              Cara Kerja
            </a>
            <a
              href="#harga-jabar"
              className="min-h-12 lg:min-h-10 px-3.5 rounded-xl inline-flex items-center hover:bg-[#F7F9F5] hover:text-[#112416]"
            >
              Harga Pasar Jabar
            </a>
            <Link
              href="/farmer"
              className="min-h-12 lg:min-h-10 px-3.5 rounded-xl inline-flex items-center hover:bg-[#F7F9F5] hover:text-[#112416]"
            >
              Untuk Petani
            </Link>
            <Link
              href="/buyer"
              className="min-h-12 lg:min-h-10 px-3.5 rounded-xl inline-flex items-center hover:bg-[#F7F9F5] hover:text-[#112416]"
            >
              Untuk Buyer Bisnis
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="min-h-12 lg:min-h-10 inline-flex items-center rounded-xl bg-white border-2 border-[#C9D4C4] px-4 text-base lg:text-sm font-bold text-[#112416] hover:bg-[#F7F9F5]"
            >
              Masuk
            </Link>
            <Link
              href="/register"
              className="min-h-12 lg:min-h-10 inline-flex items-center rounded-xl bg-[#0D2914] px-4 text-base lg:text-sm font-extrabold text-white hover:bg-[#13351A]"
            >
              Daftar Akun
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-[1120px]">
        {/* Hero */}
        <section className="px-4 sm:px-6 pt-5 pb-10">
          <div className="relative rounded-[24px] overflow-hidden min-h-[480px] lg:min-h-[460px] flex flex-col justify-end border border-[#D8E0D4] shadow-md">
            <Image
              src="/images/hero-lembang.jpg"
              alt="Lahan sayuran hortikultura di Lembang Jawa Barat"
              fill
              priority
              sizes="(max-width: 1120px) 100vw, 1120px"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#08190C]/92 via-[#08190C]/55 to-[#08190C]/20" />

            <div className="relative z-10 p-6 sm:p-8 max-w-2xl space-y-4">
              <h1 className="text-3xl sm:text-4xl font-extrabold text-white tracking-[-0.025em] leading-[1.15]">
                Pasar Panen Langsung Petani dan Usaha Kuliner Jawa Barat
              </h1>
              <p className="text-base text-[#E6ECE3] leading-relaxed max-w-xl">
                Gabungkan stok petani dalam radius 30 km dengan acuan harga harian{" "}
                <strong className="text-white">Open Data Jabar</strong>. Pembagian hasil
                dihitung sesuai berat timbangan aktual.
              </p>
              <div className="flex flex-wrap gap-3 pt-1">
                <Link
                  href="/buyer"
                  className="min-h-14 lg:min-h-12 inline-flex items-center gap-2 rounded-xl bg-[#86E076] px-5 text-base font-extrabold text-[#0D2914] hover:bg-[#74DB66] transition"
                >
                  <span>Pesan Bahan Baku</span>
                  <ArrowRight className="w-5 h-5" aria-hidden="true" />
                </Link>
                <Link
                  href="/farmer"
                  className="min-h-14 lg:min-h-12 inline-flex items-center rounded-xl bg-white px-5 text-base font-extrabold text-[#112416] hover:bg-[#EDF6E8] transition"
                >
                  Jual Panen Petani
                </Link>
              </div>
            </div>
          </div>

          {/* 2 Kartu Peran */}
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            <Link
              href="/buyer"
              className="agri-card bg-white p-5 flex items-center gap-4 hover:border-[#0D2914] transition"
            >
              <div className="relative w-24 h-24 rounded-2xl overflow-hidden shrink-0 border border-[#D8E0D4]">
                <Image
                  src="/images/produce-crates.jpg"
                  alt="Peti hasil panen sayuran segar untuk usaha kuliner"
                  fill
                  sizes="96px"
                  className="object-cover"
                />
              </div>
              <div className="flex-1 min-w-0 space-y-1">
                <h2 className="text-xl font-extrabold text-[#112416]">
                  Untuk Restoran &amp; UMKM
                </h2>
                <p className="text-base text-[#334738] leading-snug">
                  Belanja cabai, tomat, bawang, dan kentang langsung dari sentra panen dengan jadwal kirim pasti.
                </p>
              </div>
            </Link>

            <Link
              href="/farmer"
              className="agri-card bg-white p-5 flex items-center gap-4 hover:border-[#0D2914] transition"
            >
              <div className="relative w-24 h-24 rounded-2xl overflow-hidden shrink-0 border border-[#D8E0D4]">
                <Image
                  src="/images/farmer-portrait.jpg"
                  alt="Petani hortikultura Jawa Barat di lahan panen"
                  fill
                  sizes="96px"
                  className="object-cover"
                />
              </div>
              <div className="flex-1 min-w-0 space-y-1">
                <h2 className="text-xl font-extrabold text-[#112416]">
                  Untuk Petani &amp; Poktan
                </h2>
                <p className="text-base text-[#334738] leading-snug">
                  Unggah stok dalam 3 langkah mudah, bandingkan harga pasar, dan pantau dana cair transparan.
                </p>
              </div>
            </Link>
          </div>
        </section>

        {/* Alur Kerja */}
        <section id="cara-kerja" className="px-4 sm:px-6 py-10 space-y-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#112416] tracking-tight">
              Alur Jual Beli Panen di AgriLink Jabar
            </h2>
            <p className="text-base text-[#334738] mt-1.5 max-w-2xl">
              Dirancang ringkas untuk petani di lahan terbuka dan pengelola dapur restoran yang sibuk.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                title: "Petani Unggah Stok",
                body: "Pilih komoditas, satuan Kg/Karung/Kuintal, dan jadwal panen dalam 3 langkah singkat.",
              },
              {
                title: "Cek Acuan Harga Jabar",
                body: "Sistem membandingkan harga tawar terhadap acuan resmi Bapanas & SILINDA Jawa Barat.",
              },
              {
                title: "Penggabungan Radius 30 km",
                body: "Stok petani sekitar digabung dalam satu paket pesanan plus cadangan stok 5-10%.",
              },
              {
                title: "Timbang Aktual & Bagi Hasil",
                body: "Pembayaran petani dan nota pembeli dihitung sesuai berat timbangan saat barang tiba.",
              },
            ].map((item) => (
              <div key={item.title} className="agri-card bg-white p-5 space-y-2">
                <h3 className="text-lg font-extrabold text-[#112416]">{item.title}</h3>
                <p className="text-base text-[#334738] leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Harga Pasar Jabar */}
        <section id="harga-jabar" className="px-4 sm:px-6 py-10">
          <div className="agri-shell p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-4">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#112416] leading-snug">
                Acuan Harga di 5 Sentra Hortikultura Jawa Barat
              </h2>
              <p className="text-base text-[#334738] leading-relaxed">
                Data harga harian Bapanas &amp; SILINDA Jawa Barat{" "}
                {isLiveApi ? "(terhubung langsung ke API)" : "(contoh acuan Jabar)"} membantu
                petani dan pembeli bersepakat di harga wajar.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {[
                  "Kab. Bandung Barat",
                  "Sukabumi",
                  "Garut",
                  "Cianjur",
                  "Majalengka",
                ].map((reg) => (
                  <span
                    key={reg}
                    className="rounded-xl border border-[#C9D4C4] bg-[#F7F9F5] px-3.5 py-2 text-sm font-bold text-[#112416]"
                  >
                    {reg}
                  </span>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 rounded-2xl bg-[#F7F9F5] p-5 sm:p-6 border border-[#D8E0D4] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-lg font-extrabold text-[#112416]">
                  Harga Petani vs Pasar Konsumen
                </div>
                <div className="flex items-center gap-4 text-sm font-bold text-[#334738]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-[#74DB66]" />
                    Petani
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-[#F4C430]" />
                    Konsumen
                  </span>
                </div>
              </div>

              <div className="space-y-4">
                {benchmarks.map((c) => {
                  const pW = Math.round((c.producer_price_per_kg / maxCons) * 100);
                  const cW = Math.round((c.consumer_price_per_kg / maxCons) * 100);
                  return (
                    <div key={c.commodity_slug}>
                      <div className="flex flex-wrap justify-between gap-2 text-base mb-1.5">
                        <span className="font-extrabold text-[#112416]">
                          {c.commodity}
                        </span>
                        <span className="font-mono-code font-extrabold text-[#164E1C]">
                          {formatRupiah(c.producer_price_per_kg)}{" "}
                          <span className="text-[#6E4B00] font-bold">
                            / {formatRupiah(c.consumer_price_per_kg)}
                          </span>
                        </span>
                      </div>
                      <div className="h-3 rounded-full bg-white border border-[#D8E0D4] overflow-hidden flex gap-0.5 p-0.5">
                        <div
                          className="h-full rounded-full agri-bar-active"
                          style={{ width: `${Math.max(8, pW)}%` }}
                        />
                        <div
                          className="h-full rounded-full bg-[#F4C430]"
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

        {/* Tanya Jawab */}
        <section className="px-4 sm:px-6 py-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-2">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#112416]">
                Pertanyaan Umum
              </h2>
              <p className="text-base text-[#334738] leading-relaxed">
                Penjelasan mekanisme penggabungan stok, acuan harga, dan perlindungan saat panen turun.
              </p>
            </div>

            <div className="lg:col-span-7 space-y-3">
              {FAQS.map((item, idx) => {
                const open = faqOpen === idx;
                return (
                  <button
                    key={item.q}
                    type="button"
                    aria-expanded={open}
                    onClick={() => setFaqOpen(open ? -1 : idx)}
                    className={`w-full text-left cursor-pointer rounded-2xl border-2 transition p-5 ${
                      open
                        ? "bg-[#0D2914] text-white border-[#0D2914]"
                        : "bg-white text-[#112416] border-[#D8E0D4] hover:border-[#0D2914]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-base font-extrabold leading-snug">
                        {item.q}
                      </span>
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                          open
                            ? "bg-[#86E076] text-[#0D2914]"
                            : "bg-[#F7F9F5] text-[#112416]"
                        }`}
                      >
                        {open ? (
                          <Minus className="w-5 h-5" aria-hidden="true" />
                        ) : (
                          <Plus className="w-5 h-5" aria-hidden="true" />
                        )}
                      </span>
                    </div>
                    {open ? (
                      <p className="mt-3 text-base leading-relaxed text-[#E6ECE3]">
                        {item.a}
                      </p>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#0D2914] text-white mt-8">
        <div className="mx-auto max-w-[1120px] px-6 py-8 flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-2">
            <BrandLogo variant="light" sizeClass="h-10 w-10" />
            <p className="text-base text-[#C8F2C1] max-w-md">
              Pasar panen dan pasokan hortikultura Jawa Barat untuk petani, restoran, dan UMKM.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/buyer"
              className="min-h-12 inline-flex items-center gap-2 rounded-xl bg-[#86E076] px-5 text-base font-extrabold text-[#0D2914] hover:bg-[#74DB66]"
            >
              <span>Pesan Bahan Baku</span>
              <ArrowRight className="w-5 h-5" aria-hidden="true" />
            </Link>
            <Link
              href="/farmer"
              className="min-h-12 inline-flex items-center rounded-xl border-2 border-white/30 px-5 text-base font-bold text-white hover:bg-white/10"
            >
              Jual Panen Petani
            </Link>
          </div>
        </div>
        <div className="border-t border-white/15">
          <div className="mx-auto max-w-[1120px] px-6 py-4 text-sm text-[#C8F2C1]">
            © 2026 AgriLink Jabar
          </div>
        </div>
      </footer>
    </div>
  );
}
