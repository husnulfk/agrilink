"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  CheckCheck,
  FileText,
  Home,
  LogOut,
  MessageCircle,
  Package,
  PlusCircle,
  ShoppingBag,
  ShoppingCart,
  Store,
  Tractor,
  User as UserIcon,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { activityApi, buildAdminWhatsAppUrl } from "@/lib/api";
import { getProfileOverride } from "@/lib/activity";
import { BrandLogo } from "@/components/BrandLogo";
import { formatDateIndo } from "@/components/StatusBadges";
import type { NotificationItem, UserRole } from "@/types/api";

interface AppShellProps {
  requiredRole: UserRole | "ANY";
  badgeCount?: number;
  rightPanel?: React.ReactNode;
  children: React.ReactNode;
}

function resolveNotifHref(n: NotificationItem, role: UserRole): string {
  if (role === "FARMER") {
    if (n.entity_type === "FARMER_STOCK") return "/farmer/stocks";
    return "/farmer/allocations";
  }
  if (n.entity_type === "ORDER" && n.entity_id) {
    return `/buyer/orders/${n.entity_id}`;
  }
  return "/buyer/orders";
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
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);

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

  useEffect(() => {
    if (!user) return;
    let active = true;
    activityApi
      .listNotifications(1, 20)
      .then((res) => {
        if (!active) return;
        setNotifs(res.data?.items || []);
        setUnreadCount(res.data?.unread_count || 0);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user, pathname]);

  useEffect(() => {
    if (!notifOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNotifOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [notifOpen]);

  if (
    loading ||
    !user ||
    (requiredRole !== "ANY" && user.role !== requiredRole)
  ) {
    return (
      <div className="min-h-screen bg-[#F3F5F1] flex items-center justify-center p-6">
        <div
          role="status"
          aria-busy="true"
          className="agri-card px-8 py-6 flex items-center gap-3 text-base font-bold text-[#112416]"
        >
          <span className="w-3.5 h-3.5 rounded-full bg-[#164E1C] animate-pulse" />
          Memuat ruang kerja AgriLink Jabar...
        </div>
      </div>
    );
  }

  const effectiveRole = user.role;
  const isHulu = effectiveRole === "FARMER";
  const modeClass = isHulu ? "mode-hulu" : "mode-hilir";

  const markAllRead = () => {
    setNotifs((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
    activityApi.markAllNotificationsRead().catch(() => {});
  };

  const handleClickNotif = (n: NotificationItem) => {
    setNotifOpen(false);
    if (!n.is_read) {
      setNotifs((prev) =>
        prev.map((item) =>
          item.notification_id === n.notification_id
            ? { ...item, is_read: true }
            : item
        )
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      activityApi.markNotificationRead(n.notification_id).catch(() => {});
    }
  };

  const desktopNavItems = isHulu
    ? [
        { href: "/farmer", label: "Beranda", icon: Home, exact: true },
        { href: "/farmer/stocks", label: "Stok Barang", icon: Package, exact: true },
        { href: "/farmer/stocks/new", label: "Jual Panen", icon: PlusCircle },
        {
          href: "/farmer/allocations",
          label: "Pesanan & Dana",
          icon: ShoppingBag,
          badge: badgeCount,
        },
      ]
    : [
        { href: "/buyer", label: "Belanja", icon: ShoppingCart, exact: true },
        {
          href: "/buyer/orders",
          label: "Pesanan & Nota",
          icon: ShoppingBag,
          badge: badgeCount,
        },
        {
          href: "/market-prices",
          label: "Harga Pasar",
          icon: BarChart3,
          exact: true,
        },
      ];

  const bottomNavItems = isHulu
    ? [
        { href: "/farmer", label: "Beranda", icon: Home, exact: true },
        { href: "/farmer/stocks", label: "Stok", icon: Package, exact: true },
        { href: "/farmer/stocks/new", label: "Jual Panen", icon: PlusCircle },
        {
          href: "/farmer/allocations",
          label: "Pesanan",
          icon: ShoppingBag,
          badge: badgeCount,
        },
        { href: "/profile", label: "Profil", icon: UserIcon, exact: true },
      ]
    : [
        { href: "/buyer", label: "Belanja", icon: ShoppingCart, exact: true },
        {
          href: "/buyer/orders",
          label: "Pesanan",
          icon: ShoppingBag,
          badge: badgeCount,
        },
        {
          href: "/market-prices",
          label: "Harga Pasar",
          icon: BarChart3,
          exact: true,
        },
        { href: "/profile", label: "Profil", icon: UserIcon, exact: true },
      ];

  const isActive = (href: string, exact?: boolean) => {
    if (href.includes("#")) return false;
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const waSupportUrl = buildAdminWhatsAppUrl(
    `Halo Admin AgriLink Jabar, saya ${displayName || user.name} (${isHulu ? "Petani" : "Buyer Bisnis"} - ${displayArea}) butuh bantuan.`
  );

  return (
    <div className={`min-h-screen bg-[#F3F5F1] text-[#112416] pb-28 lg:pb-10 ${modeClass}`}>
      <header className="sticky top-0 z-40 border-b border-[#D8E0D4] bg-white">
        <div className="mx-auto max-w-[1120px] px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3 lg:py-2.5">
            <Link
              href={isHulu ? "/farmer" : "/buyer"}
              className="flex items-center gap-3 hover:opacity-90 transition min-h-12 lg:min-h-10"
            >
              <BrandLogo variant="mark" sizeClass="h-10 w-10 lg:h-9 lg:w-9 shrink-0" />
              <div>
                <span className="text-lg lg:text-base font-extrabold tracking-tight text-[#112416] leading-tight block">
                  AgriLink Jabar
                </span>
                <p className="text-sm lg:text-xs text-[#4F6153] leading-tight hidden sm:block">
                  {displayName || user.name} • {displayArea}
                </p>
              </div>
            </Link>

            <div className="flex items-center gap-2 relative">
              <span className="hidden lg:inline-flex items-center gap-1.5 rounded-full bg-[#EDF6E8] border border-[#A8D69E] px-3 py-1.5 text-xs font-bold text-[#164E1C]">
                {isHulu ? (
                  <>
                    <Tractor className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Petani</span>
                  </>
                ) : (
                  <>
                    <Store className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Buyer Bisnis</span>
                  </>
                )}
              </span>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Buka notifikasi"
                  aria-expanded={notifOpen}
                  className="relative min-h-12 lg:min-h-10 px-3.5 lg:px-3 rounded-xl bg-[#F7F9F5] border border-[#C9D4C4] flex items-center gap-2 text-sm font-bold text-[#112416] hover:bg-[#EDF6E8] transition cursor-pointer"
                >
                  <Bell className="w-5 h-5 lg:w-4 lg:h-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Notifikasi</span>
                  {unreadCount > 0 ? (
                    <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#8F1717] text-white font-mono-code text-xs font-bold flex items-center justify-center">
                      {unreadCount}
                    </span>
                  ) : null}
                </button>

                {notifOpen ? (
                  <div
                    role="dialog"
                    aria-label="Notifikasi terbaru"
                    className="absolute right-0 mt-2 w-[calc(100vw-2rem)] max-w-md rounded-2xl bg-white border-2 border-[#C9D4C4] shadow-2xl p-4 z-50 space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-[#E6ECE3] pb-3 gap-2">
                      <div>
                        <div className="text-base font-extrabold text-[#112416]">
                          Notifikasi Terbaru
                        </div>
                        <div className="text-sm text-[#4F6153]">
                          {unreadCount > 0
                            ? `${unreadCount} belum dibaca`
                            : "Semua sudah dibaca"}
                        </div>
                      </div>
                      {unreadCount > 0 ? (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="min-h-12 px-3 rounded-xl text-sm font-bold text-[#164E1C] hover:bg-[#EDF6E8] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <CheckCheck className="w-4 h-4" aria-hidden="true" />
                          <span>Tandai dibaca</span>
                        </button>
                      ) : null}
                    </div>

                    <div className="max-h-72 overflow-y-auto space-y-2.5">
                      {notifs.length === 0 ? (
                        <div className="text-base text-[#4F6153] py-6 text-center">
                          Belum ada notifikasi baru.
                        </div>
                      ) : (
                        notifs.map((n) => (
                          <Link
                            key={n.notification_id}
                            href={resolveNotifHref(n, effectiveRole)}
                            onClick={() => handleClickNotif(n)}
                            className={`block rounded-xl border p-3.5 transition ${
                              !n.is_read
                                ? "bg-[#EDF6E8] border-[#A8D69E] hover:bg-[#E4F6E0]"
                                : "bg-white border-[#D8E0D4] hover:bg-[#F7F9F5]"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-sm font-extrabold text-[#112416]">
                                {n.title}
                              </div>
                              {!n.is_read ? (
                                <span
                                  className="w-2.5 h-2.5 rounded-full bg-[#164E1C] mt-1.5 shrink-0"
                                  aria-label="Belum dibaca"
                                />
                              ) : null}
                            </div>
                            <div className="text-sm text-[#334738] mt-1 leading-relaxed">
                              {n.message}
                            </div>
                            <div className="font-mono-code text-xs text-[#4F6153] mt-1.5 font-semibold">
                              {formatDateIndo(n.created_at)}
                            </div>
                          </Link>
                        ))
                      )}
                    </div>

                    <div className="pt-2 border-t border-[#E6ECE3] flex justify-between items-center gap-2">
                      <Link
                        href="/profile"
                        onClick={() => setNotifOpen(false)}
                        className="min-h-12 px-3 inline-flex items-center text-sm font-bold text-[#164E1C] hover:underline"
                      >
                        Lihat Profil &amp; Riwayat
                      </Link>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="min-h-12 px-4 rounded-xl border border-[#C9D4C4] text-sm font-bold text-[#112416] hover:bg-[#F7F9F5] cursor-pointer"
                      >
                        Tutup
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>

              <a
                href={waSupportUrl}
                target="_blank"
                rel="noreferrer"
                className="min-h-12 lg:min-h-10 inline-flex items-center gap-1.5 rounded-xl bg-[#EDF6E8] border border-[#A8D69E] px-3.5 lg:px-3 text-sm font-bold text-[#164E1C] hover:bg-[#E4F6E0] transition"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden md:inline">WA Admin</span>
              </a>

              <Link
                href="/profile"
                className={`hidden lg:inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-sm font-bold transition ${
                  pathname === "/profile"
                    ? "bg-[#0D2914] text-white border-[#0D2914]"
                    : "bg-white text-[#112416] border-[#C9D4C4] hover:bg-[#F7F9F5]"
                }`}
              >
                <UserIcon className="w-4 h-4" aria-hidden="true" />
                <span>Profil</span>
              </Link>

              <button
                type="button"
                onClick={logout}
                className="min-h-12 lg:min-h-10 rounded-xl bg-[#0D2914] px-4 lg:px-3.5 text-sm font-bold text-white hover:bg-[#13351A] transition inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-[#86E076]" aria-hidden="true" />
                <span>Keluar</span>
              </button>
            </div>
          </div>

          <nav
            aria-label="Navigasi utama"
            className="hidden lg:flex items-center gap-1.5 pb-2.5"
          >
            {desktopNavItems.map((item) => {
              const active = isActive(item.href, item.exact);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`min-h-10 inline-flex items-center gap-1.5 rounded-xl px-3.5 text-sm font-bold transition ${
                    active
                      ? "bg-[#0D2914] text-white shadow-sm"
                      : "text-[#334738] hover:bg-[#F7F9F5] hover:text-[#112416]"
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 ${active ? "text-[#86E076]" : ""}`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span
                      className={`font-mono-code rounded-full px-2 py-0.5 text-xs font-extrabold ${
                        active
                          ? "bg-[#86E076] text-[#0D2914]"
                          : "bg-[#FFF3C4] text-[#6E4B00]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
            {!isHulu && pathname.startsWith("/buyer/orders/") ? (
              <span className="min-h-10 inline-flex items-center gap-1.5 rounded-xl px-3.5 text-sm font-bold bg-[#EDF6E8] text-[#164E1C] border border-[#A8D69E]">
                <FileText className="w-4 h-4" aria-hidden="true" />
                Detail Nota &amp; Timbangan
              </span>
            ) : null}
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-[1120px] px-3 sm:px-6 pt-4 lg:pt-5">
        <div className="agri-shell overflow-hidden">
          <div
            className={`grid ${
              rightPanel ? "grid-cols-1 lg:grid-cols-[1fr_320px]" : "grid-cols-1"
            } min-h-[580px]`}
          >
            <main
              id="main-content"
              className="p-4 sm:p-5 lg:p-6 space-y-6 lg:space-y-5 bg-white min-w-0"
            >
              {children}
            </main>

            {rightPanel ? (
              <aside className="border-t lg:border-t-0 lg:border-l border-[#D8E0D4] bg-[#F7F9F5] p-4 sm:p-5 flex flex-col justify-between gap-4">
                {rightPanel}
              </aside>
            ) : null}
          </div>
        </div>
      </div>

      <nav
        aria-label="Navigasi bawah ponsel"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t-2 border-[#C9D4C4] shadow-[0_-4px_20px_rgba(13,41,20,0.08)]"
      >
        <div
          className={`grid ${
            bottomNavItems.length === 5 ? "grid-cols-5" : "grid-cols-4"
          } mx-auto max-w-lg`}
        >
          {bottomNavItems.map((item) => {
            const active = isActive(item.href, item.exact);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 min-h-16 px-1 py-2 text-center transition ${
                  active
                    ? "bg-[#EDF6E8] text-[#0D2914] font-extrabold border-t-4 border-[#0D2914]"
                    : "text-[#334738] font-semibold hover:bg-[#F7F9F5] border-t-4 border-transparent"
                }`}
              >
                <div className="relative">
                  <Icon className="w-6 h-6" aria-hidden="true" />
                  {item.badge && item.badge > 0 ? (
                    <span className="absolute -top-2 -right-3 min-w-5 h-5 px-1 rounded-full bg-[#8F1717] text-white font-mono-code text-xs font-extrabold flex items-center justify-center">
                      {item.badge}
                    </span>
                  ) : null}
                </div>
                <span className="text-xs leading-tight">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
