"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, MapPin, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { buyerApi, publicApi } from "@/lib/api";
import { useDialogFocusTrap } from "@/lib/useDialogFocusTrap";
import type { BuyerAddressAPI, RegionCityAPI, User } from "@/types/api";

interface AddressSelectorProps {
  user: User | null;
  selectedAddress: BuyerAddressAPI | null;
  onSelectAddress: (addr: BuyerAddressAPI | null) => void;
}

interface AddressFormState {
  id?: string;
  label: string;
  recipient_name: string;
  phone: string;
  city_name: string;
  district_name: string;
  full_address: string;
  is_default: boolean;
}

type FieldErrors = Partial<Record<keyof AddressFormState, string>>;

function buildProfileFallback(user: User | null): BuyerAddressAPI | null {
  if (!user || !user.default_delivery_address) return null;
  return {
    id: "__profile__",
    user_id: user.user_id,
    label: "Profil Akun",
    recipient_name: user.name || "Penerima",
    phone: user.phone || "",
    district_name: user.district || "",
    city_name: user.regency || "",
    full_address: user.default_delivery_address,
    latitude: user.lat || 0,
    longitude: user.lng || 0,
    is_default: true,
    created_at: "",
    updated_at: "",
  };
}

export function AddressSelector({
  user,
  selectedAddress,
  onSelectAddress,
}: AddressSelectorProps) {
  const [addresses, setAddresses] = useState<BuyerAddressAPI[]>([]);
  const [regions, setRegions] = useState<RegionCityAPI[]>([]);
  const [loading, setLoading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  // Searchable region dropdown state
  const [regionMenuOpen, setRegionMenuOpen] = useState(false);
  const [regionQuery, setRegionQuery] = useState("");
  const regionRef = useRef<HTMLDivElement | null>(null);

  const [form, setForm] = useState<AddressFormState>({
    label: "",
    recipient_name: user?.name || "",
    phone: user?.phone || "",
    city_name: user?.regency || "",
    district_name: user?.district || "",
    full_address: "",
    is_default: true,
  });

  const pickerRef = useDialogFocusTrap(pickerOpen, () => setPickerOpen(false));
  const formRef = useDialogFocusTrap(formOpen, () => {
    if (!saving) setFormOpen(false);
  });

  const loadData = useCallback(async () => {
    if (!user || user.role !== "BUYER") {
      setAddresses([]);
      return;
    }
    setLoading(true);
    try {
      const [addrRes, regRes] = await Promise.all([
        buyerApi.listAddresses().catch(() => null),
        publicApi.regions().catch(() => null),
      ]);
      if (regRes?.data?.length) setRegions(regRes.data);
      const list = addrRes?.data || [];
      setAddresses(list);
      if (list.length > 0) {
        const stillExists =
          selectedAddress && list.some((a) => a.id === selectedAddress.id);
        if (!stillExists) {
          onSelectAddress(list.find((a) => a.is_default) || list[0]);
        }
      } else {
        onSelectAddress(buildProfileFallback(user));
      }
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.user_id, user?.role]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (!regionMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (regionRef.current && !regionRef.current.contains(e.target as Node)) {
        setRegionMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [regionMenuOpen]);

  const flatRegions = useMemo(() => {
    const out: { city: string; district: string; label: string }[] = [];
    for (const r of regions) {
      for (const d of r.districts) {
        out.push({
          city: r.regency,
          district: d.name,
          label: `Kec. ${d.name}, ${r.regency}`,
        });
      }
    }
    const q = regionQuery.trim().toLowerCase();
    if (!q) return out;
    return out.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.district.toLowerCase().includes(q) ||
        item.city.toLowerCase().includes(q)
    );
  }, [regions, regionQuery]);

  const openCreateForm = () => {
    setServerError(null);
    setFieldErrors({});
    setRegionQuery("");
    setForm({
      label: addresses.length === 0 ? "Utama" : "",
      recipient_name: user?.name || "",
      phone: user?.phone || "",
      city_name: user?.regency || "",
      district_name: user?.district || "",
      full_address: "",
      is_default: addresses.length === 0,
    });
    setPickerOpen(false);
    setFormOpen(true);
  };

  const openEditForm = (addr: BuyerAddressAPI) => {
    setServerError(null);
    setFieldErrors({});
    setRegionQuery("");
    setForm({
      id: addr.id,
      label: addr.label,
      recipient_name: addr.recipient_name,
      phone: addr.phone,
      city_name: addr.city_name,
      district_name: addr.district_name,
      full_address: addr.full_address,
      is_default: addr.is_default,
    });
    setPickerOpen(false);
    setFormOpen(true);
  };

  const validate = (): boolean => {
    const errs: FieldErrors = {};
    if (!form.label.trim()) errs.label = "Label alamat wajib diisi.";
    if (!form.recipient_name.trim())
      errs.recipient_name = "Nama penerima wajib diisi.";
    if (!form.phone.trim() || form.phone.trim().length < 8)
      errs.phone = "Nomor HP/WA minimal 8 digit.";
    if (!form.city_name.trim() || !form.district_name.trim())
      errs.district_name = "Pilih kota/kabupaten & kecamatan.";
    if (!form.full_address.trim() || form.full_address.trim().length < 6)
      errs.full_address = "Alamat lengkap wajib diisi.";
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setSaving(true);
    setServerError(null);
    try {
      const payload = {
        label: form.label.trim(),
        recipient_name: form.recipient_name.trim(),
        phone: form.phone.trim(),
        city_name: form.city_name.trim(),
        district_name: form.district_name.trim(),
        full_address: form.full_address.trim(),
        is_default: form.is_default,
      };
      const res = form.id
        ? await buyerApi.updateAddress(form.id, payload)
        : await buyerApi.createAddress(payload);
      const saved = res.data;
      const listRes = await buyerApi.listAddresses();
      setAddresses(listRes.data || []);
      onSelectAddress(saved);
      setFormOpen(false);
    } catch (err) {
      setServerError(
        err instanceof Error
          ? err.message.replace(/^\[[A-Z0-9_]+\]\s*/, "")
          : "Gagal menyimpan alamat."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setServerError(null);
    try {
      await buyerApi.deleteAddress(id);
      const listRes = await buyerApi.listAddresses();
      const nextList = listRes.data || [];
      setAddresses(nextList);
      if (selectedAddress?.id === id) {
        onSelectAddress(
          nextList.find((a) => a.is_default) ||
            nextList[0] ||
            buildProfileFallback(user)
        );
      }
    } catch (err) {
      setServerError(
        err instanceof Error
          ? err.message.replace(/^\[[A-Z0-9_]+\]\s*/, "")
          : "Gagal menghapus alamat."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const active = selectedAddress || buildProfileFallback(user);
  const canManage = user?.role === "BUYER";

  return (
    <div className="space-y-2">
      <div className="font-display text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
        Alamat Pengiriman
      </div>

      <div
        className="rounded-[18px] p-3.5 flex items-start justify-between gap-3"
        style={{
          backgroundColor: "var(--md-sys-color-surface-container)",
          border:
            "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 55%, transparent)",
        }}
      >
        {loading ? (
          <div className="h-12 w-full rounded-xl animate-pulse bg-[var(--md-sys-color-surface-container-high)]" />
        ) : active ? (
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center px-2 py-0.5 rounded-full font-display text-[11px] font-bold leading-none"
                style={{
                  backgroundColor: "var(--md-sys-color-primary-container)",
                  color: "var(--md-sys-color-on-primary-container)",
                }}
              >
                {active.is_default ? active.label || "Utama" : active.label}
              </span>
              <span className="font-display text-sm font-extrabold truncate">
                {active.recipient_name}
              </span>
              {active.phone ? (
                <span className="text-xs num text-[var(--md-sys-color-on-surface-variant)]">
                  {active.phone}
                </span>
              ) : null}
            </div>
            <div className="text-xs leading-relaxed text-[var(--md-sys-color-on-surface-variant)]">
              {active.full_address}
              {active.district_name || active.city_name
                ? ` — ${[active.district_name, active.city_name].filter(Boolean).join(", ")}`
                : ""}
            </div>
          </div>
        ) : (
          <div className="min-w-0 flex-1 flex items-center gap-2 text-xs text-[var(--md-sys-color-on-surface-variant)] py-1">
            <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Belum ada alamat pengiriman tersimpan.</span>
          </div>
        )}

        {canManage ? (
          <button
            type="button"
            onClick={() => (addresses.length > 0 ? setPickerOpen(true) : openCreateForm())}
            className="m3-btn m3-btn-tonal m3-btn-sm shrink-0"
          >
            {addresses.length > 0 ? "Ganti" : "+ Tambah"}
          </button>
        ) : null}
      </div>

      {/* Picker Modal / Bottom Sheet */}
      {pickerOpen ? (
        <div
          ref={pickerRef}
          className="m3-scrim-enter fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4"
          style={{ backgroundColor: "var(--md-scrim)" }}
          role="dialog"
          aria-modal="true"
          aria-label="Pilih Alamat Pengiriman"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPickerOpen(false);
          }}
        >
          <div
            className="m3-sheet-enter w-full max-w-[520px] max-h-[85vh] overflow-y-auto p-5 sm:p-6 space-y-4 rounded-t-[28px] sm:rounded-[28px]"
            style={{
              backgroundColor: "var(--md-sys-color-surface-container-high)",
              color: "var(--md-sys-color-on-surface)",
              boxShadow: "var(--m3-elev-3)",
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-extrabold m-0">
                Pilih Alamat Pengiriman
              </h2>
              <button
                type="button"
                aria-label="Tutup daftar alamat"
                onClick={() => setPickerOpen(false)}
                className="m3-icon-btn"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {serverError ? (
              <div role="alert" className="p-3 rounded-2xl m3-guard-red text-xs font-medium">
                {serverError}
              </div>
            ) : null}

            <div className="space-y-2.5">
              {addresses.map((addr) => {
                const isSelected = active?.id === addr.id;
                return (
                  <div
                    key={addr.id}
                    className="rounded-[18px] p-3.5 transition-colors cursor-pointer"
                    style={{
                      backgroundColor: isSelected
                        ? "color-mix(in srgb, var(--md-sys-color-primary-container) 55%, var(--md-sys-color-surface-container))"
                        : "var(--md-sys-color-surface-container)",
                      border: isSelected
                        ? "1.5px solid var(--md-sys-color-primary)"
                        : "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 50%, transparent)",
                    }}
                    onClick={() => {
                      onSelectAddress(addr);
                      setPickerOpen(false);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectAddress(addr);
                        setPickerOpen(false);
                      }
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-extrabold">
                            {addr.label}
                          </span>
                          {addr.is_default ? (
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                              style={{
                                backgroundColor: "var(--md-sys-color-primary)",
                                color: "var(--md-sys-color-on-primary)",
                              }}
                            >
                              Utama
                            </span>
                          ) : null}
                        </div>
                        <div className="text-xs font-medium">
                          {addr.recipient_name} · <span className="num">{addr.phone}</span>
                        </div>
                        <div className="text-xs text-[var(--md-sys-color-on-surface-variant)] leading-relaxed">
                          {addr.full_address} — {addr.district_name}, {addr.city_name}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {isSelected ? (
                          <span
                            className="w-6 h-6 rounded-full inline-flex items-center justify-center mr-1"
                            style={{
                              backgroundColor: "var(--md-sys-color-primary)",
                              color: "var(--md-sys-color-on-primary)",
                            }}
                          >
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                        ) : null}
                        <button
                          type="button"
                          aria-label={`Edit alamat ${addr.label}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditForm(addr);
                          }}
                          className="m3-icon-btn w-8 h-8"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === addr.id}
                          aria-label={`Hapus alamat ${addr.label}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDelete(addr.id);
                          }}
                          className="m3-icon-btn w-8 h-8"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={openCreateForm}
              className="m3-btn m3-btn-filled w-full"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah Alamat Baru</span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Form Modal (Tambah / Edit Alamat) */}
      {formOpen ? (
        <div
          ref={formRef}
          className="m3-scrim-enter fixed inset-0 z-[75] flex items-end sm:items-center justify-center p-0 sm:p-4"
          style={{ backgroundColor: "var(--md-scrim)" }}
          role="dialog"
          aria-modal="true"
          aria-label={form.id ? "Edit Alamat Pengiriman" : "Tambah Alamat Baru"}
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setFormOpen(false);
          }}
        >
          <form
            onSubmit={handleSave}
            className="m3-sheet-enter w-full max-w-[520px] max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4 rounded-t-[28px] sm:rounded-[28px]"
            style={{
              backgroundColor: "var(--md-sys-color-surface-container-high)",
              color: "var(--md-sys-color-on-surface)",
              boxShadow: "var(--m3-elev-3)",
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-extrabold m-0">
                {form.id ? "Edit Alamat Pengiriman" : "Tambah Alamat Baru"}
              </h2>
              <button
                type="button"
                disabled={saving}
                aria-label="Tutup form alamat"
                onClick={() => setFormOpen(false)}
                className="m3-icon-btn"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {serverError ? (
              <div role="alert" className="p-3 rounded-2xl m3-guard-red text-xs font-medium">
                {serverError}
              </div>
            ) : null}

            <div className="space-y-1">
              <label className="m3-label" htmlFor="addr-label">
                Label Alamat
              </label>
              <input
                id="addr-label"
                className="m3-input w-full"
                placeholder="Contoh: Dapur Utama, Cabang Dago"
                value={form.label}
                onChange={(e) => setForm((p) => ({ ...p, label: e.target.value }))}
              />
              {fieldErrors.label ? (
                <div className="text-xs text-[var(--md-sys-color-error)]">
                  {fieldErrors.label}
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="m3-label" htmlFor="addr-recipient">
                  Nama Penerima / PIC
                </label>
                <input
                  id="addr-recipient"
                  className="m3-input w-full"
                  placeholder="Nama lengkap"
                  value={form.recipient_name}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, recipient_name: e.target.value }))
                  }
                />
                {fieldErrors.recipient_name ? (
                  <div className="text-xs text-[var(--md-sys-color-error)]">
                    {fieldErrors.recipient_name}
                  </div>
                ) : null}
              </div>

              <div className="space-y-1">
                <label className="m3-label" htmlFor="addr-phone">
                  No. HP / WhatsApp
                </label>
                <input
                  id="addr-phone"
                  className="m3-input num w-full"
                  placeholder="0812xxxxxxxx"
                  value={form.phone}
                  onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
                />
                {fieldErrors.phone ? (
                  <div className="text-xs text-[var(--md-sys-color-error)]">
                    {fieldErrors.phone}
                  </div>
                ) : null}
              </div>
            </div>

            {/* Searchable City & District Selector */}
            <div className="space-y-1 relative" ref={regionRef}>
              <span className="m3-label">Kota/Kabupaten &amp; Kecamatan</span>
              <button
                type="button"
                onClick={() => setRegionMenuOpen((v) => !v)}
                className="m3-input w-full flex items-center justify-between gap-2 text-left"
              >
                <span
                  className={
                    form.district_name
                      ? "truncate"
                      : "text-[var(--md-sys-color-on-surface-variant)]"
                  }
                >
                  {form.district_name
                    ? `Kec. ${form.district_name}, ${form.city_name}`
                    : "Pilih wilayah pengiriman"}
                </span>
                <ChevronDown className="w-4 h-4 shrink-0 opacity-70" aria-hidden="true" />
              </button>

              {regionMenuOpen ? (
                <div
                  className="absolute left-0 right-0 mt-1 rounded-2xl p-2 z-20 space-y-2 max-h-60 overflow-y-auto"
                  style={{
                    backgroundColor: "var(--md-sys-color-surface-container-highest)",
                    boxShadow: "var(--m3-elev-2)",
                  }}
                >
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[var(--md-sys-color-surface-container)]">
                    <Search className="w-3.5 h-3.5 opacity-60 shrink-0" aria-hidden="true" />
                    <input
                      type="text"
                      value={regionQuery}
                      onChange={(e) => setRegionQuery(e.target.value)}
                      placeholder="Cari kecamatan atau kota..."
                      className="bg-transparent outline-none text-xs w-full"
                    />
                  </div>
                  <div className="space-y-0.5">
                    {flatRegions.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                        Wilayah tidak ditemukan.
                      </div>
                    ) : (
                      flatRegions.map((item) => {
                        const activeReg =
                          form.city_name === item.city &&
                          form.district_name === item.district;
                        return (
                          <button
                            key={`${item.city}-${item.district}`}
                            type="button"
                            onClick={() => {
                              setForm((p) => ({
                                ...p,
                                city_name: item.city,
                                district_name: item.district,
                              }));
                              setRegionMenuOpen(false);
                              setRegionQuery("");
                            }}
                            className="w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2 transition-colors hover:bg-[var(--md-sys-color-surface-container)]"
                            style={
                              activeReg
                                ? {
                                    backgroundColor: "var(--md-sys-color-primary-container)",
                                    color: "var(--md-sys-color-on-primary-container)",
                                    fontWeight: 700,
                                  }
                                : undefined
                            }
                          >
                            <span>{item.label}</span>
                            {activeReg ? <Check className="w-3.5 h-3.5 shrink-0" /> : null}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              ) : null}

              {fieldErrors.district_name ? (
                <div className="text-xs text-[var(--md-sys-color-error)]">
                  {fieldErrors.district_name}
                </div>
              ) : null}
            </div>

            <div className="space-y-1">
              <label className="m3-label" htmlFor="addr-full">
                Alamat Lengkap &amp; Patokan Bongkar
              </label>
              <textarea
                id="addr-full"
                rows={3}
                className="m3-input w-full py-2 min-h-[76px]"
                placeholder="Nama jalan, nomor bangunan, lantai atau patokan pintu bongkar"
                value={form.full_address}
                onChange={(e) =>
                  setForm((p) => ({ ...p, full_address: e.target.value }))
                }
              />
              {fieldErrors.full_address ? (
                <div className="text-xs text-[var(--md-sys-color-error)]">
                  {fieldErrors.full_address}
                </div>
              ) : null}
            </div>

            <label className="flex items-center gap-2.5 text-sm cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.is_default}
                onChange={(e) =>
                  setForm((p) => ({ ...p, is_default: e.target.checked }))
                }
                className="w-4 h-4 accent-[var(--md-sys-color-primary)]"
              />
              <span>Jadikan alamat utama</span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setFormOpen(false)}
                className="m3-btn m3-btn-text"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="m3-btn m3-btn-filled"
              >
                {saving ? "Menyimpan..." : "Simpan Alamat"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
