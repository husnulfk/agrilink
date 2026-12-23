"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Clock,
  Download,
  History,
  Lock,
  MapPin,
  MessageCircle,
  User as UserIcon,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { formatDateIndo } from "@/components/StatusBadges";
import { useAuth } from "@/context/AuthContext";
import {
  activityApi,
  buildAdminWhatsAppUrl,
  buyerApi,
  farmerApi,
  formatRupiah,
} from "@/lib/api";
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

const RECEIVING_WINDOWS = [
  "05.00 - 07.00 WIB",
  "08.00 - 10.00 WIB",
  "14.00 - 16.00 WIB",
];

function mapAuditCategory(action: string): ActivityLogEntry["category"] {
  const up = (action || "").toUpperCase();
  if (up.includes("STOCK") || up.includes("STOK")) return "STOK";
  if (up.includes("LOGIN") || up.includes("AUTH") || up.includes("PASSWORD")) return "KEAMANAN";
  if (up.includes("PROFILE") || up.includes("USER")) return "PROFIL";
  return "TRANSAKSI";
}

export default function ProfileSettingsPage() {
  const { user } = useAuth();
  const [tab, setTab] = useState<"profile" | "security" | "logs">("profile");

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [district, setDistrict] = useState("Lembang");
  const [regency, setRegency] = useState("Kabupaten Bandung Barat");
  const [addressNote, setAddressNote] = useState("");
  const [receivingWindow, setReceivingWindow] = useState(RECEIVING_WINDOWS[0]);

  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [localLogs, setLocalLogs] = useState<ActivityLogEntry[]>([]);
  const [serverAuditLogs, setServerAuditLogs] = useState<ActivityLogEntry[]>([]);
  const [backendLogs, setBackendLogs] = useState<ActivityLogEntry[]>([]);

  useEffect(() => {
    if (!user) return;
    const ov = getProfileOverride(user.user_id);
    setName(ov?.name || user.name || "");
    setPhone(ov?.phone || user.phone || "");
    setDistrict(ov?.district || user.district || "Lembang");
    setRegency(ov?.regency || user.regency || "Kabupaten Bandung Barat");
    setAddressNote(ov?.addressNote || "");
    setReceivingWindow(ov?.receivingWindow || RECEIVING_WINDOWS[0]);
    setLocalLogs(getActivityLogs(user.user_id));

    activityApi
      .listAuditLogs(1, 50)
      .then((res) => {
        const mapped: ActivityLogEntry[] = (res.data || []).map((item) => {
          const metaPairs = item.metadata
            ? Object.entries(item.metadata)
                .slice(0, 3)
                .map(([k, v]) => `${k.replaceAll("_", " ")}: ${String(v)}`)
                .join(" • ")
            : "";
          return {
            id: `audit_${item.audit_id}`,
            timestamp: item.created_at,
            category: mapAuditCategory(item.action),
            title: item.action.replaceAll("_", " "),
            detail: metaPairs || `Pembaruan data ${item.entity_type}.`,
          };
        });
        setServerAuditLogs(mapped);
      })
      .catch(() => {});

    if (user.role === "FARMER") {
      Promise.all([farmerApi.listStocks(1, 20), farmerApi.listAllocations(1, 20)])
        .then(([sRes, aRes]) => {
          const logs: ActivityLogEntry[] = [];
          (sRes.data || []).forEach((s) => {
            logs.push({
              id: `stk_${s.stock_id}`,
              timestamp: s.harvest_date,
              category: "STOK",
              title: `Stok ${s.commodity} (${s.estimated_volume_kg} kg)`,
              detail: `Tersedia ${s.available_volume_kg} kg • Panen ${formatDateIndo(s.harvest_date)}`,
            });
          });
          (aRes.data || []).forEach((a) => {
            logs.push({
              id: `alc_${a.allocation_id}`,
              timestamp: a.harvest_deadline,
              category: "TRANSAKSI",
              title: `Pesanan ${a.commodity} (${a.my_quota_kg} kg)`,
              detail: `${a.buyer_area} • ${formatRupiah(a.estimated_gross_revenue)}`,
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
            detail: `${o.invoice_number} • ${formatRupiah(o.total_amount)}`,
          }));
          setBackendLogs(logs);
        })
        .catch(() => {});
    }
  }, [user]);

  const combined =
    serverAuditLogs.length > 0
      ? [...serverAuditLogs, ...localLogs]
      : [...localLogs, ...backendLogs];

  const allLogs = combined.sort((a, b) =>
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
      receivingWindow,
    });
    const updated = addActivityLog(
      user.user_id,
      "PROFIL",
      "Preferensi Profil & Alamat Diperbarui",
      `Nama: ${name.trim()} • WA: ${phone.trim()} • Wilayah: ${district}, ${regency}`
    );
    setLocalLogs(updated);
    setToast({
      type: "ok",
      text: "Catatan profil dan jadwal pengiriman tersimpan di perangkat ini.",
    });
  };

  const handleExportLogsCSV = () => {
    const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;
    const rows = [
      ["Waktu", "Kategori", "Aktivitas", "Detail"],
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
    a.download = "riwayat-aktivitas-agrilink.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const waPasswordHelpUrl = buildAdminWhatsAppUrl(
    `Halo Admin AgriLink Jabar, saya ${name || user?.name || ""} (${user?.email || ""}) ingin mengajukan penggantian kata sandi akun.`
  );

  const rightPanel = user ? (
    <div className="space-y-4 flex flex-col justify-between h-full">
      <div className="space-y-4">
        <div className="flex items-center gap-3 pb-4 border-b border-[#D8E0D4]">
          <div className="w-12 h-12 rounded-2xl bg-[#0D2914] text-[#86E076] font-extrabold text-lg flex items-center justify-center shrink-0">
            {(name || user.name || "A").slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-lg text-[#112416] truncate">
              {name || user.name}
            </div>
            <div className="text-sm font-semibold text-[#164E1C]">
              {user.role === "FARMER" ? "Akun Petani" : "Akun Buyer Bisnis"}
            </div>
          </div>
        </div>

        <dl className="rounded-2xl bg-white border border-[#D8E0D4] p-4 space-y-3 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-[#4F6153]">Email</dt>
            <dd className="font-bold text-[#112416] truncate">{user.email}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-[#4F6153]">WhatsApp</dt>
            <dd className="font-mono-code font-bold text-[#112416]">{phone || "-"}</dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-[#4F6153]">Wilayah</dt>
            <dd className="font-bold text-[#164E1C] text-right">
              {district}, {regency}
            </dd>
          </div>
          {user.role === "BUYER" ? (
            <div className="flex justify-between gap-2">
              <dt className="text-[#4F6153]">Jam Terima</dt>
              <dd className="font-bold text-[#112416]">{receivingWindow}</dd>
            </div>
          ) : null}
        </dl>

        <div className="rounded-2xl bg-white border border-[#D8E0D4] p-4 space-y-1.5">
          <div className="text-sm font-bold text-[#4F6153] flex items-center gap-2">
            <History className="w-4 h-4 text-[#164E1C]" aria-hidden="true" />
            <span>Total Riwayat Aktivitas</span>
          </div>
          <div className="text-2xl font-extrabold text-[#112416] font-mono-code">
            {allLogs.length} catatan
          </div>
          <p className="text-sm text-[#4F6153]">
            Mencatat aktivitas stok, pesanan, dan preferensi akun Anda.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={handleExportLogsCSV}
        className="agri-control w-full bg-white hover:bg-[#EDF6E8] border-2 border-[#C9D4C4] text-[#112416] text-base font-bold inline-flex items-center justify-center gap-2 transition cursor-pointer"
      >
        <Download className="w-5 h-5 text-[#164E1C]" aria-hidden="true" />
        <span>Unduh Riwayat (.CSV)</span>
      </button>
    </div>
  ) : undefined;

  return (
    <AppShell requiredRole="ANY" rightPanel={rightPanel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#112416]">
            Profil &amp; Pengaturan Akun
          </h1>
          <p className="text-base lg:text-sm text-[#334738] mt-0.5">
            Kelola catatan alamat, jam terima barang, dan riwayat aktivitas Anda.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setTab("profile");
              setToast(null);
            }}
            className={`min-h-12 lg:min-h-10 px-4 lg:px-3.5 rounded-xl text-base lg:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition border-2 ${
              tab === "profile"
                ? "bg-[#0D2914] text-white border-[#0D2914]"
                : "bg-white text-[#112416] border-[#C9D4C4] hover:bg-[#F7F9F5]"
            }`}
          >
            <UserIcon className="w-4 h-4" aria-hidden="true" />
            <span>Profil</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("security");
              setToast(null);
            }}
            className={`min-h-12 lg:min-h-10 px-4 lg:px-3.5 rounded-xl text-base lg:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition border-2 ${
              tab === "security"
                ? "bg-[#0D2914] text-white border-[#0D2914]"
                : "bg-white text-[#112416] border-[#C9D4C4] hover:bg-[#F7F9F5]"
            }`}
          >
            <Lock className="w-4 h-4" aria-hidden="true" />
            <span>Keamanan</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab("logs");
              setToast(null);
            }}
            className={`min-h-12 lg:min-h-10 px-4 lg:px-3.5 rounded-xl text-base lg:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition border-2 ${
              tab === "logs"
                ? "bg-[#0D2914] text-white border-[#0D2914]"
                : "bg-white text-[#112416] border-[#C9D4C4] hover:bg-[#F7F9F5]"
            }`}
          >
            <History className="w-4 h-4" aria-hidden="true" />
            <span>Riwayat ({allLogs.length})</span>
          </button>
        </div>
      </div>

      {toast ? (
        <div
          role="status"
          className={`rounded-2xl p-4 text-base font-bold ${
            toast.type === "err" ? "agri-guardrail-red" : "agri-guardrail-green"
          }`}
        >
          {toast.text}
        </div>
      ) : null}

      {tab === "profile" ? (
        <form onSubmit={handleSaveProfile} className="agri-card p-5 sm:p-6 space-y-5">
          <div className="rounded-xl bg-[#F7F9F5] border border-[#D8E0D4] px-4 py-3 text-sm text-[#334738]">
            Catatan alamat dan jam terima tersimpan di perangkat ini untuk mempermudah pengisian formulir Anda.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="profile-name"
                className="block text-base font-bold text-[#112416]"
              >
                {user?.role === "FARMER" ? "Nama Petani / Kelompok Tani" : "Nama Usaha / Restoran"}
              </label>
              <input
                id="profile-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="agri-control w-full border-2 border-[#C9D4C4] bg-white px-4 font-semibold text-[#112416]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="profile-phone"
                className="block text-base font-bold text-[#112416]"
              >
                Nomor WhatsApp Aktif
              </label>
              <input
                id="profile-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="agri-control w-full border-2 border-[#C9D4C4] bg-white px-4 font-mono-code font-semibold text-[#112416]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-area"
              className="flex items-center gap-2 text-base font-bold text-[#112416]"
            >
              <MapPin className="w-5 h-5 text-[#164E1C]" aria-hidden="true" />
              <span>Wilayah Jawa Barat</span>
            </label>
            <select
              id="profile-area"
              value={`${district}|${regency}`}
              onChange={(e) => {
                const [d, r] = e.target.value.split("|");
                setDistrict(d);
                setRegency(r);
              }}
              className="agri-control w-full border-2 border-[#C9D4C4] bg-white px-4 font-bold text-[#112416]"
            >
              {JABAR_AREAS.map((a) => (
                <option key={`${a.district}|${a.regency}`} value={`${a.district}|${a.regency}`}>
                  Kec. {a.district}, {a.regency}
                </option>
              ))}
            </select>
          </div>

          {user?.role === "BUYER" ? (
            <div className="space-y-2">
              <span className="block text-base font-bold text-[#112416]">
                Jadwal Penerimaan Barang Utama
              </span>
              <div className="flex flex-wrap gap-2.5">
                {RECEIVING_WINDOWS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    aria-pressed={receivingWindow === slot}
                    onClick={() => setReceivingWindow(slot)}
                    className={`min-h-12 px-4 rounded-xl text-base font-bold cursor-pointer border-2 transition ${
                      receivingWindow === slot
                        ? "bg-[#0D2914] text-white border-[#0D2914]"
                        : "bg-white text-[#112416] border-[#C9D4C4] hover:bg-[#EDF6E8]"
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label
              htmlFor="profile-address"
              className="block text-base font-bold text-[#112416]"
            >
              Patokan Alamat {user?.role === "FARMER" ? "Kebun" : "Dapur Pengiriman"}
            </label>
            <textarea
              id="profile-address"
              rows={2}
              value={addressNote}
              onChange={(e) => setAddressNote(e.target.value)}
              placeholder="Contoh: Dekat pasar induk, gerbang warna hijau"
              className="w-full rounded-xl border-2 border-[#C9D4C4] bg-white p-4 text-base text-[#112416]"
            />
          </div>

          <button
            type="submit"
            className="agri-control px-6 bg-[#0D2914] hover:bg-[#13351A] text-white text-base font-extrabold inline-flex items-center gap-2 transition cursor-pointer"
          >
            <Check className="w-5 h-5 text-[#86E076]" aria-hidden="true" />
            <span>Simpan Perubahan Profil</span>
          </button>
        </form>
      ) : null}

      {tab === "security" ? (
        <div className="agri-card p-6 space-y-4 max-w-xl">
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#EDF6E8] text-[#164E1C] flex items-center justify-center shrink-0">
              <Lock className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-[#112416]">
                Ganti Kata Sandi Akun
              </h2>
              <p className="text-base text-[#334738] mt-1 leading-relaxed">
                Demi keamanan transaksi, penggantian kata sandi diverifikasi langsung oleh Admin AgriLink Jabar melalui WhatsApp resmi.
              </p>
            </div>
          </div>

          <a
            href={waPasswordHelpUrl}
            target="_blank"
            rel="noreferrer"
            className="agri-control px-5 bg-[#0D2914] hover:bg-[#13351A] text-white text-base font-extrabold inline-flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-5 h-5 text-[#86E076]" aria-hidden="true" />
            <span>Hubungi WhatsApp Admin</span>
          </a>
        </div>
      ) : null}

      {tab === "logs" ? (
        <div className="agri-card p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-extrabold text-[#112416]">
                Riwayat Aktivitas Akun
              </h2>
              <p className="text-sm text-[#4F6153]">
                Seluruh pencatatan stok, pesanan, dan perubahan profil Anda.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportLogsCSV}
              className="min-h-12 px-4 rounded-xl border-2 border-[#C9D4C4] bg-white hover:bg-[#EDF6E8] text-base font-bold text-[#112416] inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-5 h-5 text-[#164E1C]" aria-hidden="true" />
              <span>Unduh CSV</span>
            </button>
          </div>

          {allLogs.length === 0 ? (
            <div className="text-base text-[#4F6153] py-8 text-center">
              Belum ada catatan aktivitas.
            </div>
          ) : (
            <div className="space-y-3">
              {allLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-2xl border border-[#D8E0D4] bg-white p-4 flex flex-wrap items-start justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                          log.category === "PROFIL"
                            ? "agri-guardrail-green"
                            : log.category === "KEAMANAN"
                            ? "agri-guardrail-yellow"
                            : "bg-[#F7F9F5] border border-[#D8E0D4] text-[#112416]"
                        }`}
                      >
                        {log.category}
                      </span>
                      <span className="text-base font-extrabold text-[#112416]">
                        {log.title}
                      </span>
                    </div>
                    <p className="text-sm text-[#334738]">{log.detail}</p>
                  </div>
                  <span className="text-sm text-[#4F6153] font-semibold inline-flex items-center gap-1.5 shrink-0">
                    <Clock className="w-4 h-4" aria-hidden="true" />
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
