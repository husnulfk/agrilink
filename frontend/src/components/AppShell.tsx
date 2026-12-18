"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  FileText,
  Home,
  LogOut,
  Package,
  PlusCircle,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Users,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { BrandLogo } from "@/components/BrandLogo";
import { buyerApi, farmerApi, formatRupiah } from "@/lib/api";
import { getProfileOverride } from "@/lib/activity";
import type { UserRole } from "@/types/api";

interface NotifItem {
  id: string;
  title: string;
  desc: string;
  href: string;
  urgent?: boolean;
}

interface AppShellProps {
  requiredRole: UserRole | "ANY";
  badgeCount?: number;
  rightPanel?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({
  requiredRole,
  badgeCount = 0,
  rightPanel,
  children,
}: AppShellProps) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const [displayName, setDisplayName] = useState("");
  const [displayArea, setDisplayArea] = useState("");
  const [notifs, setNotifs] = useState<NotifItem[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [readIds, setReadIds] = useState<string[]>([]);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (requiredRole !== "ANY" && user.role !== requiredRole) {
      router.replace(user.role === "FARMER" ? "/farmer" : "/buyer");
    }
  }, [user, loading, requiredRole, router]);

  // Sinkronkan nama & lokasi dari override profil lokal
  useEffect(() => {
    if (!user) return;
    const syncProfile = () => {
      const ov = getProfileOverride(user.user_id);
      setDisplayName(ov?.name || user.name);
      setDisplayArea(
        ov?.district ||
          ov?.regency ||
          user.district ||
          user.regency ||
          (user.role === "FARMER" ? "Jawa Barat" : "Bandung")
      );
    };
    syncProfile();
    window.addEventListener("agrilink-profile-updated", syncProfile);
    return () => window.removeEventListener("agrilink-profile-updated", syncProfile);
  }, [user]);

  // Muat notifikasi LIVE dari Backend Go sesuai role user
  useEffect(() => {
    if (!user) return;
    const savedRead = localStorage.getItem(`agrilink_notif_read_${user.user_id}`);
    if (savedRead) {
      try {
        setReadIds(JSON.parse(savedRead) as string[]);
      } catch {}
    }

    if (user.role === "FARMER") {
      farmerApi
        .listAllocations(1, 10)
        .then((res) => {
          const items: NotifItem[] = (res.data || []).map((a) => ({
            id: `alloc_${a.allocation_id}_${a.allocation_status}`,
            title:
              a.allocation_status === "WAITING_CONFIRMATION"
                ? `Tawaran Masuk: ${a.my_quota_kg} kg ${a.commodity}`
                : `Status Tawaran: ${a.commodity}`,
            desc:
              a.allocation_status === "WAITING_CONFIRMATION"
                ? `${a.buyer_area} • Est. ${formatRupiah(a.estimated_gross_revenue)} — segera konfirmasi!`
                : `Kuota ${a.my_quota_kg} kg (${a.allocation_status.replaceAll("_", " ")})`,
            href: "/farmer/allocations",
            urgent: a.allocation_status === "WAITING_CONFIRMATION",
          }));
          setNotifs(items);
        })
        .catch(() => {});
    } else {
      buyerApi
        .listOrders(1, 10)
        .then((res) => {
          const items: NotifItem[] = (res.data || []).map((o) => ({
            id: `ord_${o.order_id}_${o.order_status}`,
            title:
              o.order_status === "CONFIRMED_FOR_HARVEST"
                ? `Siap Terima & Timbang: ${o.commodity}`
                : o.order_status === "COMPLETED"
                ? `Selesai & Bagi Hasil: ${o.commodity}`
                : o.order_status === "REPOOLING_FAILED"
                ? `Perlu Pesan Ulang: ${o.commodity}`
                : `Menunggu Petani: ${o.commodity}`,
            desc: `${o.invoice_number} • ${o.total_volume_kg} kg (${formatRupiah(o.total_amount)})`,
            href: `/buyer/orders/${o.order_id}`,
            urgent:
              o.order_status === "CONFIRMED_FOR_HARVEST" ||
              o.order_status === "REPOOLING_FAILED",
          }));
          setNotifs(items);
        })
        .catch(() => {});
    }
  }, [user, pathname]);

  if (
    loading ||
    !user ||
    (requiredRole !== "ANY" && user.role !== requiredRole)
  ) {
    return (
      <div className="min-h-screen bg-[#F2F4EF] flex items-center justify-center p-6">
        <div className="rounded-3xl bg-white border border-[#E5EAE1] px-8 py-6 botanical-shadow flex items-center gap-3 text-sm font-medium text-[#192E22]">
          <span className="w-3 h-3 rounded-full bg-[#62A441] animate-pulse" />
          Memuat ruang kerja AgriLink Jabar...
        </div>
      </div>
    );
  }

  const effectiveRole = user.role;
  const unreadCount = notifs.filter((n) => !readIds.includes(n.id)).length;

  const markAllRead = () => {
    const allIds = notifs.map((n) => n.id);
    setReadIds(allIds);
    localStorage.setItem(
      `agrilink_notif_read_${user.user_id}`,
      JSON.stringify(allIds)
    );
  };

  const navItems =
    effectiveRole === "FARMER"
      ? [
          { href: "/farmer", label: "Ringkasan", icon: Home, exact: true },
          { href: "/farmer/stocks", label: "Stok Saya", icon: Package, exact: true },
          { href: "/farmer/stocks/new", label: "Catat Panen", icon: PlusCircle },
          {
            href: "/farmer/allocations",
            label: "Tawaran",
            icon: Users,
            badge: badgeCount,
          },
        ]
      : [
          { href: "/buyer", label: "Buat Pesanan", icon: ShoppingCart, exact: true },
          {
            href: "/buyer/orders",
            label: "Riwayat Pesanan",
            icon: ShoppingBag,
            badge: badgeCount,
          },
        ];

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <div className="min-h-screen bg-[#F2F4EF] text-[#192E22] pb-24 lg:pb-8">
      <div className="mx-auto max-w-[1380px] px-3 sm:px-5 pt-4 space-y-4">
        {/* FLOATING WHITE PILL TOP NAVBAR */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="rounded-full bg-white/95 border border-[#E5EAE1] px-3.5 py-2 botanical-shadow hover:bg-white transition"
            >
              <BrandLogo variant="full" sizeClass="h-7" />
            </Link>

            {/* Pill Profil (Klik menuju /profile untuk Pengaturan & Log Aktivitas) */}
            <Link
              href="/profile"
              title="Buka Profil, Pengaturan & Log Aktivitas"
              className={`hidden sm:inline-flex rounded-full px-4 py-2 text-xs font-medium items-center gap-2 shadow-sm transition ${
                pathname === "/profile"
                  ? "bg-[#62A441] text-white"
                  : "bg-[#122B1D] text-[#E8F2EA] hover:bg-[#1A3B28]"
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-[#7EC95B]" />
              <span>
                {displayName || user.name} • {displayArea}
              </span>
              <Settings className="w-3.5 h-3.5 opacity-80" />
            </Link>
          </div>

          {/* Center Navigation Pill */}
          <nav className="hidden lg:flex items-center gap-1 rounded-full bg-white/95 border border-[#E5EAE1] p-1.5 botanical-shadow">
            {navItems.map((item) => {
              const active = isActive(item.href, item.exact);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`min-h-10 rounded-full px-4 text-sm flex items-center gap-2 transition ${
                    active
                      ? "bg-[#62A441] text-white font-semibold shadow-sm"
                      : "text-[#4D6055] font-medium hover:bg-[#F3F6F0] hover:text-[#192E22]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                        active
                          ? "bg-white/20 text-white"
                          : "bg-[#FEF6E6] text-[#8F5A12]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
            {effectiveRole === "BUYER" && pathname.startsWith("/buyer/orders/") ? (
              <span className="min-h-10 rounded-full px-4 text-sm flex items-center gap-2 bg-[#EDF5E8] text-[#225C30] font-semibold">
                <FileText className="w-4 h-4" />
                Detail Invoice
              </span>
            ) : null}
          </nav>

          {/* Right Action Pills: Notifikasi + Profil (mobile) + WA + Keluar */}
          <div className="flex items-center gap-2 relative">
            {/* Lonceng Notifikasi Live */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifikasi"
                className="relative w-10 h-10 rounded-full bg-white/95 border border-[#E5EAE1] botanical-shadow flex items-center justify-center text-[#192E22] hover:bg-[#EDF5E8] transition cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 ? (
                  <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-[#C62828] text-white text-[10px] font-bold flex items-center justify-center border-2 border-[#F2F4EF]">
                    {unreadCount}
                  </span>
                ) : null}
              </button>

              {notifOpen ? (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-[24px] bg-white border border-[#E5EAE1] shadow-2xl p-4 z-50 space-y-3">
                  <div className="flex items-center justify-between border-b border-[#EDF0EA] pb-2.5">
                    <div>
                      <div className="text-sm font-bold text-[#14281D]">
                        Notifikasi Terbaru
                      </div>
                      <div className="text-[11px] text-[#637469]">
                        {unreadCount > 0
                          ? `${unreadCount} belum dibaca`
                          : "Semua sudah dibaca"}
                      </div>
                    </div>
                    {unreadCount > 0 ? (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-[11px] font-semibold text-[#225C30] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Tandai dibaca
                      </button>
                    ) : null}
                  </div>

                  <div className="max-h-72 overflow-y-auto space-y-2">
                    {notifs.length === 0 ? (
                      <div className="text-xs text-[#637469] py-6 text-center">
                        Belum ada notifikasi baru saat ini.
                      </div>
                    ) : (
                      notifs.map((n) => {
                        const isUnread = !readIds.includes(n.id);
                        return (
                          <Link
                            key={n.id}
                            href={n.href}
                            onClick={() => setNotifOpen(false)}
                            className={`block rounded-2xl border p-3 transition ${
                              isUnread
                                ? "bg-[#F6FAF3] border-[#CDE6C2] hover:bg-[#EAF5E4]"
                                : "bg-white border-[#EDF0EA] hover:bg-[#F8FAF6]"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-xs font-bold text-[#14281D]">
                                {n.title}
                              </div>
                              {isUnread ? (
                                <span className="w-2 h-2 rounded-full bg-[#62A441] mt-1 shrink-0" />
                              ) : null}
                            </div>
                            <div className="text-[11px] text-[#5C6E63] mt-0.5 leading-relaxed">
                              {n.desc}
                            </div>
                          </Link>
                        );
                      })
                    )}
                  </div>

                  <div className="pt-2 border-t border-[#EDF0EA] flex justify-between items-center text-xs">
                    <Link
                      href="/profile"
                      onClick={() => setNotifOpen(false)}
                      className="font-semibold text-[#225C30] hover:underline"
                    >
                      Lihat Log Aktivitas &amp; Profil →
                    </Link>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[#637469] hover:text-[#14281D] cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            <Link
              href="/profile"
              className={`min-h-10 inline-flex items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold botanical-shadow transition ${
                pathname === "/profile"
                  ? "bg-[#62A441] text-white border-[#62A441]"
                  : "bg-white/95 text-[#192E22] border-[#E5EAE1] hover:bg-[#EDF5E8]"
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Profil</span>
            </Link>

            <a
              href="https://wa.me/6281200000000?text=Halo%20Admin%20AgriLink%20Jabar"
              target="_blank"
              rel="noreferrer"
              className="hidden xl:inline-flex min-h-10 items-center rounded-full bg-white/95 border border-[#E5EAE1] px-4 text-xs font-medium text-[#275B2E] hover:bg-[#EDF5E8] botanical-shadow transition"
            >
              WA Admin
            </a>

            <button
              onClick={logout}
              className="min-h-10 rounded-full bg-[#122B1D] px-4 text-xs font-medium text-white hover:bg-[#193B28] shadow-sm transition inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </header>

        {/* MAIN WORKSPACE CARD */}
        <div className="bg-white rounded-[28px] border border-[#E5EAE1] shell-shadow overflow-hidden">
          <div
            className={`grid ${
              rightPanel ? "grid-cols-1 lg:grid-cols-[1fr_360px]" : "grid-cols-1"
            } min-h-[720px]`}
          >
            <main className="p-4 sm:p-6 space-y-5 bg-white min-w-0">
              {children}
            </main>

            {rightPanel ? (
              <aside className="ai-panel m-3 rounded-[22px] p-5 flex flex-col justify-between gap-4">
                {rightPanel}
              </aside>
            ) : null}
          </div>
        </div>
      </div>

      {/* MOBILE FLOATING BOTTOM NAV */}
      <div className="lg:hidden fixed bottom-3 inset-x-0 z-40 px-4 pointer-events-none">
        <div className="mx-auto max-w-[380px] rounded-full bg-[#122B1D] p-1.5 shadow-2xl border border-white/15 flex items-center justify-around pointer-events-auto">
          {navItems.slice(0, 3).map((item) => {
            const active = isActive(item.href, item.exact);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative flex items-center gap-1.5 min-h-11 px-3 rounded-full transition ${
                  active
                    ? "bg-[#62A441] text-white font-semibold shadow-sm"
                    : "text-white/75 font-medium hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-xs">{item.label.split(" ")[0]}</span>
                {item.badge && item.badge > 0 && !active ? (
                  <span className="w-4 h-4 rounded-full bg-[#F5CC59] text-[#192E22] text-[10px] font-bold flex items-center justify-center">
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
          <Link
            href="/profile"
            className={`flex items-center gap-1 min-h-11 px-3 rounded-full transition ${
              pathname === "/profile"
                ? "bg-[#62A441] text-white font-semibold"
                : "text-white/75 font-medium"
            }`}
          >
            <Settings className="w-4 h-4" />
            <span className="text-xs">Profil</span>
          </Link>
        </div>
      </div>
    </div>
  );
}