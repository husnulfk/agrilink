"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  Home,
  MessageSquare,
  Moon,
  Plus,
  PlusCircle,
  ReceiptText,
  Search,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Store,
  Sun,
  User as UserIcon,
  WifiOff,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { activityApi } from "@/lib/api";
import { BrandLogo } from "@/components/BrandLogo";
import { formatDateIndo } from "@/components/StatusBadges";
import { useDialogFocusTrap } from "@/lib/useDialogFocusTrap";
import type { NotificationItem, UserRole } from "@/types/api";

export type ShellAccessMode =
  | UserRole
  | "ANY"
  | "BUYER_OR_PUBLIC"
  | "PUBLIC";

interface AppShellProps {
  requiredRole: ShellAccessMode;
  badgeCount?: number;
  showTopBar?: boolean;
  rightPanel?: React.ReactNode;
  mobileFab?: { label: string; href: string } | null;
  mobileBottomBar?: React.ReactNode;
  children: React.ReactNode;
}

function resolveNotifHref(n: NotificationItem, role: UserRole): string {
  if (role === "FARMER") {
    if (n.entity_type === "FARMER_STOCK") return "/farmer/stocks";
    if (n.type?.toUpperCase().includes("PAYOUT")) return "/farmer/payouts";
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
  showTopBar = true,
  rightPanel,
  mobileFab = null,
  mobileBottomBar,
  children,
}: AppShellProps) {
  const { user, loading, login } = useAuth();
  const { dark, toggleDark, showSnack } = useTheme();
  const { cart, searchQuery, setSearchQuery } = useMarketplace();
  const pathname = usePathname();
  const router = useRouter();

  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [switchingRole, setSwitchingRole] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);

  useEffect(() => {
    const syncOnline = () => setIsOffline(!navigator.onLine);
    Promise.resolve().then(syncOnline);
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
    };
  }, []);

  useEffect(() => {
    if (!user) {
      Promise.resolve().then(() => {
        setNotifs([]);
        setUnreadCount(0);
      });
      return;
    }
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

  const notifDlgRef = useDialogFocusTrap(notifOpen, () => setNotifOpen(false));

  const handleQuickDemoSwitch = async (targetRole: UserRole) => {
    setSwitchingRole(true);
    setSwitchError(null);
    try {
      const email =
        targetRole === "FARMER"
          ? "asep@petani.agrilink.id"
          : "sundarasa@buyer.agrilink.id";
      await login(email, "password123", null);
      showSnack(
        targetRole === "FARMER"
          ? "Berhasil masuk sebagai Petani (Kang Asep)"
          : "Berhasil masuk sebagai Pembeli (Katering Sunda Rasa)"
      );
    } catch (err) {
      setSwitchError(
        err instanceof Error
          ? err.message
          : "Gagal beralih akun. Pastikan server backend aktif."
      );
    } finally {
      setSwitchingRole(false);
    }
  };

  // Strict route-scoped shell mode: Buyer routes ALWAYS show Buyer nav;
  // Farmer routes ALWAYS show Farmer nav; shared routes (/profile, /chat) follow active role.
  const isFarmerShell = pathname.startsWith("/farmer")
    ? true
    : pathname === "/" || pathname.startsWith("/buyer")
    ? false
    : user?.role === "FARMER";

  const effectiveRole: UserRole = isFarmerShell ? "FARMER" : "BUYER";
  const homeHref = isFarmerShell ? "/farmer" : "/";
  const cartCount = cart.length;

  const isPublicMode =
    requiredRole === "PUBLIC" || requiredRole === "BUYER_OR_PUBLIC";
  const needsAuthGate =
    !isPublicMode &&
    !loading &&
    (!user || (requiredRole !== "ANY" && user.role !== requiredRole));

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

  const railTabs = isFarmerShell
    ? [
        {
          href: "/farmer",
          label: "Beranda",
          icon: Home,
          exact: true,
          badge: 0,
          badgeTone: "yellow" as const,
        },
        {
          href: "/farmer/stocks",
          label: "Stok",
          icon: Store,
          exact: true,
          badge: 0,
          badgeTone: "yellow" as const,
        },
        {
          href: "/farmer/stocks/new",
          label: "Jual Panen",
          icon: PlusCircle,
          exact: false,
          badge: 0,
          badgeTone: "yellow" as const,
        },
        {
          href: "/chat",
          label: "Chat",
          icon: MessageSquare,
          exact: false,
          badge: 0,
          badgeTone: "yellow" as const,
        },
        {
          href: "/farmer/allocations",
          label: "Pesanan",
          icon: ReceiptText,
          exact: false,
          badge: badgeCount,
          badgeTone: "yellow" as const,
        },
      ]
    : [
        {
          href: "/",
          label: "Beranda",
          icon: Home,
          exact: true,
          badge: 0,
          badgeTone: "primary" as const,
        },
        {
          href: "/buyer",
          label: "Belanja",
          icon: ShoppingBag,
          exact: true,
          badge: 0,
          badgeTone: "primary" as const,
        },
        {
          href: "/buyer/cart",
          label: "Keranjang",
          icon: ShoppingCart,
          exact: false,
          badge: cartCount,
          badgeTone: "primary" as const,
        },
        {
          href: "/chat",
          label: "Chat",
          icon: MessageSquare,
          exact: false,
          badge: 0,
          badgeTone: "primary" as const,
        },
        {
          href: "/buyer/orders",
          label: "Pesanan",
          icon: ReceiptText,
          exact: false,
          badge: badgeCount,
          badgeTone: "primary" as const,
        },
      ];

  const mobileTabs = isFarmerShell
    ? [
        {
          href: "/farmer",
          label: "Beranda",
          icon: Home,
          exact: true,
          badge: 0,
          badgeTone: "yellow" as const,
        },
        {
          href: "/farmer/stocks",
          label: "Stok",
          icon: Store,
          exact: true,
          badge: 0,
          badgeTone: "yellow" as const,
        },
        {
          href: "/chat",
          label: "Chat",
          icon: MessageSquare,
          exact: false,
          badge: 0,
          badgeTone: "yellow" as const,
        },
        {
          href: "/farmer/allocations",
          label: "Pesanan",
          icon: ReceiptText,
          exact: false,
          badge: badgeCount,
          badgeTone: "yellow" as const,
        },
        {
          href: "/profile",
          label: "Akun",
          icon: UserIcon,
          exact: false,
          badge: 0,
          badgeTone: "yellow" as const,
        },
      ]
    : [
        {
          href: "/",
          label: "Beranda",
          icon: Home,
          exact: true,
          badge: 0,
          badgeTone: "primary" as const,
        },
        {
          href: "/buyer",
          label: "Belanja",
          icon: ShoppingBag,
          exact: true,
          badge: 0,
          badgeTone: "primary" as const,
        },
        {
          href: "/chat",
          label: "Chat",
          icon: MessageSquare,
          exact: false,
          badge: 0,
          badgeTone: "primary" as const,
        },
        {
          href: "/buyer/orders",
          label: "Pesanan",
          icon: ReceiptText,
          exact: false,
          badge: badgeCount,
          badgeTone: "primary" as const,
        },
        {
          href: "/profile",
          label: "Akun",
          icon: UserIcon,
          exact: false,
          badge: 0,
          badgeTone: "primary" as const,
        },
      ];

  const isActive = (href: string, exact?: boolean) => {
    if (href === "/") return pathname === "/";
    if (href === "/farmer" && pathname === "/farmer/payouts") return true;
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && pathname !== "/buyer" && pathname !== "/") {
      router.push("/buyer");
    }
  };

  const showBuyerHeader = showTopBar && !isFarmerShell;

  // Render clean in-page Role Gate instead of silent redirect loop
  const renderRoleGate = () => {
    const targetIsFarmer = requiredRole === "FARMER";
    const targetIsBuyer = requiredRole === "BUYER";
    const title = targetIsFarmer
      ? "Halaman Khusus Akun Petani"
      : targetIsBuyer
      ? "Halaman Khusus Akun Pembeli (UMKM)"
      : "Masuk untuk Melanjutkan";

    const desc = user
      ? `Saat ini Anda sedang masuk sebagai ${
          user.role === "FARMER" ? "Petani" : "Pembeli"
        } (${user.name}). Untuk membuka halaman ini, silakan beralih ke akun ${
          targetIsFarmer ? "Petani" : "Pembeli"
        }.`
      : "Masuk dengan akun Anda atau gunakan akun demo di bawah ini untuk langsung mencoba halaman ini.";

    return (
      <section
        className="max-w-lg mx-auto my-8 p-6 sm:p-8 rounded-[28px] space-y-5"
        style={{
          backgroundColor: "var(--m3-surface)",
          boxShadow: "var(--m3-elev-1)",
        }}
      >
        <div className="space-y-1.5">
          <h1 className="text-2xl font-medium m-0">{title}</h1>
          <p className="text-base m-0" style={{ color: "var(--m3-ink-sub)" }}>
            {desc}
          </p>
        </div>

        {switchError ? (
          <div role="alert" className="p-3.5 rounded-2xl m3-guard-red text-sm font-medium">
            {switchError}
          </div>
        ) : null}

        <div className="space-y-2.5">
          {targetIsFarmer || requiredRole === "ANY" ? (
            <button
              type="button"
              disabled={switchingRole}
              onClick={() => handleQuickDemoSwitch("FARMER")}
              className="m3-btn m3-btn-filled w-full"
            >
              {switchingRole
                ? "Memproses..."
                : "Masuk Cepat Petani (Kang Asep)"}
            </button>
          ) : null}

          {targetIsBuyer || requiredRole === "ANY" ? (
            <button
              type="button"
              disabled={switchingRole}
              onClick={() => handleQuickDemoSwitch("BUYER")}
              className={`m3-btn ${
                targetIsBuyer ? "m3-btn-filled" : "m3-btn-primary-tonal"
              } w-full`}
            >
              {switchingRole
                ? "Memproses..."
                : "Masuk Cepat Pembeli (Sunda Rasa)"}
            </button>
          ) : null}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <Link href="/login" className="m3-btn m3-btn-outlined w-full">
              Halaman Masuk
            </Link>
            <Link
              href={user?.role === "FARMER" ? "/farmer" : "/"}
              className="m3-btn m3-btn-tonal w-full"
            >
              {user?.role === "FARMER" ? "Ke Kebun Saya" : "Ke Beranda"}
            </Link>
          </div>
        </div>
      </section>
    );
  };

  return (
    <div className="min-h-screen flex flex-col">
      <div className="w-full flex flex-1 min-h-screen">
        {/* DESKTOP ADAPTIVE M3 NAVIGATION DRAWER (Flush-left, horizontal icon + label) */}
        <aside
          className="hidden lg:flex w-[240px] shrink-0 py-4 px-3 flex-col items-stretch gap-1.5 sticky top-0 self-start h-screen overflow-y-auto no-scrollbar"
          style={{
            backgroundColor: "var(--m3-surface-low)",
            borderRight: "1px solid var(--m3-divider)",
          }}
        >
          <Link
            href={homeHref}
            className="px-3 py-2 rounded-2xl flex items-center shrink-0 no-underline"
            title="AgriLink Jabar"
          >
            <BrandLogo variant="full" sizeClass="w-8 h-8" />
          </Link>

          {isFarmerShell ? (
            <Link
              href="/farmer/stocks/new"
              className="w-full h-12 px-4 rounded-2xl flex items-center gap-3 text-[15px] font-medium shrink-0 no-underline"
              style={{
                backgroundColor: "var(--m3-primary-container)",
                color: "var(--m3-on-primary-container)",
                boxShadow: "var(--m3-elev-1)",
              }}
              title="Catat Panen"
              aria-label="Catat Panen"
            >
              <Plus className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Catat Panen</span>
            </Link>
          ) : null}

          <nav
            className="flex flex-col gap-1 w-full mt-2"
            aria-label="Navigasi Utama"
          >
            {railTabs.map((t) => {
              const active = isActive(t.href, t.exact);
              const Icon = t.icon;
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  className={`m3-drawer-btn ${active ? "active" : ""}`}
                >
                  <Icon
                    className="w-5 h-5 shrink-0"
                    strokeWidth={active ? 2.3 : 1.9}
                    aria-hidden="true"
                  />
                  <span className="truncate">{t.label}</span>
                  {t.badge > 0 ? (
                    <span
                      className="ml-auto min-w-[22px] h-[22px] px-1.5 rounded-full text-xs font-semibold num flex items-center justify-center"
                      style={
                        t.badgeTone === "yellow"
                          ? {
                              backgroundColor: "var(--m3-yellow-bg)",
                              color: "var(--m3-yellow-ink)",
                            }
                          : {
                              backgroundColor: "var(--m3-primary)",
                              color: "var(--m3-on-primary)",
                            }
                      }
                    >
                      {t.badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div
            className="mt-auto pt-3 flex flex-col gap-1 w-full shrink-0"
            style={{ borderTop: "1px solid var(--m3-divider)" }}
          >
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label={unreadCount > 0 ? `Notifikasi, ${unreadCount} belum dibaca` : "Notifikasi"}
              aria-expanded={notifOpen}
              className="m3-drawer-btn"
              title="Notifikasi"
            >
              <Bell className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span className="truncate">Notifikasi</span>
              {unreadCount > 0 ? (
                <span
                  className="ml-auto min-w-[22px] h-[22px] px-1.5 rounded-full text-xs font-semibold num flex items-center justify-center"
                  style={{
                    backgroundColor: "var(--m3-error-fill)",
                    color: "var(--m3-on-error-fill)",
                  }}
                >
                  {unreadCount}
                </span>
              ) : null}
            </button>

            <Link
              href="/profile"
              className={`m3-drawer-btn ${isActive("/profile") ? "active" : ""}`}
              title="Pengaturan Akun"
            >
              <Settings className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span className="truncate">Akun</span>
            </Link>

            <button
              type="button"
              onClick={toggleDark}
              className="m3-drawer-btn"
              title={dark ? "Mode Terang" : "Mode Gelap"}
              aria-label={dark ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
            >
              {dark ? (
                <Sun className="w-5 h-5 shrink-0" aria-hidden="true" />
              ) : (
                <Moon className="w-5 h-5 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">{dark ? "Mode Terang" : "Mode Gelap"}</span>
            </button>
          </div>
        </aside>

        {/* CONTENT COLUMN */}
        <div
          className={`flex-1 min-w-0 flex flex-col ${
            mobileBottomBar ? "pb-44 lg:pb-10" : "pb-28 lg:pb-10"
          }`}
        >
          {/* MOBILE TOP BAR */}
          <div
            className="lg:hidden sticky top-0 z-30 px-3.5 py-2"
            style={{ backgroundColor: "var(--m3-bg)" }}
          >
            {showBuyerHeader ? (
              <header className="flex items-center gap-1.5">
                <div
                  className="m3-search-bar flex-1 min-w-0"
                  style={{ height: 48, padding: "0 12px", gap: 10 }}
                >
                  <Link
                    href={homeHref}
                    className="flex items-center shrink-0"
                    aria-label="Beranda"
                  >
                    <BrandLogo variant="mark" sizeClass="w-7 h-7" />
                  </Link>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={handleSearchKeyDown}
                    placeholder="Cari cabai, tomat, bawang..."
                    aria-label="Cari komoditas panen"
                    className="bg-transparent border-none text-[15px] flex-1 min-w-0 rounded-lg focus-visible:outline-2"
                    style={{ color: "var(--m3-ink)" }}
                  />
                </div>
                <Link
                  href="/buyer/cart"
                  className="android-icon-btn"
                  aria-label={cartCount > 0 ? `Keranjang Belanja, ${cartCount} barang` : "Keranjang Belanja"}
                >
                  <ShoppingCart className="w-5 h-5" aria-hidden="true" />
                  {cartCount > 0 ? (
                    <span
                      className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full text-xs font-semibold num flex items-center justify-center"
                      style={{
                        backgroundColor: "var(--m3-primary)",
                        color: "var(--m3-on-primary)",
                      }}
                    >
                      {cartCount}
                    </span>
                  ) : null}
                </Link>
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label={unreadCount > 0 ? `Notifikasi, ${unreadCount} belum dibaca` : "Notifikasi"}
                  className="android-icon-btn"
                >
                  <Bell className="w-5 h-5" aria-hidden="true" />
                  {unreadCount > 0 ? (
                    <span
                      className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full text-xs font-semibold num flex items-center justify-center"
                      style={{
                        backgroundColor: "var(--m3-error-fill)",
                        color: "var(--m3-on-error-fill)",
                      }}
                    >
                      {unreadCount}
                    </span>
                  ) : null}
                </button>
              </header>
            ) : (
              <header
                className="flex items-center justify-between gap-2 pb-1.5"
                style={{ borderBottom: "1px solid var(--m3-divider)" }}
              >
                <Link href={homeHref} className="inline-flex items-center gap-2">
                  <BrandLogo variant="full" sizeClass="w-7 h-7" />
                </Link>
                <div className="flex items-center gap-0.5">
                  {!isFarmerShell && pathname !== "/buyer/cart" ? (
                    <Link
                      href="/buyer/cart"
                      className="android-icon-btn"
                      aria-label={cartCount > 0 ? `Keranjang Belanja, ${cartCount} barang` : "Keranjang Belanja"}
                    >
                      <ShoppingCart className="w-5 h-5" aria-hidden="true" />
                      {cartCount > 0 ? (
                        <span
                          className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full text-xs font-semibold num flex items-center justify-center"
                          style={{
                            backgroundColor: "var(--m3-primary)",
                            color: "var(--m3-on-primary)",
                          }}
                        >
                          {cartCount}
                        </span>
                      ) : null}
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setNotifOpen((v) => !v)}
                    aria-label={unreadCount > 0 ? `Notifikasi, ${unreadCount} belum dibaca` : "Notifikasi"}
                    className="android-icon-btn"
                  >
                    <Bell className="w-5 h-5" aria-hidden="true" />
                    {unreadCount > 0 ? (
                      <span
                        className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full text-xs font-semibold num flex items-center justify-center"
                        style={{
                          backgroundColor: "var(--m3-error-fill)",
                          color: "var(--m3-on-error-fill)",
                        }}
                      >
                        {unreadCount}
                      </span>
                    ) : null}
                  </button>
                  <Link
                    href="/profile"
                    className="android-icon-btn"
                    aria-label="Pengaturan Akun"
                  >
                    <Settings className="w-5 h-5" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={toggleDark}
                    aria-label={dark ? "Mode terang" : "Mode gelap"}
                    className="android-icon-btn"
                  >
                    {dark ? (
                      <Sun className="w-5 h-5" aria-hidden="true" />
                    ) : (
                      <Moon className="w-5 h-5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </header>
            )}
          </div>

          {/* DESKTOP TOP HEADER (Buyer / Public Views - strictly matching mockup) */}
          {showBuyerHeader ? (
            <header className="hidden lg:flex max-w-[1180px] mx-auto w-full px-6 py-3.5 items-center justify-between gap-4">
              <div className="m3-search-bar flex-1 min-w-[240px] max-w-xl">
                <Search className="w-5 h-5 shrink-0" aria-hidden="true" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Cari cabai, tomat, bawang, atau daerah panen..."
                  aria-label="Cari komoditas panen"
                  className="bg-transparent border-none text-base flex-1 rounded-lg focus-visible:outline-2"
                  style={{ color: "var(--m3-ink)" }}
                />
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <Link href="/buyer/cart" className="m3-btn m3-btn-primary-tonal">
                  <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                  <span>Keranjang{cartCount > 0 ? ` (${cartCount})` : ""}</span>
                </Link>
                {!user ? (
                  <>
                    <Link href="/login" className="m3-btn m3-btn-outlined">
                      Masuk
                    </Link>
                    <Link href="/register" className="m3-btn m3-btn-filled">
                      Daftar Akun
                    </Link>
                  </>
                ) : user.role === "FARMER" ? (
                  <Link href="/farmer" className="m3-btn m3-btn-tonal">
                    Buka Kebun Saya
                  </Link>
                ) : null}
              </div>
            </header>
          ) : null}

          {/* MAIN WORKSPACE */}
          <main
            id="main-content"
            className={`flex-1 min-w-0 px-4 sm:px-6 mx-auto ${
              showBuyerHeader ? "pt-2" : "pt-4 lg:pt-6"
            } max-w-[1180px] w-full space-y-6`}
          >
            {isOffline ? (
              <div
                role="status"
                className="p-3.5 rounded-[18px] flex items-center gap-2.5 text-sm font-medium"
                style={{
                  backgroundColor: "var(--m3-yellow-bg)",
                  color: "var(--m3-yellow-ink)",
                }}
              >
                <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  Sinyal lemah atau offline terdeteksi. Foto dikompres otomatis dan data tersimpan sementara di perangkat.
                </span>
              </div>
            ) : null}

            {!isPublicMode && loading ? (
              <div
                role="status"
                aria-busy="true"
                className="max-w-md mx-auto my-12 px-7 py-5 rounded-[24px] flex items-center gap-3 text-base font-medium"
                style={{
                  backgroundColor: "var(--m3-surface)",
                  boxShadow: "var(--m3-elev-1)",
                }}
              >
                <span
                  className="w-3 h-3 rounded-full animate-pulse"
                  style={{ backgroundColor: "var(--m3-primary)" }}
                />
                <span>Memuat ruang kerja AgriLink Jabar...</span>
              </div>
            ) : needsAuthGate ? (
              renderRoleGate()
            ) : rightPanel ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 space-y-6 min-w-0">
                  {children}
                </div>
                <aside className="lg:col-span-5 lg:sticky lg:top-6 space-y-5">
                  {rightPanel}
                </aside>
              </div>
            ) : (
              <div className="space-y-7">{children}</div>
            )}
          </main>
        </div>
      </div>

      {/* NOTIFICATIONS BOTTOM SHEET / MODAL */}
      {notifOpen ? (
        <div
          className="fixed inset-0 z-[55] flex items-end lg:items-center justify-center p-0 lg:p-4"
          style={{ backgroundColor: "rgba(0,0,0,0.48)" }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setNotifOpen(false);
          }}
        >
          <div
            ref={notifDlgRef}
            role="dialog"
            aria-modal="true"
            aria-label="Notifikasi"
            className="w-full max-w-[460px] max-h-[84vh] overflow-y-auto rounded-t-[28px] lg:rounded-[28px] p-5 pb-7 space-y-4"
            style={{
              backgroundColor: "var(--m3-surface)",
              color: "var(--m3-ink)",
              boxShadow: "var(--m3-elev-3)",
            }}
          >
            <div
              className="w-9 h-1 rounded-full mx-auto lg:hidden"
              style={{ backgroundColor: "var(--m3-outline)" }}
            />
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-medium m-0">Notifikasi</h2>
                <div className="text-sm" style={{ color: "var(--m3-ink-sub)" }}>
                  {!user
                    ? "Masuk untuk melihat notifikasi akun"
                    : unreadCount > 0
                    ? `${unreadCount} belum dibaca`
                    : "Semua sudah dibaca"}
                </div>
              </div>
              {user && unreadCount > 0 ? (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="m3-btn m3-btn-text"
                  style={{ minHeight: 40 }}
                >
                  <CheckCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Tandai dibaca</span>
                </button>
              ) : null}
            </div>

            {!user ? (
              <div className="py-6 text-center space-y-3">
                <div className="text-base" style={{ color: "var(--m3-ink-sub)" }}>
                  Masuk akun untuk memantau status pesanan, panen, dan pencairan dana.
                </div>
                <Link
                  href="/login"
                  onClick={() => setNotifOpen(false)}
                  className="m3-btn m3-btn-filled"
                >
                  Masuk Akun
                </Link>
              </div>
            ) : (
              <div className="m3-group">
                {notifs.length === 0 ? (
                  <div
                    className="py-8 text-center text-base"
                    style={{ color: "var(--m3-ink-muted)" }}
                  >
                    Belum ada notifikasi baru.
                  </div>
                ) : (
                  notifs.map((n) => (
                    <Link
                      key={n.notification_id}
                      href={resolveNotifHref(n, effectiveRole)}
                      onClick={() => handleClickNotif(n)}
                      className="m3-group-item block no-underline space-y-1"
                      style={{
                        backgroundColor: !n.is_read
                          ? "var(--m3-primary-container)"
                          : "var(--m3-surface-low)",
                        color: !n.is_read
                          ? "var(--m3-on-primary-container)"
                          : "var(--m3-ink)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base font-medium">{n.title}</span>
                        <span className="text-xs opacity-75 shrink-0 num">
                          {formatDateIndo(n.created_at)}
                        </span>
                      </div>
                      <div className="text-sm opacity-90 leading-relaxed">
                        {n.message}
                      </div>
                    </Link>
                  ))
                )}
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setNotifOpen(false)}
                className="m3-btn m3-btn-tonal"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* MOBILE EXTENDED FAB */}
      {mobileFab && !needsAuthGate ? (
        <Link
          href={mobileFab.href}
          className="m3-fab lg:hidden fixed right-4 bottom-24 z-30"
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
          <span>{mobileFab.label}</span>
        </Link>
      ) : null}

      {/* OPTIONAL MOBILE STICKY ACTION BAR */}
      {mobileBottomBar && !needsAuthGate ? (
        <div
          className="lg:hidden fixed inset-x-0 bottom-[74px] z-30 px-4 py-3"
          style={{
            backgroundColor: "var(--m3-surface)",
            borderTop: "1px solid var(--m3-divider)",
          }}
        >
          {mobileBottomBar}
        </div>
      ) : null}

      {/* MOBILE 5-TAB MATERIAL 3 BOTTOM NAVIGATION BAR */}
      <nav
        aria-label="Navigasi Ponsel"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40"
        style={{
          backgroundColor: "var(--m3-surface-low)",
          borderTop: "1px solid var(--m3-divider)",
        }}
      >
        <div className="grid grid-cols-5 items-center max-w-lg mx-auto px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {mobileTabs.map((t) => {
            const active = isActive(t.href, t.exact);
            const Icon = t.icon;
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`m3-nav-btn ${active ? "active" : ""}`}
              >
                <span className="m3-nav-pill">
                  <Icon
                    className="w-[22px] h-[22px]"
                    strokeWidth={active ? 2.3 : 1.9}
                    aria-hidden="true"
                  />
                  {t.badge > 0 ? (
                    <span
                      className="absolute -top-0.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-xs font-semibold num flex items-center justify-center"
                      style={
                        t.badgeTone === "yellow"
                          ? {
                              backgroundColor: "var(--m3-yellow-bg)",
                              color: "var(--m3-yellow-ink)",
                            }
                          : {
                              backgroundColor: "var(--m3-primary)",
                              color: "var(--m3-on-primary)",
                            }
                      }
                    >
                      {t.badge}
                    </span>
                  ) : null}
                </span>
                <span>{t.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
