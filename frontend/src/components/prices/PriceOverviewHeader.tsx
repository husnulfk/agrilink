"use client";

import React from "react";
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Info,
  MapPin,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { CountUp } from "@/components/CountUp";
import { REGION_OPTIONS } from "@/lib/priceHelpers";

interface PriceOverviewHeaderProps {
  region: string;
  activeRegionLabel: string;
  categoryCount: number;
  summaryStats: {
    total: number;
    avgSave: number;
    rising: number;
    falling: number;
    stable: number;
  };
  loadingTrends: boolean;
  onRegionChange: (region: string) => void;
  onOpenInfo: () => void;
}

export function PriceOverviewHeader({
  region,
  activeRegionLabel,
  categoryCount,
  summaryStats,
  loadingTrends,
  onRegionChange,
  onOpenInfo,
}: PriceOverviewHeaderProps) {
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <Link href="/" className="m3-btn m3-btn-tonal m3-btn-sm">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Beranda</span>
        </Link>

        <button
          type="button"
          onClick={onOpenInfo}
          className="m3-btn m3-btn-text m3-btn-sm font-semibold text-[var(--md-sys-color-on-surface-variant)]"
        >
          <Info className="w-4 h-4" aria-hidden="true" />
          <span>Sumber Open Data Jabar (Bapanas &amp; SILINDA)</span>
        </button>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="m3-page-title">Acuan Harga &amp; Grafik Komoditas</h1>
          <p className="m3-page-subtitle max-w-[64ch]">
            Pantau perbandingan harga petani langsung terhadap harga pasar konsumen dalam 7 hari terakhir untuk seluruh komoditas Jawa Barat.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <span className="inline-flex items-center gap-1 text-xs font-display font-bold text-[var(--md-sys-color-on-surface-variant)]">
            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Wilayah:</span>
          </span>
          <select
            aria-label="Pilih wilayah acuan harga"
            value={region}
            onChange={(e) => onRegionChange(e.target.value)}
            className="m3-input h-10 py-0 text-xs font-display font-bold w-auto min-w-[180px]"
          >
            {REGION_OPTIONS.map((opt) => (
              <option key={opt.slug} value={opt.slug}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="tonal-card !p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-display font-bold text-[var(--md-sys-color-on-surface-variant)]">
              Total Komoditas
            </div>
            <div className="font-display text-2xl font-extrabold num mt-0.5">
              <CountUp value={summaryStats.total} mode="integer" duration={0.7} />
            </div>
            <div className="text-[11.5px] mt-0.5 text-[var(--md-sys-color-on-surface-variant)]">
              {categoryCount} kategori · {activeRegionLabel}
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
            <BarChart3 className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="tonal-card !p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-display font-bold text-[var(--md-sys-color-on-surface-variant)]">
              Rata-rata Hemat Pembeli
            </div>
            <div className="font-display text-2xl font-extrabold num mt-0.5 text-[var(--md-sys-color-primary)]">
              <CountUp value={summaryStats.avgSave} mode="percent" duration={0.75} />
            </div>
            <div className="text-[11.5px] mt-0.5 text-[var(--md-sys-color-on-surface-variant)]">
              Langsung petani vs pasar konsumen
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]">
            <TrendingDown className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>

        <div className="tonal-card !p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-display font-bold text-[var(--md-sys-color-on-surface-variant)]">
              Pergerakan 7 Hari
            </div>
            <div className="flex items-center gap-2 mt-1 flex-wrap num">
              <span className="inline-flex items-center gap-0.5 text-xs font-display font-extrabold px-2 py-0.5 rounded-full m3-guard-yellow">
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                {summaryStats.rising} Naik
              </span>
              <span className="inline-flex items-center gap-0.5 text-xs font-display font-extrabold px-2 py-0.5 rounded-full m3-guard-green">
                <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
                {summaryStats.falling} Turun
              </span>
              <span className="text-xs font-display font-bold text-[var(--md-sys-color-on-surface-variant)]">
                · {summaryStats.stable} Stabil
              </span>
            </div>
            <div className="text-[11.5px] mt-1 text-[var(--md-sys-color-on-surface-variant)]">
              {loadingTrends
                ? "Menyinkronkan grafik 7 hari..."
                : "Arahkan kursor / ketuk grafik untuk rincian"}
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-primary)]">
            <TrendingUp className="w-5 h-5" aria-hidden="true" />
          </div>
        </div>
      </div>
    </section>
  );
}
