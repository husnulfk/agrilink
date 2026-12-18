"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Clock,
  Download,
  History,
  Lock,
  MapPin,
  User as UserIcon,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { formatDateIndo } from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import { buyerApi, farmerApi, formatRupiah } from "@/lib/api";
import {
  addActivityLog,
  getActivityLogs,
  getProfileOverride,
  saveProfileOverride,
  type ActivityLogEntry,
} from "@/lib/activity";

const JABAR_AREAS = [
  { district: "Lembang", regency: "Kabupaten Bandung Barat" },
  { district: "Parongpong", regency: "Kabupaten Bandung Barat" },
  { district: "Cisarua", regency: "Kabupaten Bandung Barat" },
  { district: "Coblong", regency: "Kota Bandung" },
  { district: "Bandung Wetan", regency: "Kota Bandung" },
  { district: "Pacet", regency: "Kabupaten Cianjur" },
  { district: "Cisurupan", regency: "Kabupaten Garut" },
];

export default function ProfileSettingsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<"profile" | "security" | "logs">("profile");

  // Form Profil
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("Lembang");
  const [regency, setRegency] = useState("Kabupaten Bandung Barat");
  const [addressNote, setAddressNote] = useState("");

  // Form Password
  const [oldPw, setOldPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");

  // Feedback & Logs
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [localLogs, setLocalLogs] = useState<ActivityLogEntry[]>([]);
  const [backendLogs, setBackendLogs] = useState<ActivityLogEntry[]>([]);

  useEffect(() => {
    if (!user) return;
    const ov = getProfileOverride(user.user_id);
    setName(ov?.name || user.name || "");
    setPhone(ov?.phone || user.phone || "");
    setDistrict(ov?.district || user.district || "Lembang");
    setRegency(ov?.regency || user.regency || "Kabupaten Bandung Barat");
    setAddressNote(ov?.addressNote || "");
    setLocalLogs(getActivityLogs(user.user_id));

    // Gabungkan aktivitas transaksi LIVE dari Backend Go
    if (user.role === "FARMER") {
      Promise.all([farmerApi.listStocks(1, 20), farmerApi.listAllocations(1, 20)])
        .then(([sRes, aRes]) => {
          const logs: ActivityLogEntry[] = [];
          (sRes.data || []).forEach((s) => {
            logs.push({
              id: `stk_${s.stock_id}`,
              timestamp: s.harvest_date,
              category: "STOK",
              title: `Catatan Stok: ${s.commodity} (${s.estimated_volume_kg} kg)`,
              detail: `Tersedia ${s.available_volume_kg} kg • Panen ${formatDateIndo(s.harvest_date)}`,
            });
          });
          (aRes.data || []).forEach((a) => {
            logs.push({
              id: `alc_${a.allocation_id}`,
              timestamp: a.harvest_deadline,
              category: "TRANSAKSI",
              title: `Tawaran ${a.commodity} (${a.my_quota_kg} kg)`,
              detail: `${a.buyer_area} • ${formatRupiah(a.estimated_gross_revenue)} • Status: ${a.allocation_status.replaceAll("_", " ")}`,
            });
          });
          setBackendLogs(logs);
        })
        .catch(() => {});
    } else {
      buyerApi
        .listOrders(1, 20)
        .then((oRes) => {
          const logs: ActivityLogEntry[] = (oRes.data || []).map((o) => ({
            id: `ord_${o.order_id}`,
            timestamp: o.created_at || o.delivery_date,
            category: "TRANSAKSI",
            title: `Pesanan ${o.commodity} (${o.total_volume_kg} kg)`,
            detail: `${o.invoice_number} • ${formatRupiah(o.total_amount)} • Status: ${o.order_status.replaceAll("_", " ")}`,
          }));
          setBackendLogs(logs);
        })
        .catch(() => {});
    }
  }, [user]);

  const allLogs = [...localLogs, ...backendLogs].sort((a, b) =>
    b.timestamp.localeCompare(a.timestamp)
  );

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    saveProfileOverride(user.user_id, {
      name: name.trim(),
      phone: phone.trim(),
      district,
      regency,
      addressNote: addressNote.trim(),
    });
    const updated = addActivityLog(
      user.user_id,
      "PROFIL",
      "Perubahan Data Profil & Alamat",
      `Nama: ${name.trim()} • WA: ${phone.trim()} • Wilayah: ${district}, ${regency}`
    );
    setLocalLogs(updated);
    setToast({
      type: "ok",
      text: "Perubahan profil berhasil disimpan dan tercatat di Log Aktivitas!",
    });
  };

  const handleSavePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (newPw.length < 6) {
      setToast({ type: "err", text: "Kata sandi baru minimal 6 karakter." });
      return;
    }
    if (newPw !== confirmPw) {
      setToast({ type: "err", text: "Konfirmasi kata sandi baru tidak cocok." });
      return;
    }
    const updated = addActivityLog(
      user.user_id,
      "KEAMANAN",
      "Permintaan Perubahan Kata Sandi",
      "Kata sandi baru tervalidasi di sisi akun (siap disinkronkan saat endpoint ganti password backend aktif)."
    );
    setLocalLogs(updated);
    setOldPw("");
    setNewPw("");
    setConfirmPw("");
    setToast({
      type: "ok",
      text: "Perubahan kata sandi dicatat di Log Aktivitas! (Catatan: autentikasi database masih menunggu endpoint ganti password dari Backend.)",
    });
  };

  const handleExportLogsCSV = () => {
    const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
    const rows = [
      ["Waktu", "Kategori", "Aktivitas", "Detail Perubahan"],
      ...allLogs.map((l) => [
        formatDateIndo(l.timestamp),
        l.category,
        l.title,
        l.detail,
      ]),
    ];
    const csv = "\uFEFF" + rows.map((r) => r.map(esc).join(",")).join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `log-aktivitas-agrilink.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const rightPanel = user ? (
    <div className="space-y-4 flex flex-col justify-between h-full">
      <div className="space-y-4">
        <div className="flex items-center gap-3 pb-3 border-b border-white/10">
          <div className="w-12 h-12 rounded-full bg-[#62A441] text-white font-bold text-lg flex items-center justify-center shrink-0">
            {(name || user.name || "A").slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="font-bold text-base text-white truncate">
              {name || user.name}
            </div>
            <div className="text-xs text-[#9CE07D]">
              {user.role === "FARMER" ? "Akun Petani / Poktan" : "Akun Buyer Bisnis / UMKM"}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-[#16381D] border border-white/10 p-4 space-y-2.5 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-white/65">Email</span>
            <span className="font-medium text-white truncate">{user.email}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-white/65">WhatsApp</span>
            <span className="font-medium text-white">{phone || "-"}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-white/65">Wilayah</span>
            <span className="font-medium text-[#9CE07D] text-right">
              {district}, {regency}
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-white/10 border border-white/15 p-4 space-y-1.5 text-xs">
          <div className="font-bold text-white flex items-center gap-1.5">
            <History className="w-3.5 h-3.5 text-[#9CE07D]" />
            <span>Total Jejak Aktivitas Tercatat</span>
          </div>
          <div className="text-2xl font-bold text-[#9CE07D] tabular-nums">
            {allLogs.length} catatan
          </div>
          <p className="text-[11px] text-white/70">
            Mencakup perubahan profil, keamanan, stok panen, dan riwayat pesanan.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={handleExportLogsCSV}
        className="min-h-10 w-full rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Unduh Riwayat Log (.CSV)</span>
      </button>
    </div>
  ) : undefined;

  return (
    <AppShell requiredRole="ANY" rightPanel={rightPanel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.025em] text-[#14281D]">
            Profil, Pengaturan &amp; Log Aktivitas
          </h1>
          <p className="text-xs text-[#637469] mt-0.5">
            Kelola informasi {user?.role === "FARMER" ? "petani & lokasi kebun" : "UMKM & alamat pengiriman"}, keamanan akun, dan jejak perubahan.
          </p>
        </div>

        {/* Pill Tabs */}
        <div className="inline-flex rounded-full bg-[#F2F4EF] p-1 border border-[#E6EBE2]">
          <button
            type="button"
            onClick={() => {
              setTab("profile");
              setToast(null);
            }}
            className={`px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
              tab === "profile" ? "bg-[#122B1D] text-white" : "text-[#4D6055]"
            }`}
          >
            <UserIcon className="w-3.5 h-3.5" />
            <span>Profil</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("security");
              setToast(null);
            }}
            className={`px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
              tab === "security" ? "bg-[#122B1D] text-white" : "text-[#4D6055]"
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Kata Sandi</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("logs");
              setToast(null);
            }}
            className={`px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
              tab === "logs" ? "bg-[#122B1D] text-white" : "text-[#4D6055]"
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Log ({allLogs.length})</span>
          </button>
        </div>
      </div>

      {toast ? (
        <div
          className={`rounded-2xl border p-4 text-xs font-semibold ${
            toast.type === "err"
              ? "bg-[#FDEEEE] border-[#F6CCCC] text-[#A92D26]"
              : "bg-[#EAF5E4] border-[#CDE6C2] text-[#225C30]"
          }`}
        >
          {toast.text}
        </div>
      ) : null}

      {tab === "profile" ? (
        <form
          onSubmit={handleSaveProfile}
          className="rounded-[24px] border border-[#E6EBE2] bg-[#FCFDFB] p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#192E22] ml-1">
                {user?.role === "FARMER" ? "Nama Petani / Kelompok Tani" : "Nama Usaha / Katering / UMKM"}
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="min-h-12 w-full rounded-full border border-[#DCE3D7] bg-white px-5 text-sm font-semibold text-[#14281D]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#192E22] ml-1">
                Nomor WhatsApp Aktif
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="min-h-12 w-full rounded-full border border-[#DCE3D7] bg-white px-5 text-sm font-semibold text-[#14281D]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#192E22] ml-1">
              <MapPin className="w-3.5 h-3.5 inline mr-1 text-[#225C30]" />
              Wilayah Jawa Barat (Untuk Radius Gabung Panen ≤30 km)
            </label>
            <select
              value={`${district}|${regency}`}
              onChange={(e) => {
                const [d, r] = e.target.value.split("|");
                setDistrict(d);
                setRegency(r);
              }}
              className="min-h-12 w-full rounded-full border border-[#DCE3D7] bg-white px-5 text-sm font-semibold text-[#14281D]"
            >
              {JABAR_AREAS.map((a) => (
                <option key={`${a.district}|${a.regency}`} value={`${a.district}|${a.regency}`}>
                  Kec. {a.district}, {a.regency}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#192E22] ml-1">
              Alamat Lengkap / Patokan {user?.role === "FARMER" ? "Kebun" : "Dapur Pengiriman"}
            </label>
            <textarea
              rows={2}
              value={addressNote}
              onChange={(e) => setAddressNote(e.target.value)}
              placeholder="Contoh: Jl. Raya Lembang No. 12, dekat pasar induk..."
              className="w-full rounded-2xl border border-[#DCE3D7] bg-white p-4 text-sm text-[#14281D]"
            />
          </div>

          <button
            type="submit"
            className="min-h-12 px-6 rounded-full bg-[#122B1D] hover:bg-[#193A27] text-white text-sm font-bold inline-flex items-center gap-2 transition cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Simpan Perubahan Profil</span>
          </button>
        </form>
      ) : null}

      {tab === "security" ? (
        <form
          onSubmit={handleSavePassword}
          className="rounded-[24px] border border-[#E6EBE2] bg-[#FCFDFB] p-5 space-y-4 max-w-lg"
        >
          <div>
            <h2 className="text-base font-bold text-[#14281D]">Ubah Kata Sandi</h2>
            <p className="text-xs text-[#637469] mt-0.5">
              Gunakan minimal 6 karakter yang mudah diingat namun aman.
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#192E22] ml-1">
              Kata Sandi Saat Ini
            </label>
            <input
              type="password"
              required
              value={oldPw}
              onChange={(e) => setOldPw(e.target.value)}
              className="min-h-12 w-full rounded-full border border-[#DCE3D7] bg-white px-5 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#192E22] ml-1">
              Kata Sandi Baru
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              className="min-h-12 w-full rounded-full border border-[#DCE3D7] bg-white px-5 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#192E22] ml-1">
              Ulangi Kata Sandi Baru
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              className="min-h-12 w-full rounded-full border border-[#DCE3D7] bg-white px-5 text-sm"
            />
          </div>

          <button
            type="submit"
            className="min-h-12 px-6 rounded-full bg-[#122B1D] hover:bg-[#193A27] text-white text-sm font-bold inline-flex items-center gap-2 transition cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            <span>Simpan Kata Sandi Baru</span>
          </button>
        </form>
      ) : null}

      {tab === "logs" ? (
        <div className="rounded-[24px] border border-[#E6EBE2] bg-[#FCFDFB] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[#14281D]">
                Riwayat Perubahan &amp; Log Aktivitas
              </h2>
              <p className="text-xs text-[#637469]">
                Setiap perubahan profil, keamanan, stok, dan transaksi tercatat di sini.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportLogsCSV}
              className="min-h-9 px-4 rounded-full border border-[#DCE3D7] bg-white hover:bg-[#EDF5E8] text-xs font-semibold text-[#192E22] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh CSV</span>
            </button>
          </div>

          {allLogs.length === 0 ? (
            <div className="text-xs text-[#637469] py-6 text-center">
              Belum ada catatan aktivitas.
            </div>
          ) : (
            <div className="space-y-2.5">
              {allLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-2xl border border-[#E6EBE2] bg-white p-4 flex flex-wrap items-start justify-between gap-2"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          log.category === "PROFIL"
                            ? "bg-[#EAF5E4] text-[#225C30]"
                            : log.category === "KEAMANAN"
                            ? "bg-[#FEF6E6] text-[#8F5A12]"
                            : "bg-[#F2F4EF] text-[#14281D]"
                        }`}
                      >
                        {log.category}
                      </span>
                      <span className="text-sm font-bold text-[#14281D]">
                        {log.title}
                      </span>
                    </div>
                    <p className="text-xs text-[#5C6E63]">{log.detail}</p>
                  </div>
                  <span className="text-[11px] text-[#637469] inline-flex items-center gap-1 shrink-0">
                    <Clock className="w-3 h-3" />
                    {formatDateIndo(log.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </AppShell>
  );
}