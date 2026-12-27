"use client";

import React, { useState } from "react";
import {
  Check,
  Copy,
  Megaphone,
  Send,
  Sparkles,
  Tag,
  Users,
} from "lucide-react";
import { AgentModelSelector } from "@/components/AgentModelSelector";
import { AgentThinkingStepper } from "@/components/AgentThinkingStepper";
import { useTheme } from "@/context/ThemeContext";
import { agentApi, formatRupiah } from "@/lib/api";
import type {
  AgentMarketingBundleAPI,
  AgentProvider,
  AgentResponseAPI,
  AgentThinkingMode,
} from "@/types/api";

const PENDING_MARKETING_STEPS = [
  "Membaca detail panen, kelas mutu, dan foto hasil kebun kamu...",
  "Mengecek harga produsen & pasar konsumen Bapanas/SILINDA di database...",
  "Menganalisis segmen restoran, katering, dan UMKM yang paling cocok...",
  "Menyusun rekomendasi harga B2B, deskripsi katalog, dan draf pesan WA...",
];

interface FarmerMarketingAgentCardProps {
  commodity: string;
  volumeKg: number;
  harvestDate?: string;
  location?: string;
  qualityGrade?: string;
  storageMethod?: string;
  farmerName?: string;
  photoDataUrl?: string | null;
  onApplyMarketing?: (bundle: AgentMarketingBundleAPI) => void;
}

