"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Edit3, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { formatDateIndo } from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { farmerApi, formatRupiah } from "@/lib/api";
import type { FarmerAllocation } from "@/types/api";

export default function FarmerPayoutsPage() {
  const { user } = useAuth();
  const { bankAccount, saveBankAccount } = useMarketplace();
  const { showSnack } = useTheme();

  const [allocations, setAllocations] = useState<FarmerAllocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [bankDlgOpen, setBankDlgOpen] = useState(false);
  const [bankDraft, setBankDraft] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await farmerApi.listAllocations(1, 50);
      setAllocations(res.data || []);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Gagal memuat rekap dana. Periksa sinyal internet Anda."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "FARMER") {
      Promise.resolve().then(() => loadData());
    }
  }, [user, loadData]);

  useEffect(() => {
    if (!bankDlgOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBankDlgOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [bankDlgOpen]);

  const paidList = allocations.filter((a) => a.allocation_status === "COMPLETED");
  const pendingList = allocations.filter(
    (a) =>
      a.allocation_status === "CONFIRMED" ||
      a.allocation_status === "CONFIRMED_FOR_HARVEST" ||
      a.allocation_status === "WAITING_CONFIRMATION" ||
      a.allocation_status === "PARTIAL_CONFIRMED"
  );
  const totalPaid = paidList.reduce(
    (s, x) => s + (x.estimated_gross_revenue || 0),
    0
  );
  const totalPending = pendingList.reduce(
    (s, x) => s + (x.estimated_gross_revenue || 0),
    0
  );

  const ledger = [...paidList, ...pendingList];

  return (
    <AppShell requiredRole="FARMER" showTopBar={false}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/farmer"
          className="m3-btn m3-btn-outlined"
          style={{ padding: "0 18px" }}
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Beranda</span>
        </Link>
        <button
          type="button"
          onClick={() => {
            setBankDraft(bankAccount);
            setBankDlgOpen(true);
          }}
          className="m3-btn m3-btn-tonal"
        >
          <Edit3 className="w-4 h-4" aria-hidden="true" />
          <span>Ubah Rekening</span>
        </button>
      </div>

      <div className="space-y-1">
        <h1 className="text-2xl font-medium m-0">
          Rekap Pendapatan dan Pencairan Dana
        </h1>
        <div className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
          Pembagian hasil dihitung transparan sesuai berat timbangan aktual
        </div>
      </div>

      {loadError ? (
        <div role="alert" className="p-5 rounded-[24px] m3-guard-red space-y-3">
          <div className="text-base font-medium">{loadError}</div>
          <button
            type="button"
            onClick={loadData}
            className="m3-btn"
            style={{ backgroundColor: "var(--m3-red-ink)", color: "#FFFFFF" }}
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Coba Muat Ulang</span>
          </button>
        </div>
      ) : null}

      {/* Ringkasan Dana Cair vs Menunggu + Rekening Tujuan */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          className="p-5 rounded-[24px]"
          style={{
            backgroundColor: "var(--m3-primary-container)",
            color: "var(--m3-on-primary-container)",
          }}
        >
          <div className="text-sm opacity-85">Dana Sudah Cair</div>
          <div className="num text-2xl sm:text-3xl font-semibold mt-1">
            {formatRupiah(totalPaid)}
          </div>
          <div className="text-xs opacity-80 mt-1">
            {paidList.length} transaksi selesai
          </div>
        </div>

        <div
          className="p-5 rounded-[24px]"
          style={{
            backgroundColor: "var(--m3-surface)",
            boxShadow: "var(--m3-elev-1)",
          }}
        >
          <div className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
            Menunggu Serah Terima
          </div>
          <div
            className="num text-2xl sm:text-3xl font-semibold mt-1"
            style={{ color: "var(--m3-yellow-ink)" }}
          >
            {formatRupiah(totalPending)}
          </div>
          <div className="text-xs mt-1" style={{ color: "var(--m3-ink-sub)" }}>
            {pendingList.length} pesanan aktif
          </div>
        </div>

        <div
          className="p-5 rounded-[24px]"
          style={{
            backgroundColor: "var(--m3-surface)",
            boxShadow: "var(--m3-elev-1)",
          }}
        >
          <div className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
            Rekening Pencairan
          </div>
          <div className="text-base font-medium mt-1 leading-snug">
            {bankAccount}
          </div>
          <div className="text-xs mt-1" style={{ color: "var(--m3-green-ink)" }}>
            Terverifikasi
          </div>
        </div>
      </section>

      {/* Riwayat Transfer per Nota */}
      <section className="m3-section-rule space-y-3">
        <h2 className="text-xl font-medium m-0">Riwayat Transfer per Nota</h2>

        {loading ? (
          <div className="m3-group" aria-busy="true">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="m3-group-item h-20 animate-pulse"
                style={{ backgroundColor: "var(--m3-surface-mid)" }}
              />
            ))}
          </div>
        ) : ledger.length === 0 ? (
          <div
            className="py-10 text-center text-base"
            style={{ color: "var(--m3-ink-sub)" }}
          >
            Belum ada riwayat pencairan dana.
          </div>
        ) : (
          <div className="m3-group">
            {ledger.map((item) => {
              const isPaid = item.allocation_status === "COMPLETED";
              return (
                <div
                  key={item.allocation_id}
                  className="m3-group-item flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-3 py-0.5 rounded-full text-xs font-medium ${
                          isPaid ? "m3-guard-green" : "m3-guard-yellow"
                        }`}
                      >
                        {isPaid ? "Sudah Cair" : "Menunggu Timbang"}
                      </span>
                      <span
                        className="num text-xs"
                        style={{ color: "var(--m3-ink-muted)" }}
                      >
                        {item.order_id.slice(0, 14).toUpperCase()}
                      </span>
                    </div>
                    <div className="text-base font-medium">
                      {item.my_quota_kg} kg {item.commodity}
                    </div>
                    <div className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                      Pembeli {item.buyer_area} (panen{" "}
                      {formatDateIndo(item.harvest_deadline)})
                    </div>
                  </div>
                  <div className="sm:text-right">
                    <div
                      className="num text-xl font-semibold"
                      style={{ color: "var(--m3-primary)" }}
                    >
                      {formatRupiah(item.estimated_gross_revenue)}
                    </div>
                    <div className="num text-xs" style={{ color: "var(--m3-ink-sub)" }}>
                      {item.my_quota_kg} kg x {formatRupiah(item.offered_price_per_kg)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {bankDlgOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bank-dlg-title"
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setBankDlgOpen(false);
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveBankAccount(bankDraft);
              setBankDlgOpen(false);
              showSnack("Rekening tujuan pencairan berhasil diperbarui");
            }}
            className="w-full max-w-[400px] p-6 rounded-[28px] space-y-4"
            style={{
              backgroundColor: "var(--m3-surface-low)",
              color: "var(--m3-ink)",
              boxShadow: "var(--m3-elev-3)",
            }}
          >
            <h2 id="bank-dlg-title" className="text-xl font-medium m-0">
              Ubah Rekening Pencairan
            </h2>
            <div className="space-y-1.5">
              <label
                htmlFor="bankIn"
                className="text-sm font-medium block"
                style={{ color: "var(--m3-ink-sub)" }}
              >
                Nama Bank, Nomor Rekening, dan Nama Pemilik
              </label>
              <input
                id="bankIn"
                type="text"
                required
                value={bankDraft}
                onChange={(e) => setBankDraft(e.target.value)}
                className="m3-input w-full"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBankDlgOpen(false)}
                className="m3-btn m3-btn-text"
              >
                Batal
              </button>
              <button type="submit" className="m3-btn m3-btn-filled">
                Simpan
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </AppShell>
  );
}
