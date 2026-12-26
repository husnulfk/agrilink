"use client";

import React from "react";
import { Check } from "lucide-react";
import type { FarmerAllocation, WhatsAppLogAPI } from "@/types/api";

interface AllocationWaLogsProps {
  waLogs: WhatsAppLogAPI[];
  allocations: FarmerAllocation[];
  waBusyId: string | null;
  onReply: (log: WhatsAppLogAPI, action: "ACCEPT" | "PARTIAL_OR_REJECT") => void;
}

export function AllocationWaLogs({ waLogs, allocations, waBusyId, onReply }: AllocationWaLogsProps) {
  return (
    <section className="m3-section-rule space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="m3-section-title">Pesan WhatsApp Pesanan Masuk</h2>
          <p className="m3-page-subtitle">Balas pesanan atau kabari stok berkurang langsung lewat WA dalam 24 jam</p>
        </div>
        <span className="px-2.5 py-1 rounded-full font-display text-xs font-bold leading-none m3-guard-green">
          {waLogs.length} log pesan
        </span>
      </div>

      {waLogs.length === 0 ? (
        <div className="text-sm text-[var(--m3-ink-sub)]">Belum ada pesan WhatsApp pesanan masuk.</div>
      ) : (
        <div className="m3-group">
          {waLogs.map((log) => {
            const canReply =
              log.direction === "OUTBOUND" &&
              log.status === "SENT" &&
              allocations.some(
                (a) => a.allocation_id === log.allocation_id && a.allocation_status === "WAITING_CONFIRMATION"
              );
            return (
              <div key={log.log_id} className="m3-group-item space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-full font-display text-xs font-bold leading-none ${
                      log.direction === "OUTBOUND" ? "m3-guard-green" : "m3-btn-primary-tonal"
                    }`}
                  >
                    {log.direction === "OUTBOUND" ? "Pesan Masuk" : "Balasan Anda"}
                  </span>
                  <span className="text-xs num text-[var(--md-sys-color-on-surface-variant)]">
                    {log.phone} ({log.status})
                  </span>
                </div>
                <div className="text-sm leading-relaxed">{log.message}</div>
                {canReply ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={waBusyId === log.log_id}
                      onClick={() => onReply(log, "ACCEPT")}
                      className="m3-btn m3-btn-filled m3-btn-sm"
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Terima Pesanan</span>
                    </button>
                    <button
                      type="button"
                      disabled={waBusyId === log.log_id}
                      onClick={() => onReply(log, "PARTIAL_OR_REJECT")}
                      className="m3-btn m3-btn-tonal m3-btn-sm"
                    >
                      Lapor Stok Kurang 50%
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
