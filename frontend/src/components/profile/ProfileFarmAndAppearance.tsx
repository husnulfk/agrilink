"use client";

import React from "react";
import Link from "next/link";
import { Check, ChevronDown, Moon, Sprout, Sun } from "lucide-react";
import { DYNAMIC_PALETTES, type DynamicPaletteId } from "@/context/ThemeContext";

interface ProfileFarmAndAppearanceProps {
  isFarmer: boolean;
  myFarmerId: string;
  farmBio: string;
  farmWindow: string;
  farmFacility: string;
  hasFarmChanges: boolean;
  savingFarm: boolean;
  onFarmBioChange: (v: string) => void;
  onFarmWindowChange: (v: string) => void;
  onFarmFacilityChange: (v: string) => void;
  onSubmitFarm: () => void;
  dark: boolean;
  toggleDark: () => void;
  palette: DynamicPaletteId;
  setPalette: (id: DynamicPaletteId) => void;
  onNotify: (msg: string) => void;
  faqs: Array<{ q: string; a: string }>;
  faqOpen: number;
  setFaqOpen: (idx: number) => void;
}

export function ProfileFarmAndAppearance({
  isFarmer,
  myFarmerId,
  farmBio,
  farmWindow,
  farmFacility,
  hasFarmChanges,
  savingFarm,
  onFarmBioChange,
  onFarmWindowChange,
  onFarmFacilityChange,
  onSubmitFarm,
  dark,
  toggleDark,
  palette,
  setPalette,
  onNotify,
  faqs,
  faqOpen,
  setFaqOpen,
}: ProfileFarmAndAppearanceProps) {
  return (
    <>
      {isFarmer ? (
        <section className="tonal-card space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-primary)]">
                <Sprout className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-extrabold m-0">Profil Kebun dan Kelompok Tani</h2>
                <p className="text-xs m-0 mt-0.5 text-[var(--md-sys-color-on-surface-variant)]">
                  Tampil di halaman akun petani yang dilihat pembeli
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 w-full sm:w-auto">
              <Link
                href={`/buyer?view=farmerProfile&farmerId=${encodeURIComponent(myFarmerId)}`}
                className="m3-btn m3-btn-tonal m3-btn-sm flex-1 sm:flex-none"
              >
                Lihat Profil Kebun
              </Link>
              <Link href="/farmer/payouts" className="m3-btn m3-btn-outlined m3-btn-sm flex-1 sm:flex-none">
                Rekap Dana
              </Link>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!hasFarmChanges || savingFarm) return;
              onSubmitFarm();
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <label htmlFor="farmBio" className="font-display text-xs font-bold block text-[var(--md-sys-color-on-surface-variant)]">
                Tentang Kebun atau Poktan
              </label>
              <textarea
                id="farmBio"
                rows={3}
                value={farmBio}
                onChange={(e) => onFarmBioChange(e.target.value)}
                className="m3-input w-full py-2.5 min-h-[92px] [field-sizing:content]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="farmWindow" className="font-display text-xs font-bold block text-[var(--md-sys-color-on-surface-variant)]">
                  Jadwal Petik Harian
                </label>
                <input id="farmWindow" type="text" value={farmWindow} onChange={(e) => onFarmWindowChange(e.target.value)} className="m3-input w-full" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="farmFacility" className="font-display text-xs font-bold block text-[var(--md-sys-color-on-surface-variant)]">
                  Fasilitas Pascapanen
                </label>
                <input id="farmFacility" type="text" value={farmFacility} onChange={(e) => onFarmFacilityChange(e.target.value)} className="m3-input w-full" />
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={!hasFarmChanges || savingFarm}
                className={`m3-btn w-full sm:w-auto ${
                  hasFarmChanges
                    ? "m3-btn-filled"
                    : "bg-[var(--md-sys-color-surface-container-highest)] text-[var(--md-sys-color-on-surface-variant)] opacity-55 cursor-not-allowed"
                }`}
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>{savingFarm ? "Menyimpan..." : "Simpan Profil Kebun"}</span>
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <section className="m3-section-rule space-y-4">
        <div>
          <h2 className="m3-section-title">Tampilan dan Tema Warna</h2>
          <p className="m3-page-subtitle">Pilih mode gelap atau terang dan warna favorit kamu.</p>
        </div>

        <div className="tonal-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-display text-sm font-bold">Mode Tampilan</div>
              <div className="text-xs mt-0.5 text-[var(--md-sys-color-on-surface-variant)]">
                {dark ? "Mode Gelap aktif" : "Mode Terang aktif"}
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => { if (dark) toggleDark(); }} aria-pressed={!dark} className={`m3-chip ${!dark ? "active" : ""}`}>
                <Sun className="w-4 h-4" aria-hidden="true" />
                <span>Terang</span>
              </button>
              <button type="button" onClick={() => { if (!dark) toggleDark(); }} aria-pressed={dark} className={`m3-chip ${dark ? "active" : ""}`}>
                <Moon className="w-4 h-4" aria-hidden="true" />
                <span>Gelap</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="font-display text-sm font-bold">Ubah Warna</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {DYNAMIC_PALETTES.map((preset) => {
                const active = palette === preset.id;
                const p = dark ? preset.preview.dark : preset.preview.light;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setPalette(preset.id);
                      onNotify(`Tema ${preset.name} aktif`);
                    }}
                    aria-pressed={active}
                    className="group flex flex-col items-center gap-2 bg-transparent border-none p-0 cursor-pointer text-left"
                  >
                    <div
                      className="w-full rounded-[18px] p-3.5 flex flex-col justify-between gap-3 min-h-[112px] transition-all duration-300 group-hover:-translate-y-1 group-hover:scale-[1.03] group-hover:rounded-[22px] group-active:scale-[0.95] group-active:rounded-[14px]"
                      style={{
                        backgroundColor: p.bg,
                        border: active ? `2px solid ${p.accent}` : `1.5px solid ${p.border}`,
                        transitionTimingFunction: "var(--md-spring-bouncy)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="h-2 w-12 rounded-full" style={{ backgroundColor: p.accent }} aria-hidden="true" />
                        <span
                          className="w-5 h-5 rounded-full shrink-0 inline-flex items-center justify-center transition-colors"
                          style={{
                            backgroundColor: active ? p.accent : "transparent",
                            color: p.onAccent,
                            border: active ? "none" : `1.5px solid ${p.line2}`,
                          }}
                          aria-hidden="true"
                        >
                          {active ? <Check className="w-3 h-3 stroke-[3]" /> : null}
                        </span>
                      </div>

                      <div className="space-y-1.5" aria-hidden="true">
                        <div className="h-1.5 w-10 rounded-full" style={{ backgroundColor: p.line1, boxShadow: active ? `0 0 0 1px ${p.accent}` : undefined }} />
                        <div className="h-1.5 w-16 rounded-full" style={{ backgroundColor: p.line2, boxShadow: active ? `0 0 0 1px ${p.accent}` : undefined }} />
                      </div>

                      <div className="rounded-[10px] px-2.5 py-2 w-[62%] space-y-1.5" style={{ backgroundColor: p.card, border: `1px solid ${p.border}` }} aria-hidden="true">
                        <div className="h-1 w-4/5 rounded-full opacity-75" style={{ backgroundColor: p.line2 }} />
                        <div className="h-1 w-3/5 rounded-full opacity-55" style={{ backgroundColor: p.line2 }} />
                      </div>
                    </div>
                    <span className={`font-display text-xs sm:text-[13px] font-bold text-center leading-tight ${active ? "text-[var(--md-sys-color-on-surface)]" : "text-[var(--md-sys-color-on-surface-variant)]"}`}>
                      {preset.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="m3-section-rule space-y-4">
        <div>
          <h2 className="m3-section-title">Pertanyaan Umum (FAQ)</h2>
          <p className="m3-page-subtitle">Jawaban singkat soal gabung stok, harga acuan, dan jaminan panen.</p>
        </div>

        <div className="m3-group">
          {faqs.map((f, idx) => {
            const open = faqOpen === idx;
            return (
              <div key={f.q} className="m3-group-item">
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setFaqOpen(open ? -1 : idx)}
                  className="w-full min-h-[48px] flex items-center justify-between gap-4 bg-transparent border-none text-left cursor-pointer p-0 text-[var(--m3-ink)]"
                >
                  <span className="text-base font-medium leading-snug">{f.q}</span>
                  <ChevronDown className={`w-5 h-5 shrink-0 transition-transform text-[var(--m3-ink-sub)] ${open ? "rotate-180" : ""}`} aria-hidden="true" />
                </button>
                <div className="m3-accordion" data-open={open}>
                  <div>
                    <p className="text-sm leading-relaxed pt-2 pb-1 m-0 text-[var(--md-sys-color-on-surface-variant)]">{f.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}
