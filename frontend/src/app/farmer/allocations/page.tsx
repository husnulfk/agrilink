"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Check } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FarmerAiPanel } from "@/components/FarmerAiPanel";
import { PriceBadge, StatusBadge } from "@/components/StatusBadges";
import { farmerApi, formatRupiah } from "@/lib/api";
import type { FarmerAllocation } from "@/types/api";

export default function FarmerAllocationsPage() {
  const [allocations, setAllocations] = useState<FarmerAllocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [partialKgMap, setPartialKgMap] = useState<Record<string, number>>({});
  const [openPartialId, setOpenPartialId] = useState<string | null>(null);

  const loadAllocations = useCallback(async () => {
    try {
      const res = await farmerApi.listAllocations();
      setAllocations(res.data || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllocations();
  }, [loadAllocations]);

  const handleRespond = async (
    alloc: FarmerAllocation,
    action: "ACCEPT" | "PARTIAL_OR_REJECT"
  ) => {
    setBusyId(alloc.allocation_id);
    setMessage(null);
    try {
      const confirmed =
        action === "ACCEPT"
          ? alloc.my_quota_kg
          : Math.max(
              0,
              Math.min(
                partialKgMap[alloc.allocation_id] ?? Math.round(alloc.my_quota_kg * 0.5),
                alloc.my_quota_kg - 1
              )
            );
      const res = await farmerApi.respondAllocation(alloc.allocation_id, {
        action,
        confirmed_volume_kg: confirmed,
        reason:
          action === "PARTIAL_OR_REJECT"
            ? "Penyesuaian kapasitas panen H-3 dari petani"
            : undefined,
      });
      setMessage(res.data.message);
      setOpenPartialId(null);
      await loadAllocations();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Gagal memproses tawaran.");
    } finally {
      setBusyId(null);
    }
  };

  const waitingCount = allocations.filter(
    (a) => a.allocation_status === "WAITING_CONFIRMATION"
  ).length;

  return (
    <AppShell
      requiredRole="FARMER"
      badgeCount={waitingCount}
      rightPanel={<FarmerAiPanel pendingAllocation={allocations[0] || null} />}
    >
      <div>
        <h1 className="text-[26px] font-bold tracking-[-0.025em] text-[#14281D]">
          Tawaran Gabung Panen &amp; Konfirmasi H-3
        </h1>
        <p className="text-xs text-[#637469] mt-0.5">
          Setujui kuota untuk mengunci pendapatan, atau laporkan kendala H-3 agar
          sistem melakukan Auto Re-Pooling.
        </p>
      </div>

      {message ? (
        <div className="rounded-2xl border border-[#CDE6C2] bg-[#EAF5E4] p-4 text-xs font-semibold text-[#225C30]">
          {message}
        </div>
      ) : null}

      {loading ? (
        <div className="rounded-[24px] border border-[#E6EBE2] p-6 text-sm text-[#5C6E63]">
          Memuat daftar tawaran...
        </div>
      ) : allocations.length === 0 ? (
        <div className="rounded-[24px] border border-[#E6EBE2] bg-[#FCFDFB] p-8 text-center text-sm text-[#5C6E63]">
          Belum ada tawaran Gabung Panen masuk untuk akun Anda.
        </div>
      ) : (
        <div className="space-y-4">
          {allocations.map((a) => {
            const ratio = a.reference_price_per_kg
              ? Math.round((a.offered_price_per_kg / a.reference_price_per_kg) * 100)
              : 100;
            const waiting = a.allocation_status === "WAITING_CONFIRMATION";
            const markerLeft = Math.max(5, Math.min(95, ratio));

            return (
              <div
                key={a.allocation_id}
                className="rounded-[24px] border border-[#E6EBE2] bg-white p-5 space-y-4 botanical-shadow"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#5C6E63]">
                        {a.allocation_id} • {a.order_id}
                      </span>
                      <StatusBadge status={a.allocation_status} />
                    </div>
                    <h2 className="text-xl font-bold text-[#14281D] mt-1">
                      {a.commodity} — Kuota Anda {a.my_quota_kg} kg
                    </h2>
                    <p className="text-xs text-[#5C6E63]">
                      Pembeli: <strong className="text-[#192E22]">{a.buyer_area}</strong> •
                      Batas Panen: <strong className="text-[#192E22]">{a.harvest_deadline}</strong>
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-[#5C6E63]">Estimasi Hasil Anda</div>
                    <div className="text-2xl font-bold text-[#236B2D] tabular-nums">
                      {formatRupiah(a.estimated_gross_revenue)}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#F6F8F4] border border-[#E6EBE2] p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span>
                      Tawaran:{" "}
                      <strong className="font-bold text-[#14281D]">
                        {formatRupiah(a.offered_price_per_kg)}/kg
                      </strong>{" "}
                      vs Acuan Jabar:{" "}
                      <strong className="font-semibold text-[#192E22]">
                        {formatRupiah(a.reference_price_per_kg)}/kg
                      </strong>
                    </span>
                    <PriceBadge status={a.price_status} suffix={`(${ratio}%)`} />
                  </div>
                  <div className="relative h-3 rounded-full overflow-hidden flex">
                    <div className="w-[84%] bg-[#F6CCCC]" />
                    <div className="w-[10%] bg-[#F5DFB3]" />
                    <div className="w-[6%] bg-[#CDE6C2] flex-1" />
                    <div
                      className="absolute top-0 bottom-0 w-1.5 bg-[#122B1D] rounded-full"
                      style={{ left: `${markerLeft}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-[#6B7C71]">
                    <span>&lt;85% Merah</span>
                    <span>85–94% Kuning</span>
                    <span>≥95% Hijau</span>
                  </div>
                </div>

                {waiting ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busyId === a.allocation_id}
                        onClick={() => handleRespond(a, "ACCEPT")}
                        className="min-h-11 px-5 rounded-full bg-[#122B1D] hover:bg-[#193A27] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                      >
                        <Check className="w-4 h-4" />
                        <span>Setujui Kuota Penuh ({a.my_quota_kg} kg)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setOpenPartialId(
                            openPartialId === a.allocation_id ? null : a.allocation_id
                          )
                        }
                        className="min-h-11 px-4 rounded-full border border-[#DCE3D7] bg-white hover:bg-[#FEF9EC] text-[#192E22] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                      >
                        <AlertTriangle className="w-4 h-4 text-[#C78514]" />
                        <span>Lapor Kendala / Stok Turun H-3</span>
                      </button>
                    </div>

                    {openPartialId === a.allocation_id ? (
                      <div className="rounded-2xl bg-[#FEF6E6] border border-[#F5DFB3] p-4 flex flex-wrap items-end gap-3">
                        <div className="flex-1 min-w-[180px]">
                          <label className="block text-xs font-bold text-[#8F5A12] mb-1.5 ml-1">
                            Volume Sanggup Disetor (kg, &lt; {a.my_quota_kg} kg)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={a.my_quota_kg - 1}
                            value={
                              partialKgMap[a.allocation_id] ??
                              Math.round(a.my_quota_kg * 0.5)
                            }
                            onChange={(e) =>
                              setPartialKgMap((prev) => ({
                                ...prev,
                                [a.allocation_id]: Number(e.target.value),
                              }))
                            }
                            className="min-h-10 w-full rounded-full border border-[#E5C88B] bg-white px-4 text-sm font-bold"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={busyId === a.allocation_id}
                          onClick={() => handleRespond(a, "PARTIAL_OR_REJECT")}
                          className="min-h-10 px-5 rounded-full bg-[#122B1D] text-white text-xs font-semibold cursor-pointer"
                        >
                          Kirim &amp; Picu Re-Pooling
                        </button>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}