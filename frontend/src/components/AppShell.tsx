"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  MessageSquare,
  Plus,
  ReceiptText,
  Settings,
  ShoppingCart,
  Store,
  User as UserIcon,
  WifiOff,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { activityApi, resolveMediaUrl } from "@/lib/api";
import { getUserAvatar } from "@/lib/activity";
import { DesktopRail, MobileBottomNav } from "@/components/AppShellNav";
import { AppShellRoleGate } from "@/components/AppShellRoleGate";
import { AppShellTopBar } from "@/components/AppShellTopBar";
import { NotificationSheet } from "@/components/NotificationSheet";
import { applyGlidePill, resolveNotifHref, type GlideRect } from "@/lib/appShellHelpers";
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

let lastRailPill: GlideRect | null = null;
let lastMobilePill: GlideRect | null = null;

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
  const { cart } = useMarketplace();
  const pathname = usePathname();

  const [scrolled, setScrolled] = useState(false);

  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  const [switchingRole, setSwitchingRole] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);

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

  const railTabs = !user
    ? [{ href: "/", label: "Beranda", icon: Home, exact: true, badge: 0, badgeTone: "primary" as const }]
    : isFarmerShell
    ? [
        { href: "/farmer", label: "Beranda", icon: Home, exact: true, badge: 0, badgeTone: "tertiary" as const },
        { href: "/farmer/stocks", label: "Stok", icon: Store, exact: true, badge: 0, badgeTone: "tertiary" as const },
        { href: "/chat", label: "Chat", icon: MessageSquare, exact: false, badge: 0, badgeTone: "tertiary" as const },
        { href: "/farmer/allocations", label: "Pesanan", icon: ReceiptText, exact: false, badge: badgeCount, badgeTone: "tertiary" as const },
      ]
    : [
        { href: "/", label: "Beranda", icon: Home, exact: true, badge: 0, badgeTone: "primary" as const },
        { href: "/buyer/cart", label: "Keranjang", icon: ShoppingCart, exact: false, badge: cartCount, badgeTone: "primary" as const },
        { href: "/chat", label: "Chat", icon: MessageSquare, exact: false, badge: 0, badgeTone: "primary" as const },
        { href: "/buyer/orders", label: "Pesanan", icon: ReceiptText, exact: false, badge: badgeCount, badgeTone: "primary" as const },
      ];

  const mobileTabs = !user
    ? [...railTabs, { href: "/profile", label: "Pengaturan", icon: Settings, exact: false, badge: 0, badgeTone: "primary" as const }]
    : isFarmerShell
    ? [...railTabs, { href: "/profile", label: "Akun", icon: UserIcon, exact: false, badge: 0, badgeTone: "tertiary" as const }]
    : railTabs;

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

  const userLocLabel = user
    ? `${(user.regency || "Bandung").replace(/^Kota\s+/i, "")} · ${user.name}`
    : "Bandung · Masuk Akun";

  return (
    <div className="fixed inset-0 w-full flex overflow-hidden overscroll-none bg-[var(--md-sys-color-surface-container)]">
      {!shouldHideSidebar ? (
        <DesktopRail
          homeHref={homeHref}
          isFarmerShell={isFarmerShell}
          railExpanded={railExpanded}
          toggleRailExpanded={toggleRailExpanded}
          railTabs={railTabs}
          railNavRef={railNavRef}
          railIndicatorRef={railIndicatorRef}
          isActive={isActive}
          user={user}
          unreadCount={unreadCount}
          notifOpen={notifOpen}
          onToggleNotif={() => setNotifOpen((v) => !v)}
          dark={dark}
          toggleDark={toggleDark}
        />
      ) : null}

      <div
        className={`flex-1 min-w-0 ${
          shouldHideSidebar ? "lg:m-3" : "lg:my-3 lg:mr-3"
        } lg:rounded-[28px] flex flex-col overflow-hidden relative bg-[var(--md-sys-color-surface)]`}
      >
        {!isAuthRoute && !(shouldHideSidebar && !showTopBar) ? (
          <AppShellTopBar
            scrolled={scrolled}
            hasCenteredSearch={hasCenteredSearch}
            contextualSearch={contextualSearch}
            headerLeft={headerLeft}
            showDockedSearchBar={showDockedSearchBar}
            shouldHideSidebar={shouldHideSidebar}
            homeHref={homeHref}
            user={user}
            userAvatar={userAvatar}
            userLocLabel={userLocLabel}
            unreadCount={unreadCount}
            isFarmerShell={isFarmerShell}
            pathname={pathname}
            onToggleNotif={() => setNotifOpen((v) => !v)}
          />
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
                <AppShellRoleGate
                  requiredRole={requiredRole}
                  user={user}
                  switchingRole={switchingRole}
                  switchError={switchError}
                  onQuickSwitch={handleQuickDemoSwitch}
                />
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

        {!shouldHideSidebar ? (
          <MobileBottomNav
            mobileTabs={mobileTabs}
            mobileNavRef={mobileNavRef}
            mobileIndicatorRef={mobileIndicatorRef}
            isActive={isActive}
          />
        ) : null}
      </div>

      <NotificationSheet
        open={notifOpen}
        user={user}
        notifs={notifs}
        unreadCount={unreadCount}
        effectiveRole={effectiveRole}
        resolveHref={resolveNotifHref}
        onMarkAllRead={markAllRead}
        onClickNotif={handleClickNotif}
        onClose={() => setNotifOpen(false)}
      />
    </div>
  );
}