export function FarmerMarketingAgentCard({
  commodity,
  volumeKg,
  harvestDate,
  location,
  qualityGrade,
  storageMethod,
  farmerName,
  photoDataUrl,
  onApplyMarketing,
}: FarmerMarketingAgentCardProps) {
  const { showSnack } = useTheme();
  const [provider, setProvider] = useState<AgentProvider>("gemini");
  const [thinkingMode, setThinkingMode] = useState<AgentThinkingMode>("fast");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AgentResponseAPI | null>(null);
  const [copied, setCopied] = useState(false);
  const [applied, setApplied] = useState(false);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    setApplied(false);
    try {
      const res = await agentApi.farmerMarketing({
        provider,
        thinking_mode: thinkingMode,
        commodity,
        volume_kg: volumeKg,
        harvest_date: harvestDate,
        location: location || "Jawa Barat",
        quality_grade: qualityGrade || "GRADE_A",
        storage_method: storageMethod || "VENTILATED_SHADE",
        farmer_name: farmerName,
        notes: notes.trim() || undefined,
        photo_data_url:
          photoDataUrl && photoDataUrl.startsWith("data:image/")
            ? photoDataUrl
            : undefined,
      });
      setResult(res.data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menjalankan Asisten AI. Coba lagi sebentar ya."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopyPitch = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      showSnack("Draf pesan penawaran berhasil disalin");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showSnack("Gagal menyalin teks, silakan salin manual");
    }
  };

  const handleApply = () => {
    if (!result?.marketing || !onApplyMarketing) return;
    onApplyMarketing(result.marketing);
    setApplied(true);
    showSnack("Harga & deskripsi AI diterapkan ke produk kamu");
  };

  const marketing = result?.marketing;

  return (
    <div
      className="rounded-[22px] p-4 sm:p-5 space-y-4"
      style={{
        backgroundColor: "var(--md-sys-color-surface-container-low)",
        border:
          "1px solid color-mix(in srgb, var(--md-sys-color-primary) 28%, transparent)",
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div
            className="w-10 h-10 rounded-2xl shrink-0 inline-flex items-center justify-center"
            style={{
              backgroundColor: "var(--md-sys-color-primary-container)",
              color: "var(--md-sys-color-on-primary-container)",
            }}
          >
            <Megaphone className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="m3-card-title">Asisten Harga &amp; Promosi AI</h3>
            <p
              className="text-xs sm:text-sm m-0 mt-0.5"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              AI bantu hitung harga B2B, tulis deskripsi katalog, dan bikin pesan penawaran WA buat jual panen kamu
            </p>
          </div>
        </div>
      </div>

      <AgentModelSelector
        value={provider}
        onChange={setProvider}
        thinkingMode={thinkingMode}
        onThinkingModeChange={setThinkingMode}
        disabled={loading}
      />

      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Catatan keunggulan panen (opsional, misal: petik subuh, organik, ukuran rata)"
          aria-label="Catatan keunggulan panen untuk AI"
          className="m3-input flex-1 min-w-0"
        />
        <button
          type="button"
          disabled={loading}
          onClick={() => void handleGenerate()}
          className="m3-btn m3-btn-primary-tonal shrink-0"
        >
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          <span>{loading ? "Menyusun..." : "Buat Strategi AI"}</span>
        </button>
      </div>

      {error ? (
        <div role="alert" className="p-3.5 rounded-2xl m3-guard-red text-sm font-medium">
          {error}
        </div>
      ) : null}

      {loading || result ? (
        <AgentThinkingStepper
          loading={loading}
          pendingSteps={PENDING_MARKETING_STEPS}
          completedSteps={result?.agent_steps}
          toolsUsed={result?.tools_used}
          provider={result?.provider ?? provider}
          model={result?.model}
          thinking={result?.thinking}
          isFallback={result?.is_fallback}
          cached={result?.cached}
        />
      ) : null}

      {marketing && !loading ? (
        <div className="space-y-3.5 m3-view-enter">
          {/* Price Recommendation Banner */}
          <div
            className="p-4 rounded-[18px] flex flex-wrap items-center justify-between gap-3"
            style={{
              backgroundColor: "var(--md-sys-color-primary-container)",
              color: "var(--md-sys-color-on-primary-container)",
            }}
          >
            <div>
              <div className="font-display text-xs font-bold opacity-85 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Rekomendasi Harga B2B</span>
              </div>
              <div className="font-display num text-2xl font-extrabold mt-0.5">
                {formatRupiah(marketing.recommended_price_per_kg)}
                <span className="text-sm font-semibold opacity-80">/kg</span>
              </div>
            </div>
            {onApplyMarketing ? (
              <button
                type="button"
                onClick={handleApply}
                className="m3-btn m3-btn-filled m3-btn-sm"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>{applied ? "Sudah Diterapkan" : "Pakai Harga & Deskripsi"}</span>
              </button>
            ) : null}
          </div>

          <p
            className="text-xs sm:text-sm m-0 leading-relaxed"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            {marketing.pricing_rationale}
          </p>

          {/* Target Buyer Segments */}
          {marketing.target_segments?.length > 0 ? (
            <div className="space-y-1.5">
              <div className="m3-label flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Target Pembeli Paling Cocok</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {marketing.target_segments.map((seg) => (
                  <span
                    key={seg}
                    className="px-2.5 py-1 rounded-full font-display text-xs font-bold"
                    style={{
                      backgroundColor: "var(--md-sys-color-secondary-container)",
                      color: "var(--md-sys-color-on-secondary-container)",
                    }}
                  >
                    {seg}
                  </span>
                ))}
              </div>
            </div>
          ) : null}

          {/* Catalog Description */}
          <div
            className="p-3.5 rounded-[16px] space-y-1"
            style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
          >
            <div className="m3-label">Judul &amp; Deskripsi Katalog B2B</div>
            <div className="font-display text-sm font-extrabold">
              {marketing.catalog_title}
            </div>
            <p
              className="text-xs sm:text-sm m-0 leading-relaxed"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              {marketing.catalog_description}
            </p>
          </div>

          {/* WhatsApp Pitch Copy */}
          <div
            className="p-3.5 rounded-[16px] space-y-2.5"
            style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="m3-label">Draf Pesan Penawaran (WhatsApp)</div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void handleCopyPitch(marketing.whatsapp_pitch)}
                  className="m3-btn m3-btn-tonal m3-btn-sm"
                  style={{ minHeight: 34, padding: "0 12px" }}
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{copied ? "Tersalin" : "Salin"}</span>
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(marketing.whatsapp_pitch)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="m3-btn m3-btn-primary-tonal m3-btn-sm"
                  style={{ minHeight: 34, padding: "0 12px" }}
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Kirim WA</span>
                </a>
              </div>
            </div>
            <p
              className="text-xs sm:text-sm m-0 whitespace-pre-line leading-relaxed"
              style={{ color: "var(--md-sys-color-on-surface)" }}
            >
              {marketing.whatsapp_pitch}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
