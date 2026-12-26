"use client";

import React from "react";
import { AlertCircle, Calculator, ChevronDown } from "lucide-react";
import { StatusBadge, formatDateIndo } from "@/components/StatusBadges";
import { formatRupiah } from "@/lib/api";
import type { BuyerOrderDetail } from "@/types/api";

interface OrderHppAndComplaintProps {
  order: BuyerOrderDetail;
  hppOpen: boolean;
  onToggleHpp: () => void;
  yieldPct: number;
  gramsPerPortion: number;
  cookedWeightKg: number;
  estimatedPortions: number;
  hppPerPortion: number;
  savingPerPortion: number;
  onYieldChange: (val: number) => void;
  onGramsChange: (val: number) => void;
  canComplain: boolean;
  cmpOpen: boolean;
  onToggleCmp: () => void;
  cmpCategory: "BUSUK" | "SUSUT_BERAT" | "MUTU_TIDAK_SESUAI";
  cmpKg: number;
  cmpDesc: string;
  cmpSubmitting: boolean;
  onCmpCategoryChange: (val: "BUSUK" | "SUSUT_BERAT" | "MUTU_TIDAK_SESUAI") => void;
  onCmpKgChange: (val: number) => void;
  onCmpDescChange: (val: string) => void;
  onCmpPhotoSelect: (file: File) => void;
  onSubmitComplaint: (e: React.FormEvent<HTMLFormElement>) => void;
}

