"use client";

import React, { useState } from "react";
import { Send, Sparkles } from "lucide-react";
import type { SmartPoolSearchResult } from "@/types/api";
import { formatRupiah } from "@/lib/api";

interface BuyerAiPanelProps {
  onSearchPrompt: (promptText: string) => Promise<void>;
  searching: boolean;
  result: SmartPoolSearchResult | null;
  lastPrompt: string;
}

export function BuyerAiPanel({
  onSearchPrompt,
  searching,
  result,
  lastPrompt,
}: BuyerAiPanelProps) {
  const [input, setInput] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || searching) return;
    setInput("");
    await onSearchPrompt(q);
  };

  const presets = [
    {
      label: "150 kg Cabai • Rp22rb",
      prompt: "Butuh 150 kg cabai merah, penawaran Rp 22.000/kg",
      color: "text-[#9CE07D]",
    },
    {
      label: "200 kg Tomat • Rp9.500",
      prompt: "Butuh 200 kg tomat merah, penawaran Rp 9.500/kg",
      color: "text-[#C4F2BC]",
    },
    {
      label: "100 kg Bawang • Rp27rb",
      prompt: "Butuh 100 kg bawang merah, penawaran Rp 27.000/kg",
      color: "text-[#F5CC59]",
    },
  ];

  return (
    <>
      <div className="space-y-3.5 flex-1 flex flex-col min-h-0">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#1B4723] border border-[#346E3E] text-[#9CE07D] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-[15px] text-white leading-tight truncate">
                Asisten Belanja 
              </div>
              <div className="text-[11px] text-[#8BB391] flex items-center gap-1.5 mt-0.5 truncate">
                <span className="w-1.5 h-1.5 rounded-full bg-[#9CE07D] shrink-0" />
                <span className="truncate">Cari Stok &amp; Cek Harga</span>
              </div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-semibold text-[#C4F2BC] whitespace-nowrap shrink-0">
            Online
          </span>
        </div>

        <div className="ai-scroll flex-1 overflow-y-auto space-y-2.5 pr-1 max-h-[340px]">
          <div className="space-y-1 text-xs leading-relaxed text-[#D8EBD9]">
            <div className="font-bold text-sm text-white">
              Mau pesan pakai chat? Boleh!
            </div>
            <p>
              Pilih langsung di form kiri,{" "}
              <strong className="font-semibold text-white">atau</strong> ketik
              kebutuhan Anda di sini — saya carikan gabungan petani terdekat.
            </p>
          </div>

          {lastPrompt ? (
            <div className="flex justify-end">
              <div className="max-w-[90%] rounded-2xl rounded-br-sm bg-[#1E4A26] border border-white/10 px-3.5 py-2.5 text-xs text-white">
                {lastPrompt}
              </div>
            </div>
          ) : null}

          {searching ? (
            <div className="text-xs text-[#9CE07D] bg-[#14351B] border border-[#25552E] rounded-2xl px-3.5 py-2.5 animate-pulse">
              Sedang mencarikan stok petani terdekat...
            </div>
          ) : null}

          {result ? (
            <div className="rounded-2xl bg-[#16381D] border border-white/10 p-3.5 space-y-2 text-xs leading-relaxed text-[#D8EBD9]">
              <p>{result.price_benchmark.warning_message}</p>
              {result.pooling_package ? (
                <p>
                  Ditemukan gabungan{" "}
                  <strong className="font-semibold text-white">
                    {result.pooling_package.farmer_count} petani
                  </strong>{" "}
                  ({result.pooling_package.total_volume_kg} kg, segar ±
                  <strong className="font-semibold text-[#9CE07D]">
                    {result.pooling_package.arrival_freshness_days} hari
                  </strong>
                  ). Klik <strong className="font-semibold text-white">Pesan Sekarang</strong> di kiri untuk lanjut.
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="rounded-2xl bg-[#16381D] border border-white/10 p-3.5">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-white/75">Perkiraan Total Belanja</span>
            <span className="font-bold text-[#9CE07D] tabular-nums">
              {result?.pooling_package
                ? formatRupiah(result.pooling_package.total_price)
                : "Menunggu Pilihan"}
            </span>
          </div>
          <div className="text-[11px] text-white/60">
            {result?.pooling_package
              ? `${result.pooling_package.origin_area} • Cadangan +${result.pooling_package.buffer_stock_kg} kg`
              : "Pilih di form kiri atau klik contoh di bawah"}
          </div>
        </div>
      </div>

      <div className="space-y-2.5 pt-1">
        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <button
              key={p.label}
              type="button"
              disabled={searching}
              onClick={() => onSearchPrompt(p.prompt)}
              className={`px-3 py-1.5 rounded-full bg-[#173D1F] hover:bg-[#21532B] border border-white/10 text-[11px] font-medium cursor-pointer disabled:opacity-50 ${p.color}`}
            >
              {p.label}
            </button>
          ))}
        </div>
        <form
          onSubmit={handleSubmit}
          className="rounded-full bg-[#16381D] border border-white/15 p-1.5 pl-4 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Contoh: Butuh 150 kg cabai Rp22rb..."
            className="flex-1 bg-transparent text-xs text-white placeholder-[#87AD8D] py-1.5 focus:outline-none min-w-0"
          />
          <button
            type="submit"
            disabled={searching}
            className="w-9 h-9 rounded-full bg-white text-[#122B1D] flex items-center justify-center shrink-0 hover:bg-[#EAF5E4] transition cursor-pointer disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </>
  );
}