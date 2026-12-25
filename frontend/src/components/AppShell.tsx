"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  Home,
  LogIn,
  MapPin,
  Menu,
  MessageSquare,
  Moon,
  Plus,
  ReceiptText,
  Search,
  Settings,
  ShoppingCart,
  Store,
  Sun,
  User as UserIcon,
  WifiOff,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { activityApi, formatRupiah, resolveMediaUrl } from "@/lib/api";
import { getUserAvatar } from "@/lib/activity";
import { BrandLogo } from "@/components/BrandLogo";
import { formatDateIndo } from "@/components/StatusBadges";
import { useDialogFocusTrap } from "@/lib/useDialogFocusTrap";
import { searchProducts, type MarketplaceProduct } from "@/lib/marketplace";
import type { NotificationItem, UserRole } from "@/types/api";

export type ShellAccessMode =
  | UserRole
  | "ANY"
  | "BUYER_OR_PUBLIC"
  | "PUBLIC";

export interface ContextualSearchConfig {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel?: string;
}

interface AppShellProps {
  requiredRole: ShellAccessMode;
  badgeCount?: number;
  showTopBar?: boolean;
  hideSidebar?: boolean;
  contextualSearch?: ContextualSearchConfig;
  headerLeft?: React.ReactNode;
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

interface GlideRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

let lastRailPill: GlideRect | null = null;
let lastMobilePill: GlideRect | null = null;

function applyGlidePill(
  ind: HTMLSpanElement,
  next: GlideRect,
  prev: GlideRect | null,
  isFirstMount: boolean
) {
  if (isFirstMount && prev) {
    ind.style.transition = "none";
    ind.style.opacity = "1";
    ind.style.width = `${prev.w}px`;
    ind.style.height = `${prev.h}px`;
    ind.style.transform = `translate3d(${prev.x}px, ${prev.y}px, 0)`;
    void ind.getBoundingClientRect();
    ind.style.transition = "";
  }
  ind.style.opacity = "1";
  ind.style.width = `${next.w}px`;
  ind.style.height = `${next.h}px`;
  ind.style.transform = `translate3d(${next.x}px, ${next.y}px, 0)`;
}

export function AppShell({
  requiredRole,
  badgeCount = 0,
  showTopBar = true,
  hideSidebar,
  contextualSearch,
  headerLeft,
  rightPanel,
  mobileFab = null,
  mobileBottomBar,
  children,
}: AppShellProps) {
  const { user, loading, login } = useAuth();
  const { dark, toggleDark, railExpanded, toggleRailExpanded, showSnack } =
    useTheme();
  const { products, cart, searchQuery, setSearchQuery } = useMarketplace();
  const pathname = usePathname();
  const router = useRouter();

  const [scrolled, setScrolled] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);

  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  const [switchingRole, setSwitchingRole] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);

  const searchWrapRef = useRef<HTMLDivElement | null>(null);
  const railNavRef = useRef<HTMLElement | null>(null);
  const railIndicatorRef = useRef<HTMLSpanElement | null>(null);
  const mobileNavRef = useRef<HTMLDivElement | null>(null);
  const mobileIndicatorRef = useRef<HTMLSpanElement | null>(null);
  const firstRailSyncRef = useRef(true);
  const firstMobileSyncRef = useRef(true);
  const shouldHideSidebar = hideSidebar ?? pathname === "/profile";

  // Shared-element sliding liquid indicator (FLIP-glides seamlessly across Next.js route changes)
  useEffect(() => {
    const syncIndicators = () => {
      const railNav = railNavRef.current;
      const railInd = railIndicatorRef.current;
      if (railNav && railInd) {
        const activeLink = railNav.querySelector<HTMLElement>('a[aria-current="page"]');
        const target = railExpanded
          ? activeLink
          : activeLink?.querySelector<HTMLElement>(".m3-nav-pill") || activeLink;
        if (target) {
          const navRect = railNav.getBoundingClientRect();
          const tRect = target.getBoundingClientRect();
          const next: GlideRect = {
            x: tRect.left - navRect.left,
            y: tRect.top - navRect.top,
            w: tRect.width,
            h: tRect.height,
          };
          applyGlidePill(railInd, next, lastRailPill, firstRailSyncRef.current);
          firstRailSyncRef.current = false;
          lastRailPill = next;
        } else {
          railInd.style.opacity = "0";
        }
      }

      const mobNav = mobileNavRef.current;
      const mobInd = mobileIndicatorRef.current;
      if (mobNav && mobInd) {
        const activeMob = mobNav.querySelector<HTMLElement>(
          'a[aria-current="page"] .m3-nav-pill'
        );
        if (activeMob) {
          const navRect = mobNav.getBoundingClientRect();
          const tRect = activeMob.getBoundingClientRect();
          const next: GlideRect = {
            x: tRect.left - navRect.left,
            y: tRect.top - navRect.top,
            w: tRect.width,
            h: tRect.height,
          };
          applyGlidePill(mobInd, next, lastMobilePill, firstMobileSyncRef.current);
          firstMobileSyncRef.current = false;
          lastMobilePill = next;
        } else {
          mobInd.style.opacity = "0";
        }
      }
    };

    const raf = window.requestAnimationFrame(syncIndicators);
    const tLate = window.setTimeout(syncIndicators, 430);
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => syncIndicators())
        : null;
    if (ro) {
      if (railNavRef.current) ro.observe(railNavRef.current);
      if (mobileNavRef.current) ro.observe(mobileNavRef.current);
    }
    window.addEventListener("resize", syncIndicators);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(tLate);
      ro?.disconnect();
      window.removeEventListener("resize", syncIndicators);
    };
  }, [pathname, railExpanded, shouldHideSidebar, user?.role]);

  useEffect(() => {
    const syncAvatar = () =>
      setUserAvatar(
        resolveMediaUrl(user?.avatar_url) || getUserAvatar(user?.user_id)
      );
    syncAvatar();
    window.addEventListener("agrilink-profile-updated", syncAvatar);
    return () => {
      window.removeEventListener("agrilink-profile-updated", syncAvatar);
    };
  }, [user?.user_id, user?.avatar_url]);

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
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchWrapRef.current && !searchWrapRef.current.contains(target)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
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

  const isAuthRoute = pathname === "/login" || pathname === "/register";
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

  // Real-time search hits & suggestion for instant dropdown
  const { items: instantHits, suggestion: searchSuggestion } = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return { items: [] as MarketplaceProduct[], suggestion: null };
    const res = searchProducts(products, {
      query: q,
      fCat: "ALL",
      fGrade: "ALL",
      fHarvest: "ALL",
      fPrice: "ALL",
      fDist: 9999,
      fSort: "RELEVANCE",
    });
    return { items: res.items.slice(0, 5), suggestion: res.suggestion };
  }, [products, searchQuery]);

  const navigateToSearch = (term: string) => {
    const clean = term.trim();
    setSearchQuery(clean);
    setSearchFocused(false);
    router.push(clean ? `/buyer?q=${encodeURIComponent(clean)}` : "/buyer");
  };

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

  const handleOpenHit = (p: MarketplaceProduct) => {
    navigateToSearch(p.name);
  };

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    navigateToSearch(searchQuery);
  };

  const railTabs = !user
    ? [
        {
          href: "/",
          label: "Beranda",
          icon: Home,
          exact: true,
          badge: 0,
          badgeTone: "primary" as const,
        },
      ]
    : isFarmerShell
    ? [
        {
          href: "/farmer",
          label: "Beranda",
          icon: Home,
          exact: true,
          badge: 0,
          badgeTone: "tertiary" as const,
        },
        {
          href: "/farmer/stocks",
          label: "Stok",
          icon: Store,
          exact: true,
          badge: 0,
          badgeTone: "tertiary" as const,
        },
        {
          href: "/chat",
          label: "Chat",
          icon: MessageSquare,
          exact: false,
          badge: 0,
          badgeTone: "tertiary" as const,
        },
        {
          href: "/farmer/allocations",
          label: "Pesanan",
          icon: ReceiptText,
          exact: false,
          badge: badgeCount,
          badgeTone: "tertiary" as const,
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

  const mobileTabs = !user
    ? [
        {
          href: "/",
          label: "Beranda",
          icon: Home,
          exact: true,
          badge: 0,
          badgeTone: "primary" as const,
        },
        {
          href: "/profile",
          label: "Pengaturan",
          icon: Settings,
          exact: false,
          badge: 0,
          badgeTone: "primary" as const,
        },
      ]
    : isFarmerShell
    ? [
        {
          href: "/farmer",
          label: "Beranda",
          icon: Home,
          exact: true,
          badge: 0,
          badgeTone: "tertiary" as const,
        },
        {
          href: "/farmer/stocks",
          label: "Stok",
          icon: Store,
          exact: true,
          badge: 0,
          badgeTone: "tertiary" as const,
        },
        {
          href: "/chat",
          label: "Chat",
          icon: MessageSquare,
          exact: false,
          badge: 0,
          badgeTone: "tertiary" as const,
        },
        {
          href: "/farmer/allocations",
          label: "Pesanan",
          icon: ReceiptText,
          exact: false,
          badge: badgeCount,
          badgeTone: "tertiary" as const,
        },
        {
          href: "/profile",
          label: "Akun",
          icon: UserIcon,
          exact: false,
          badge: 0,
          badgeTone: "tertiary" as const,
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

  const isActive = (href: string, exact?: boolean) => {
    if (href === "/") return pathname === "/" || pathname === "/buyer";
    if (href === "/farmer" && pathname === "/farmer/payouts") return true;
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  // Show unified Android 16 Docked Search Bar on Buyer/Public pages (unless contextualSearch or headerLeft overrides it)
  const showDockedSearchBar =
    !isFarmerShell &&
    !isAuthRoute &&
    !contextualSearch &&
    !headerLeft &&
    (showTopBar || pathname !== "/profile");

  const hasCenteredSearch = Boolean(
    contextualSearch || (!headerLeft && showDockedSearchBar)
  );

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
      <section className="tonal-card max-w-lg mx-auto my-8 p-6 sm:p-8 space-y-5">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-extrabold m-0">{title}</h1>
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

  const userLocLabel = user
    ? `${(user.regency || "Bandung").replace(/^Kota\s+/i, "")} · ${user.name}`
    : "Bandung · Masuk Akun";

  const showDropdown = searchFocused && searchQuery.trim().length > 0;

  return (
    <div
      className="fixed inset-0 w-full flex overflow-hidden overscroll-none"
      style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
    >
      {/* ====================================================================
          ANDROID 16 NAVIGATION RAIL (88px <-> 244px EXPANDABLE DRAWER)
          Hidden on Settings (/profile)
          ==================================================================== */}
      {!shouldHideSidebar ? (
        <aside
          aria-label="Navigasi Utama"
          className={`m3-rail-shell hidden lg:flex shrink-0 flex-col py-4 z-30 ${
            railExpanded
              ? "w-[244px] items-stretch px-4"
              : "w-[88px] items-center px-3"
          }`}
          style={{ backgroundColor: "var(--md-sys-color-surface-container)" }}
        >
          <div
            className={`flex items-center gap-2.5 mb-3.5 min-h-[44px] ${
              railExpanded ? "justify-start" : "justify-center"
            }`}
          >
            <button
              type="button"
              onClick={toggleRailExpanded}
              className="android-icon-btn"
              aria-label={railExpanded ? "Ciutkan menu" : "Perluas menu"}
              aria-expanded={railExpanded}
              title={railExpanded ? "Ciutkan menu" : "Perluas menu"}
            >
              {railExpanded ? (
                <Menu className="w-5 h-5" aria-hidden="true" />
              ) : (
                <BrandLogo variant="mark" sizeClass="w-8 h-8" />
              )}
            </button>
            {railExpanded ? (
              <Link href={homeHref} className="no-underline min-w-0">
                <BrandLogo variant="full" sizeClass="w-8 h-8" />
              </Link>
            ) : null}
          </div>

          {isFarmerShell ? (
            <Link
              href="/farmer/stocks/new"
              className={`m3-fab mb-2 flex items-center justify-center gap-2.5 no-underline font-display text-sm font-bold shrink-0 ${
                railExpanded ? "h-12 px-4 w-full justify-start" : "w-14 h-14 px-0"
              }`}
              title="Catat Panen"
              aria-label="Catat Panen"
            >
              <Plus className="w-5 h-5 shrink-0" aria-hidden="true" />
              {railExpanded ? <span>Catat Panen</span> : null}
            </Link>
          ) : null}

          <nav
            ref={railNavRef}
            className="relative flex flex-col gap-1.5 w-full flex-1 m3-nav-has-glide"
          >
            <span
              ref={railIndicatorRef}
              aria-hidden="true"
              className="m3-glide-indicator"
              style={{ opacity: 0 }}
            />
            {railTabs.map((t) => {
              const active = isActive(t.href, t.exact);
              const Icon = t.icon;
              const badgeStyle =
                t.badgeTone === "tertiary"
                  ? {
                      backgroundColor: "var(--md-sys-color-tertiary)",
                      color: "var(--md-sys-color-on-tertiary)",
                    }
                  : {
                      backgroundColor: "var(--md-sys-color-primary)",
                      color: "var(--md-sys-color-on-primary)",
                    };

              const isCartTab = t.href === "/buyer/cart";

              if (railExpanded) {
                return (
                  <Link
                    key={t.href}
                    href={t.href}
                    aria-current={active ? "page" : undefined}
                    data-cart-target={isCartTab ? "sidebar" : undefined}
                    className={`m3-drawer-btn ${active ? "active" : ""}`}
                  >
                    <Icon
                      className="w-5 h-5 shrink-0"
                      strokeWidth={active ? 2.4 : 1.9}
                      aria-hidden="true"
                    />
                    <span className="truncate flex-1">{t.label}</span>
                    {t.badge > 0 ? (
                      <span
                        data-cart-badge={isCartTab ? "true" : undefined}
                        className="min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-bold num flex items-center justify-center"
                        style={badgeStyle}
                      >
                        {t.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              }

              return (
                <Link
                  key={t.href}
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  className={`m3-nav-btn ${active ? "active" : ""}`}
                >
                  <span
                    data-cart-target={isCartTab ? "sidebar" : undefined}
                    className="m3-nav-pill"
                  >
                    <Icon
                      className="w-[22px] h-[22px]"
                      strokeWidth={active ? 2.4 : 1.9}
                      aria-hidden="true"
                    />
                    {t.badge > 0 ? (
                      <span
                        data-cart-badge={isCartTab ? "true" : undefined}
                        className="absolute top-0 right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-bold num flex items-center justify-center"
                        style={badgeStyle}
                      >
                        {t.badge}
                      </span>
                    ) : null}
                  </span>
                  <span>{t.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Rail Footer Utilities */}
          <div
            className={`flex flex-col gap-1 w-full pt-2 shrink-0 ${
              railExpanded ? "items-stretch" : "items-center"
            }`}
          >
            {user ? (
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label={
                  unreadCount > 0
                    ? `Notifikasi, ${unreadCount} belum dibaca`
                    : "Notifikasi"
                }
                aria-expanded={notifOpen}
                className={railExpanded ? "m3-drawer-btn" : "android-icon-btn"}
                title="Notifikasi"
              >
                <Bell className="w-5 h-5 shrink-0" aria-hidden="true" />
                {railExpanded ? <span className="truncate flex-1">Notifikasi</span> : null}
                {unreadCount > 0 ? (
                  <span
                    className={`${
                      railExpanded ? "" : "absolute top-1.5 right-1.5"
                    } min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-bold num flex items-center justify-center`}
                    style={{
                      backgroundColor: "var(--md-sys-color-error)",
                      color: "var(--md-sys-color-on-error)",
                    }}
                  >
                    {unreadCount}
                  </span>
                ) : null}
              </button>
            ) : null}

            <Link
              href="/profile"
              className={
                railExpanded
                  ? `m3-drawer-btn ${isActive("/profile") ? "active" : ""}`
                  : "android-icon-btn"
              }
              title={user ? "Pengaturan Akun" : "Pengaturan"}
              aria-label={user ? "Pengaturan Akun" : "Pengaturan"}
            >
              <Settings className="w-5 h-5 shrink-0" aria-hidden="true" />
              {railExpanded ? (
                <span className="truncate flex-1">
                  {user ? "Akun" : "Pengaturan"}
                </span>
              ) : null}
            </Link>

            <button
              type="button"
              onClick={toggleDark}
              className={railExpanded ? "m3-drawer-btn" : "android-icon-btn"}
              title={dark ? "Mode Terang" : "Mode Gelap"}
              aria-label={dark ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
            >
              {dark ? (
                <Sun className="w-5 h-5 shrink-0" aria-hidden="true" />
              ) : (
                <Moon className="w-5 h-5 shrink-0" aria-hidden="true" />
              )}
              {railExpanded ? (
                <span className="truncate flex-1">
                  {dark ? "Mode Terang" : "Mode Gelap"}
                </span>
              ) : null}
            </button>
          </div>
        </aside>
      ) : null}

      {/* ====================================================================
          ANDROID 16 ROUNDED SURFACE PANE (28px Radius on Desktop, Full on Mobile)
          ==================================================================== */}
      <div
        className={`flex-1 min-w-0 ${
          shouldHideSidebar ? "lg:m-3" : "lg:my-3 lg:mr-3"
        } lg:rounded-[28px] flex flex-col overflow-hidden relative`}
        style={{ backgroundColor: "var(--md-sys-color-surface)" }}
      >
        {/* DOCKED TOP APP BAR (Adaptive: Contextual Search / HeaderLeft / Global Product Search) */}
        {!isAuthRoute && !(shouldHideSidebar && !showTopBar) ? (
          <header
            className={`${
              hasCenteredSearch
                ? "flex items-center gap-2 md:grid md:grid-cols-[1fr_minmax(320px,540px)_1fr] md:gap-3"
                : "flex items-center gap-2"
            } px-3.5 sm:px-6 py-2.5 shrink-0 z-20 relative transition-colors duration-200`}
            style={{
              backgroundColor: scrolled
                ? "var(--md-sys-color-surface-container-low)"
                : "var(--md-sys-color-surface)",
            }}
          >
            {contextualSearch ? (
              <>
                <div className="hidden md:block" aria-hidden="true" />
                <div className="flex-1 md:w-full max-w-[540px] md:justify-self-center relative min-w-0">
                  <form
                    onSubmit={(e) => e.preventDefault()}
                    role="search"
                    className="m3-search-bar h-[46px] sm:h-[52px]"
                  >
                    <Link
                      href={homeHref}
                      className="lg:hidden flex items-center shrink-0"
                      aria-label="Beranda AgriLink"
                    >
                      <BrandLogo variant="mark" sizeClass="w-7 h-7" />
                    </Link>
                    <Search
                      className="hidden lg:block w-5 h-5 shrink-0"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={contextualSearch.value}
                      onChange={(e) => contextualSearch.onChange(e.target.value)}
                      placeholder={contextualSearch.placeholder}
                      aria-label={
                        contextualSearch.ariaLabel || contextualSearch.placeholder
                      }
                      className="bg-transparent border-none text-sm sm:text-[14.5px] flex-1 min-w-0 outline-none"
                      style={{ color: "var(--md-sys-color-on-surface)" }}
                    />
                    {contextualSearch.value.trim() ? (
                      <button
                        type="button"
                        onClick={() => contextualSearch.onChange("")}
                        aria-label="Hapus pencarian"
                        className="w-8 h-8 rounded-full border-none bg-transparent inline-flex items-center justify-center cursor-pointer shrink-0"
                        style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </form>
                </div>
              </>
            ) : headerLeft ? (
              <div className="flex items-center gap-2 min-w-0 flex-1">
                {headerLeft}
              </div>
            ) : showDockedSearchBar ? (
              <>
                <div className="hidden md:block" aria-hidden="true" />
                <div
                  ref={searchWrapRef}
                  className="flex-1 md:w-full max-w-[540px] md:justify-self-center relative min-w-0"
                >
                <form
                  onSubmit={handleSearchSubmit}
                  role="search"
                  className="m3-search-bar h-[46px] sm:h-[52px]"
                >
                  <Link
                    href={homeHref}
                    className="lg:hidden flex items-center shrink-0"
                    aria-label="Beranda AgriLink"
                  >
                    <BrandLogo variant="mark" sizeClass="w-7 h-7" />
                  </Link>
                  <Search
                    className="hidden lg:block w-5 h-5 shrink-0"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onFocus={() => setSearchFocused(true)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchFocused(true);
                    }}
                    placeholder="Cari beras, cabai, buah, kopi, atau daerah panen..."
                    aria-label="Cari komoditas panen"
                    className="bg-transparent border-none text-sm sm:text-[14.5px] flex-1 min-w-0 outline-none"
                    style={{ color: "var(--md-sys-color-on-surface)" }}
                  />
                  {searchQuery.trim() ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setSearchFocused(false);
                      }}
                      aria-label="Hapus pencarian"
                      className="w-8 h-8 rounded-full border-none bg-transparent inline-flex items-center justify-center cursor-pointer shrink-0"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  ) : null}
                </form>

                {/* Real-Time Search Dropdown */}
                {showDropdown ? (
                  <div
                    role="listbox"
                    aria-label="Hasil pencarian cepat"
                    className="m3-popover-enter absolute left-0 right-0 top-[calc(100%+8px)] rounded-[24px] p-2 z-50 flex flex-col gap-1 max-h-[360px] overflow-y-auto"
                    style={{
                      backgroundColor: "var(--md-sys-color-surface-container-high)",
                      boxShadow: "var(--m3-elev-3)",
                    }}
                  >
                    {searchSuggestion ? (
                      <button
                        type="button"
                        onClick={() => navigateToSearch(searchSuggestion)}
                        className="w-full py-2 px-3 rounded-[14px] text-left text-xs border-none cursor-pointer transition-colors hover:bg-[var(--md-sys-color-surface-container-lowest)]"
                        style={{
                          backgroundColor:
                            "var(--md-sys-color-primary-container)",
                          color: "var(--md-sys-color-on-primary-container)",
                        }}
                      >
                        Mungkin maksud Anda:{" "}
                        <strong className="font-display font-extrabold underline underline-offset-2">
                          {searchSuggestion}
                        </strong>
                        ?
                      </button>
                    ) : null}
                    {instantHits.length > 0 ? (
                      <>
                        {instantHits.map((p) => (
                          <button
                            key={p.stockId || p.slug}
                            type="button"
                            onClick={() => handleOpenHit(p)}
                            className="flex items-center gap-3 p-2.5 rounded-[16px] text-left w-full border-none bg-transparent cursor-pointer transition-colors hover:bg-[var(--md-sys-color-surface-container-lowest)]"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element -- live search preview */}
                            <img
                              src={p.img}
                              alt={p.name}
                              className="w-11 h-11 rounded-[12px] object-cover shrink-0"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="font-display font-bold text-sm truncate">
                                {p.name}
                              </div>
                              <div
                                className="text-xs truncate"
                                style={{
                                  color: "var(--md-sys-color-on-surface-variant)",
                                }}
                              >
                                {p.farmerName} — {p.origin}
                              </div>
                            </div>
                            <strong
                              className="num font-display text-sm shrink-0"
                              style={{ color: "var(--md-sys-color-primary)" }}
                            >
                              {formatRupiah(p.price)}/kg
                            </strong>
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => navigateToSearch(searchQuery)}
                          className="w-full py-2.5 px-3 rounded-[14px] text-center font-display text-xs font-bold border-none cursor-pointer"
                          style={{
                            backgroundColor:
                              "var(--md-sys-color-secondary-container)",
                            color: "var(--md-sys-color-on-secondary-container)",
                          }}
                        >
                          Lihat semua hasil untuk &ldquo;{searchQuery.trim()}&rdquo;
                        </button>
                      </>
                    ) : (
                      <div
                        className="py-4 px-3 text-center text-sm"
                        style={{
                          color: "var(--md-sys-color-on-surface-variant)",
                        }}
                      >
                        Tidak ditemukan untuk &ldquo;{searchQuery.trim()}&rdquo;
                      </div>
                    )}
                  </div>
                ) : null}
                </div>
              </>
            ) : (
              <Link
                href={homeHref}
                className={`inline-flex items-center gap-2 no-underline ${
                  shouldHideSidebar ? "" : "lg:hidden"
                }`}
              >
                <BrandLogo variant="full" sizeClass="w-8 h-8" />
              </Link>
            )}

            {/* Right Actions: Login Button (Guest) OR Location/Avatar Chip + Mobile Controls (Signed In) */}
            <div
              className={
                hasCenteredSearch
                  ? "flex items-center gap-1 sm:gap-2 ml-auto md:ml-0 md:justify-self-end min-w-0 max-w-full shrink-0"
                  : "flex items-center gap-1 sm:gap-2 ml-auto shrink-0"
              }
            >
              {!user ? (
                <Link href="/login" className="m3-btn m3-btn-filled m3-btn-sm">
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>Masuk</span>
                </Link>
              ) : (
                <>
                  <Link
                    href="/profile"
                    className="hidden md:inline-flex items-center gap-2 h-10 pl-2 pr-3.5 rounded-full no-underline font-display text-xs font-bold whitespace-nowrap transition-colors max-w-full min-w-0"
                    style={{
                      backgroundColor: "var(--md-sys-color-surface-container-low)",
                      color: "var(--md-sys-color-on-surface)",
                    }}
                  >
                    {userAvatar ? (
                      /* eslint-disable-next-line @next/next/no-img-element -- user avatar */
                      <img
                        src={userAvatar}
                        alt={user.name}
                        className="w-6 h-6 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <MapPin
                        className="w-4 h-4 ml-1 shrink-0"
                        style={{ color: "var(--md-sys-color-primary)" }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="max-w-[220px] truncate">{userLocLabel}</span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => setNotifOpen((v) => !v)}
                    className="lg:hidden android-icon-btn"
                    aria-label={
                      unreadCount > 0
                        ? `Notifikasi, ${unreadCount} belum dibaca`
                        : "Notifikasi"
                    }
                  >
                    <Bell className="w-5 h-5" aria-hidden="true" />
                    {unreadCount > 0 ? (
                      <span
                        className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold num flex items-center justify-center"
                        style={{
                          backgroundColor: "var(--md-sys-color-error)",
                          color: "var(--md-sys-color-on-error)",
                        }}
                      >
                        {unreadCount}
                      </span>
                    ) : null}
                  </button>

                  {!isFarmerShell && pathname !== "/profile" ? (
                    <Link
                      href="/profile"
                      className="lg:hidden android-icon-btn"
                      aria-label="Pengaturan Akun"
                    >
                      {userAvatar ? (
                        /* eslint-disable-next-line @next/next/no-img-element -- mobile user avatar */
                        <img
                          src={userAvatar}
                          alt={user.name}
                          className="w-7 h-7 rounded-full object-cover"
                        />
                      ) : (
                        <UserIcon className="w-5 h-5" aria-hidden="true" />
                      )}
                    </Link>
                  ) : null}
                </>
              )}
            </div>
          </header>
        ) : null}

        {/* SCROLLABLE CANVAS INSIDE ROUNDED SURFACE PANE */}
        <div className="relative flex-1 min-h-0 flex flex-col">
          <main
            id="main-content"
            onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 8)}
            className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain px-4 sm:px-6 ${
              shouldHideSidebar && !showTopBar
                ? "pt-6 pb-10"
                : mobileFab && !needsAuthGate
                ? "pt-2 pb-20 lg:pb-12"
                : "pt-2 pb-6 lg:pb-12"
            }`}
          >
            <div key={pathname} className="m3-page-enter max-w-[1180px] mx-auto w-full space-y-6">
              {isOffline ? (
                <div
                  role="status"
                  className="p-3.5 rounded-[18px] flex items-center gap-2.5 text-sm font-medium"
                  style={{
                    backgroundColor: "var(--md-sys-color-tertiary-container)",
                    color: "var(--md-sys-color-on-tertiary-container)",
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
                  className="tonal-card max-w-md mx-auto my-12 px-7 py-5 flex items-center gap-3 text-base font-medium"
                >
                  <span
                    className="w-3 h-3 rounded-full animate-pulse"
                    style={{ backgroundColor: "var(--md-sys-color-primary)" }}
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
                  <aside className="lg:col-span-5 lg:sticky lg:top-4 space-y-5">
                    {rightPanel}
                  </aside>
                </div>
              ) : (
                <div className="space-y-6">{children}</div>
              )}
            </div>
          </main>

          {/* MOBILE EXTENDED FAB (Anchored inside main area — never overlaps or slips behind bottom nav) */}
          {mobileFab && !needsAuthGate ? (
            <Link
              href={mobileFab.href}
              className="m3-fab lg:hidden absolute right-4 bottom-4 z-30"
            >
              <Plus className="w-5 h-5" aria-hidden="true" />
              <span>{mobileFab.label}</span>
            </Link>
          ) : null}
        </div>

        {/* STICKY MOBILE ACTION DOCK (Detail & Checkout) */}
        {mobileBottomBar && !needsAuthGate ? (
          <div
            className="lg:hidden px-4 py-3 shrink-0 z-30"
            style={{
              backgroundColor: "var(--md-sys-color-surface-container-low)",
              boxShadow: "0 -4px 16px rgba(0, 0, 0, 0.08)",
            }}
          >
            {mobileBottomBar}
          </div>
        ) : null}

        {/* ANDROID 16 MOBILE BOTTOM NAVIGATION BAR (80px, hidden on Settings) */}
        {!shouldHideSidebar ? (
          <nav
            aria-label="Navigasi Ponsel"
            className="lg:hidden shrink-0 z-40"
            style={{
              backgroundColor: "var(--md-sys-color-surface-container)",
            }}
          >
            <div
              ref={mobileNavRef}
              className={`relative m3-nav-has-glide grid ${
                mobileTabs.length === 2
                  ? "grid-cols-2"
                  : mobileTabs.length === 4
                  ? "grid-cols-4"
                  : "grid-cols-5"
              } items-center min-h-[76px] max-w-lg mx-auto px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]`}
            >
              <span
                ref={mobileIndicatorRef}
                aria-hidden="true"
                className="m3-glide-indicator"
                style={{ opacity: 0 }}
              />
              {mobileTabs.map((t) => {
                const active = isActive(t.href, t.exact);
                const Icon = t.icon;
                const badgeStyle =
                  t.badgeTone === "tertiary"
                    ? {
                        backgroundColor: "var(--md-sys-color-tertiary)",
                        color: "var(--md-sys-color-on-tertiary)",
                      }
                    : {
                        backgroundColor: "var(--md-sys-color-primary)",
                        color: "var(--md-sys-color-on-primary)",
                      };

                const isCartTab = t.href === "/buyer/cart";

                return (
                  <Link
                    key={t.href}
                    href={t.href}
                    aria-current={active ? "page" : undefined}
                    className={`m3-nav-btn ${active ? "active" : ""}`}
                  >
                    <span
                      data-cart-target={isCartTab ? "mobile" : undefined}
                      className="m3-nav-pill w-16"
                    >
                      <Icon
                        className="w-[22px] h-[22px]"
                        strokeWidth={active ? 2.4 : 1.9}
                        aria-hidden="true"
                      />
                      {t.badge > 0 ? (
                        <span
                          data-cart-badge={isCartTab ? "true" : undefined}
                          className="absolute top-0 right-2 min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-bold num flex items-center justify-center"
                          style={badgeStyle}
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
        ) : null}
      </div>

      {/* NOTIFICATIONS MODAL BOTTOM SHEET */}
      {notifOpen ? (
        <div
          className="m3-scrim-enter fixed inset-0 z-[60] flex items-end lg:items-center justify-center p-0 lg:p-4"
          style={{ backgroundColor: "var(--md-scrim)" }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setNotifOpen(false);
          }}
        >
          <div
            ref={notifDlgRef}
            role="dialog"
            aria-modal="true"
            aria-label="Notifikasi"
            className="m3-sheet-enter w-full max-w-[520px] max-h-[84vh] overflow-y-auto rounded-t-[28px] lg:rounded-[28px] p-6 space-y-4"
            style={{
              backgroundColor: "var(--md-sys-color-surface-container-high)",
              color: "var(--md-sys-color-on-surface)",
              boxShadow: "var(--m3-elev-3)",
            }}
          >
            <div
              className="w-8 h-1 rounded-full mx-auto opacity-55 lg:hidden"
              style={{ backgroundColor: "var(--md-sys-color-outline)" }}
            />
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-extrabold m-0">Notifikasi</h2>
                <div
                  className="text-sm"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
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
                  className="m3-btn m3-btn-text m3-btn-sm"
                >
                  <CheckCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Tandai dibaca</span>
                </button>
              ) : null}
            </div>

            {!user ? (
              <div className="py-6 text-center space-y-3">
                <div
                  className="text-sm"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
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
                    className="m3-group-item py-8 text-center text-sm"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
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
                          ? "var(--md-sys-color-primary-container)"
                          : "var(--md-sys-color-surface-container-low)",
                        color: !n.is_read
                          ? "var(--md-sys-color-on-primary-container)"
                          : "var(--md-sys-color-on-surface)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold">
                          {n.title}
                        </span>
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

            <button
              type="button"
              onClick={() => setNotifOpen(false)}
              className="m3-btn m3-btn-filled w-full"
            >
              Tutup
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