export function OrderHppAndComplaint({
  order,
  hppOpen,
  onToggleHpp,
  yieldPct,
  gramsPerPortion,
  cookedWeightKg,
  estimatedPortions,
  hppPerPortion,
  savingPerPortion,
  onYieldChange,
  onGramsChange,
  canComplain,
  cmpOpen,
  onToggleCmp,
  cmpCategory,
  cmpKg,
  cmpDesc,
  cmpSubmitting,
  onCmpCategoryChange,
  onCmpKgChange,
  onCmpDescChange,
  onCmpPhotoSelect,
  onSubmitComplaint,
}: OrderHppAndComplaintProps) {
  return (
    <>
      <section className="tonal-card p-0 overflow-hidden">
        <button
          type="button"
          aria-expanded={hppOpen}
          onClick={onToggleHpp}
          className="w-full p-5 flex items-center justify-between gap-3 bg-transparent border-none text-left cursor-pointer text-[var(--md-sys-color-on-surface)]"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-primary)]">
              <Calculator className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <div className="font-display text-sm font-extrabold">Hitung Biaya Bahan per Porsi</div>
              <div className="text-xs num mt-0.5 text-[var(--md-sys-color-on-surface-variant)]">
                Estimasi {formatRupiah(hppPerPortion)} per porsi (hemat {formatRupiah(savingPerPortion)} per porsi)
              </div>
            </div>
          </div>
          <ChevronDown
            className={`w-5 h-5 shrink-0 transition-transform text-[var(--md-sys-color-on-surface-variant)] ${hppOpen ? "rotate-180" : ""}`}
            aria-hidden="true"
          />
        </button>

        <div className="m3-accordion" data-open={hppOpen}>
          <div>
            <div className="px-5 pb-5 pt-4 space-y-4 border-t border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_45%,transparent)]">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="hppY" className="text-xs font-semibold block text-[var(--md-sys-color-on-surface-variant)]">
                    Rendemen Matang (%)
                  </label>
                  <input
                    id="hppY"
                    type="number"
                    min={20}
                    max={100}
                    value={yieldPct}
                    onChange={(e) => onYieldChange(Math.max(20, Math.min(100, Number(e.target.value) || 85)))}
                    className="m3-input num w-full"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="hppG" className="text-xs font-semibold block text-[var(--md-sys-color-on-surface-variant)]">
                    Takaran per Porsi (gram)
                  </label>
                  <input
                    id="hppG"
                    type="number"
                    min={5}
                    max={500}
                    step={5}
                    value={gramsPerPortion}
                    onChange={(e) => onGramsChange(Math.max(5, Number(e.target.value) || 25))}
                    className="m3-input num w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container)]">
                  <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">Berat Matang</div>
                  <div className="font-display num text-base font-extrabold mt-0.5">{cookedWeightKg} kg</div>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container)]">
                  <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">Jumlah Porsi</div>
                  <div className="font-display num text-base font-extrabold mt-0.5">
                    {estimatedPortions.toLocaleString("id-ID")}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
                  <div className="text-xs opacity-85">Biaya per Porsi</div>
                  <div className="font-display num text-base font-extrabold mt-0.5">{formatRupiah(hppPerPortion)}</div>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container)]">
                  <div className="text-xs text-[var(--md-sys-color-on-surface-variant)]">Hemat per Porsi</div>
                  <div className="font-display num text-base font-extrabold mt-0.5 text-[var(--md-sys-color-primary)]">
                    {formatRupiah(savingPerPortion)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {canComplain || (order.complaints && order.complaints.length > 0) ? (
        <section className="tonal-card p-0 overflow-hidden">
          <button
            type="button"
            aria-expanded={cmpOpen}
            onClick={onToggleCmp}
            className="w-full p-5 flex items-center justify-between gap-3 bg-transparent border-none text-left cursor-pointer text-[var(--md-sys-color-on-surface)]"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-tertiary)]">
                <AlertCircle className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <div className="font-display text-sm font-extrabold">Komplain Barang Rusak atau Kurang (Maks. 12 Jam)</div>
                <div className="text-xs mt-0.5 text-[var(--md-sys-color-on-surface-variant)]">
                  {order.complaints?.length
                    ? `${order.complaints.length} laporan klaim tercatat`
                    : "Laporkan barang busuk, susut, atau tidak sesuai mutu"}
                </div>
              </div>
            </div>
            <ChevronDown
              className={`w-5 h-5 shrink-0 transition-transform text-[var(--md-sys-color-on-surface-variant)] ${cmpOpen ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>

          {cmpOpen ? (
            <div className="px-5 pb-5 pt-4 space-y-4 border-t border-[color-mix(in_srgb,var(--md-sys-color-outline-variant)_45%,transparent)]">
              {canComplain ? (
                <form onSubmit={onSubmitComplaint} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label htmlFor="cmpCat" className="text-xs font-semibold block">Jenis Kendala</label>
                      <select
                        id="cmpCat"
                        value={cmpCategory}
                        onChange={(e) => onCmpCategoryChange(e.target.value as "BUSUK" | "SUSUT_BERAT" | "MUTU_TIDAK_SESUAI")}
                        className="m3-input w-full"
                      >
                        <option value="BUSUK">Barang Busuk / Rusak</option>
                        <option value="SUSUT_BERAT">Susut Berat Berlebih</option>
                        <option value="MUTU_TIDAK_SESUAI">Mutu Tidak Sesuai Grade</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="cmpKg" className="text-xs font-semibold block">Estimasi Berat Terdampak (kg)</label>
                      <input
                        id="cmpKg"
                        type="number"
                        min={0.5}
                        step="0.5"
                        required
                        value={cmpKg}
                        onChange={(e) => onCmpKgChange(Math.max(0.5, Number(e.target.value) || 0.5))}
                        className="m3-input num w-full"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="cmpDesc" className="text-xs font-semibold block">Kronologi Singkat</label>
                    <textarea
                      id="cmpDesc"
                      rows={2}
                      required
                      minLength={5}
                      value={cmpDesc}
                      onChange={(e) => onCmpDescChange(e.target.value)}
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
                        if (f) onCmpPhotoSelect(f);
                      }}
                      className="text-xs"
                    />
                    <button type="submit" disabled={cmpSubmitting} className="m3-btn m3-btn-filled m3-btn-sm">
                      {cmpSubmitting ? "Mengirim..." : "Kirim Klaim Komplain"}
                    </button>
                  </div>
                </form>
              ) : null}

              {order.complaints && order.complaints.length > 0 ? (
                <div className="space-y-2.5">
                  {order.complaints.map((cm) => (
                    <div key={cm.complaint_id} className="rounded-[18px] p-4 space-y-1.5 bg-[var(--md-sys-color-surface-container)]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold">
                          {cm.category.replaceAll("_", " ")} ({cm.damaged_kg} kg)
                        </span>
                        <StatusBadge status={cm.status} mode="hilir" />
                      </div>
                      <div className="text-sm text-[var(--md-sys-color-on-surface-variant)]">{cm.description}</div>
                      <div className="text-xs num text-[var(--md-sys-color-on-surface-variant)]">
                        Perkiraan pengembalian: {formatRupiah(cm.claim_amount)}, batas penanganan {formatDateIndo(cm.sla_deadline)}
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}
    </>
  );
}
