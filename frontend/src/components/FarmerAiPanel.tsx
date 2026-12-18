"use client";

import React, { useState } from "react";
import { Check, Send, Sparkles } from "lucide-react";
import type { FarmerAllocation } from "@/types/api";
import { formatRupiah } from "@/lib/api";

interface Message {
  role: "ai" | "user" | "extract";
  title?: string;
  text: string;
}

interface FarmerAiPanelProps {
  pendingAllocation?: FarmerAllocation | null;
  referencePrice?: number;
  onQuickCreateFromAi?: (commoditySlug: string, kg: number) => void;
}

export function FarmerAiPanel({
  pendingAllocation,
  referencePrice = 22500,
  onQuickCreateFromAi,
}: FarmerAiPanelProps) {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "ai",
      title: "Halo! Asisten Tani siap bantu",
      text: pendingAllocation
        ? `Ada tawaran masuk ${pendingAllocation.my_quota_kg} kg ${pendingAllocation.commodity} dari ${pendingAllocation.buyer_area} (${formatRupiah(pendingAllocation.offered_price_per_kg)}/kg). Klik Setujui di kiri jika siap panen.`
        : "Tanya harga pasar Jabar hari ini, tips menjaga panen tetap segar, atau catat hasil tanam di sini.",
    },
  ]);

  const runQuick = (kind: "parse" | "mitigasi" | "harga") => {
    if (kind === "parse") {
      setMessages((prev) => [
        ...prev,
        { role: "user", text: "Hari ini tanam 2.000 bibit tomat di lahan atas" },
        {
          role: "extract",
          text: "Tomat Merah • 2.000 bibit • Perkiraan siap panen sekitar 420 kg dalam 75 hari",
        },
      ]);
      return;
    }
    if (kind === "mitigasi") {
      setMessages((prev) => [
        ...prev,
        { role: "user", text: "Tips agar panen tidak cepat busuk?" },
        {
          role: "ai",
          text: "1) Petik pagi hari saat embun kering. 2) Simpan di tempat teduh berventilasi (tahan segar hingga 7 hari). 3) Jika hasil kebun turun, segera klik Lapor Stok Berkurang agar dialihkan otomatis tanpa denda.",
        },
      ]);
      return;
    }
    setMessages((prev) => [
      ...prev,
      { role: "user", text: "Apakah harga tawarannya sudah wajar?" },
      {
        role: "ai",
        text: pendingAllocation
          ? `Tawaran ${formatRupiah(pendingAllocation.offered_price_per_kg)}/kg setara ${Math.round(
              (pendingAllocation.offered_price_per_kg / (pendingAllocation.reference_price_per_kg || referencePrice)) * 100
            )}% dari acuan petani Jawa Barat (${formatRupiah(pendingAllocation.reference_price_per_kg)}/kg).`
          : `Harga acuan petani saat ini ${formatRupiah(referencePrice)}/kg.`,
      },
    ]);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q) return;
    setInput("");
    if (q.toLowerCase().includes("tanam") || q.toLowerCase().includes("bibit")) {
      runQuick("parse");
    } else if (q.toLowerCase().includes("harga") || q.toLowerCase().includes("pasar")) {
      runQuick("harga");
    } else {
      setMessages((prev) => [
        ...prev,
        { role: "user", text: q },
        {
          role: "ai",
          text: "Catatan diterima! Supaya langsung terlihat pembeli terdekat, simpan perkiraan panen Anda di menu Catat Panen.",
        },
      ]);
    }
  };

  const estRevenue = pendingAllocation?.estimated_gross_revenue || 3000000;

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
                Asisten Tani
              </div>
              <div className="text-[11px] text-[#8BB391] flex items-center gap-1.5 mt-0.5 truncate">
                <span className="w-1.5 h-1.5 rounded-full bg-[#9CE07D] shrink-0" />
                <span className="truncate">Panduan Harga &amp; Panen</span>
              </div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-semibold text-[#C4F2BC] whitespace-nowrap shrink-0">
            Online
          </span>
        </div>

        <div className="ai-scroll flex-1 overflow-y-auto space-y-2.5 pr-1 max-h-[340px]">
          {messages.map((m, idx) => {
            if (m.role === "user") {
              return (
                <div key={idx} className="flex justify-end">
                  <div className="max-w-[88%] rounded-2xl rounded-br-sm bg-[#1E4A26] border border-white/10 px-3.5 py-2.5 text-xs text-white">
                    {m.text}
                  </div>
                </div>
              );
            }
            if (m.role === "extract") {
              return (
                <div
                  key={idx}
                  className="rounded-2xl bg-[#173D1F] border border-[#62A441] p-3.5 space-y-2.5 text-xs"
                >
                  <div className="font-bold text-[#9CE07D]">
                    Ringkasan Catatan Kebun Anda
                  </div>
                  <p className="text-white/90 leading-relaxed">{m.text}</p>
                  {onQuickCreateFromAi ? (
                    <button
                      type="button"
                      onClick={() => onQuickCreateFromAi("tomat_merah", 420)}
                      className="min-h-9 w-full rounded-full bg-[#62A441] hover:bg-[#569438] text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Masukkan ke Form Catat Panen
                    </button>
                  ) : null}
                </div>
              );
            }
            return (
              <div key={idx} className="space-y-1 text-xs leading-relaxed text-[#D8EBD9]">
                {m.title ? <div className="font-bold text-sm text-white">{m.title}</div> : null}
                <p>{m.text}</p>
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl bg-[#16381D] border border-white/10 p-3.5">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-white/75">Perkiraan Hasil Panen Anda</span>
            <span className="font-bold text-[#9CE07D] tabular-nums">
              {formatRupiah(estRevenue)}
            </span>
          </div>
          <svg viewBox="0 0 260 46" className="w-full h-11 overflow-visible">
            <path
              d="M 4 38 C 55 36, 95 28, 145 20 C 190 13, 225 10, 256 6"
              fill="none"
              stroke="#7EC95B"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <circle cx="256" cy="6" r="4" fill="#9CE07D" />
          </svg>
          <div className="flex justify-between text-[10px] text-white/55 mt-1">
            <span>Tawaran</span>
            <span>Konfirmasi</span>
            <span>Panen</span>
            <span>Dana Cair</span>
          </div>
        </div>
      </div>

      <div className="space-y-2.5 pt-1">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => runQuick("harga")}
            className="px-3 py-1.5 rounded-full bg-[#173D1F] hover:bg-[#21532B] border border-white/10 text-[11px] text-[#9CE07D] font-medium cursor-pointer"
          >
            Cek harga pasar
          </button>
          <button
            type="button"
            onClick={() => runQuick("mitigasi")}
            className="px-3 py-1.5 rounded-full bg-[#173D1F] hover:bg-[#21532B] border border-white/10 text-[11px] text-[#F5CC59] font-medium cursor-pointer"
          >
            Tips simpan segar
          </button>
          <button
            type="button"
            onClick={() => runQuick("parse")}
            className="px-3 py-1.5 rounded-full bg-[#173D1F] hover:bg-[#21532B] border border-white/10 text-[11px] text-[#D5EAD8] font-medium cursor-pointer"
          >
            Catat bibit tomat
          </button>
        </div>
        <form
          onSubmit={handleSend}
          className="rounded-full bg-[#16381D] border border-white/15 p-1.5 pl-4 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Tanya harga atau tulis catatan..."
            className="flex-1 bg-transparent text-xs text-white placeholder-[#87AD8D] py-1.5 focus:outline-none min-w-0"
          />
          <button
            type="submit"
            className="w-9 h-9 rounded-full bg-white text-[#122B1D] flex items-center justify-center shrink-0 hover:bg-[#EAF5E4] transition cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </>
  );
}