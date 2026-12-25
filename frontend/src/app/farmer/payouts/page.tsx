"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Edit3, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { formatDateIndo } from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { farmerApi, formatRupiah } from "@/lib/api";
import { useDialogFocusTrap } from "@/lib/useDialogFocusTrap";
import type { FarmerPayoutItemAPI, FarmerPayoutsAPI } from "@/types/api";

export default function FarmerPayoutsPage() {
  const { user } = useAuth();
  const { bankAccount, saveBankAccount } = useMarketplace();
  const { showSnack } = useTheme();

  const [ledger, setLedger] = useState<FarmerPayoutsAPI | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [bankDlgOpen, setBankDlgOpen] = useState(false);
  const [bankDraft, setBankDraft] = useState("");
  const [bankConfirmOpen, setBankConfirmOpen] = useState(false);
  const [savingBank, setSavingBank] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await farmerApi.payouts();
      setLedger(res.data);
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
      Promise.resolve().then(() => void loadData());
    }
  }, [user, loadData]);

  const bankDlgRef = useDialogFocusTrap(bankDlgOpen, () => setBankDlgOpen(false));

  const activeBank = ledger?.bank_account || bankAccount;
  const items: FarmerPayoutItemAPI[] = ledger?.items || [];

  const executeSaveBank = async () => {
    setSavingBank(true);
    setLoadError(null);
    try {
      await saveBankAccount(bankDraft);
      setBankConfirmOpen(false);
      setBankDlgOpen(false);
      showSnack("Rekening tujuan pencairan berhasil diperbarui");
      await loadData();
    } catch (err) {
      setBankConfirmOpen(false);
      setLoadError(
        err instanceof Error ? err.message : "Gagal memperbarui rekening pencairan."
      );
    } finally {
      setSavingBank(false);
    }
  };

  return (
    <AppShell requiredRole="FARMER" showTopBar={false}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/farmer" className="m3-btn m3-btn-tonal m3-btn-sm">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Beranda</span>
        </Link>
        <button
          type="button"
          onClick={() => {
            setBankDraft(activeBank);
            setBankDlgOpen(true);
          }}
          className="m3-btn m3-btn-tonal m3-btn-sm"
        >
          <Edit3 className="w-4 h-4" aria-hidden="true" />
          <span>Ubah Rekening</span>
        </button>
      </div>

      <div>
        <h1 className="m3-page-title">Rekap Pendapatan dan Pencairan Dana</h1>
        <p className="m3-page-subtitle">
          Hasil panen kamu dihitung adil sesuai berat timbangan aktual
        </p>
      </div>

      {loadError ? (
        <div role="alert" className="p-5 rounded-[24px] m3-guard-red space-y-3">
          <div className="text-base font-medium">{loadError}</div>
          <button
            type="button"
            onClick={loadData}
            className="m3-btn"
            style={{ backgroundColor: "var(--m3-error-fill)", color: "var(--m3-on-error-fill)" }}
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Coba Muat Ulang</span>
          </button>
        </div>
      ) : null}

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div
          className="p-5 rounded-[24px]"
          style={{
            backgroundColor: "var(--md-sys-color-primary-container)",
            color: "var(--md-sys-color-on-primary-container)",
          }}
        >
          <div className="font-display text-xs font-bold opacity-85">Dana Sudah Cair</div>
          <div className="font-display num text-2xl sm:text-3xl font-extrabold mt-1">
            {formatRupiah(ledger?.total_paid || 0)}
          </div>
          <div className="text-xs opacity-80 mt-1">
            {ledger?.paid_count || 0} transaksi selesai
          </div>
        </div>

        <div className="tonal-card">
          <div
            className="font-display text-xs font-bold"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Menunggu Serah Terima
          </div>
          <div
            className="font-display num text-2xl sm:text-3xl font-extrabold mt-1"
            style={{ color: "var(--md-sys-color-tertiary)" }}
          >
            {formatRupiah(ledger?.total_pending || 0)}
          </div>
          <div
            className="text-xs mt-1"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            {ledger?.pending_count || 0} pesanan aktif
          </div>
        </div>

        <div className="tonal-card">
          <div
            className="font-display text-xs font-bold"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Rekening Pencairan
          </div>
          <div className="font-display text-sm font-bold mt-1.5 leading-snug">
            {activeBank || "Belum diatur"}
          </div>
          <div
            className="text-xs font-semibold mt-1"
            style={{ color: "var(--md-sys-color-primary)" }}
          >
            {activeBank ? "Terverifikasi" : "Klik Ubah Rekening"}
          </div>
        </div>
      </section>

      <section className="m3-section-rule space-y-3">
        <h2 className="m3-section-title">Riwayat Transfer per Nota</h2>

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
        ) : items.length === 0 ? (
          <div
            className="py-10 text-center text-base"
            style={{ color: "var(--m3-ink-sub)" }}
          >
            Belum ada riwayat pencairan dana.
          </div>
        ) : (
          <div className="m3-group">
            {items.map((item) => {
              const isPaid = item.status === "PAID";
              return (
                <div
                  key={item.allocation_id}
                  className="m3-group-item flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-full font-display text-xs font-bold leading-none ${
                          isPaid ? "m3-guard-green" : "m3-guard-yellow"
                        }`}
                      >
                        {isPaid ? "Sudah Cair" : "Menunggu Timbang"}
                      </span>
                      <span
                        className="font-mono-code text-xs"
                        style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                      >
                        {item.invoice_number}
                      </span>
                    </div>
                    <div className="font-display text-base font-bold">
                      {item.actual_kg} kg {item.commodity}
                    </div>
                    <div
                      className="text-xs"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                    >
                      {item.buyer_name} ({formatDateIndo(item.date)})
                    </div>
                  </div>
                  <div
                    className="flex items-baseline justify-between sm:block sm:text-right pt-2 sm:pt-0 border-t sm:border-t-0"
                    style={{
                      borderColor:
                        "color-mix(in srgb, var(--md-sys-color-outline-variant) 45%, transparent)",
                    }}
                  >
                    <div
                      className="font-display num text-lg font-extrabold"
                      style={{ color: "var(--md-sys-color-primary)" }}
                    >
                      {formatRupiah(item.amount)}
                    </div>
                    <div
                      className="num text-xs"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                    >
                      {item.actual_kg} kg × {formatRupiah(item.unit_price)}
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
          ref={bankDlgRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="bank-dlg-title"
          className="m3-scrim-enter fixed inset-0 z-[55] flex items-center justify-center p-4"
          style={{ backgroundColor: "var(--md-scrim)" }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setBankDlgOpen(false);
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (bankDraft.trim().length < 5) return;
              setBankConfirmOpen(true);
            }}
            className="m3-sheet-enter w-full max-w-[400px] p-6 rounded-[28px] space-y-4"
            style={{
              backgroundColor: "var(--md-sys-color-surface-container-high)",
              color: "var(--md-sys-color-on-surface)",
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
                minLength={5}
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
                Lanjut Konfirmasi
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <ConfirmDialog
        open={bankConfirmOpen}
        title="Konfirmasi Perubahan Rekening"
        description="Pencairan dana berikutnya akan dikirim ke rekening baru ini. Pastikan nama pemilik dan nomor sudah benar."
        items={[
          { label: "Rekening Lama", value: activeBank || "Belum diatur" },
          { label: "Rekening Baru", value: bankDraft.trim(), highlight: true },
        ]}
        confirmLabel="Simpan Rekening"
        tone="warning"
        busy={savingBank}
        onConfirm={executeSaveBank}
        onCancel={() => setBankConfirmOpen(false)}
      />
    </AppShell>
  );
}
