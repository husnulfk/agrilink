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
import { useAIAssistant } from "@/context/AIAssistantContext";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { activityApi, resolveMediaUrl } from "@/lib/api";
import { getDemoAccount } from "@/lib/demoAuth";
import { getUserAvatar } from "@/lib/activity";
import { AgriMascot } from "@/components/AgriMascot";
import { DesktopRail, MobileBottomNav } from "@/components/AppShellNav";
import { AppShellRoleGate } from "@/components/AppShellRoleGate";
import { AppShellTopBar } from "@/components/AppShellTopBar";
import { BerandaAIChatPanel } from "@/components/BerandaAIChatPanel";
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
  hideSearchBar?: boolean;
  contextualSearch?: ContextualSearchConfig;
  headerLeft?: React.ReactNode;
  topBarExtra?: React.ReactNode;
  rightPanel?: React.ReactNode;
  sidePanel?: React.ReactNode;
  sidePanelOpen?: boolean;
  onSidePanelClose?: () => void;
  mobileFab?: { label: string; href: string } | null;
  mobileBottomBar?: React.ReactNode;
  children: React.ReactNode;
}

let lastRailPill: GlideRect | null = null;
let lastMobilePill: GlideRect | null = null;

const SIDE_PANEL_WIDTH_KEY = "agrilink_ai_side_panel_width";
const SIDE_PANEL_DEFAULT_W = 390;
const SIDE_PANEL_MIN_W = 320;
const SIDE_PANEL_MAX_W = 680;
let lastSidePanelWidth = SIDE_PANEL_DEFAULT_W;

export function AppShell({
  requiredRole,
  badgeCount = 0,
  showTopBar = true,
  hideSidebar,
  hideSearchBar = false,
  contextualSearch,
  headerLeft,
  topBarExtra,
  rightPanel,
  sidePanel,
  sidePanelOpen = false,
  onSidePanelClose,
  mobileFab = null,
  mobileBottomBar,
  children,
}: AppShellProps) {
  const { user, loading, login } = useAuth();
  const { dark, toggleDark, railExpanded, toggleRailExpanded, showSnack } =
    useTheme();
  const { cart } = useMarketplace();
  const ai = useAIAssistant();
  const pathname = usePathname();

  const [scrolled, setScrolled] = useState(false);

  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [userAvatar, setUserAvatar] = useState<string | null>(null);
  const [switchingRole, setSwitchingRole] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [sidePanelWidth, setSidePanelWidth] = useState(lastSidePanelWidth);
  const [isResizingPanel, setIsResizingPanel] = useState(false);
  const sidePanelWidthRef = useRef(lastSidePanelWidth);

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(SIDE_PANEL_WIDTH_KEY));
      if (Number.isFinite(saved) && saved >= SIDE_PANEL_MIN_W && saved <= SIDE_PANEL_MAX_W) {
        lastSidePanelWidth = saved;
        sidePanelWidthRef.current = saved;
        Promise.resolve().then(() => setSidePanelWidth(saved));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const clampSidePanelWidth = (raw: number) => {
    const viewportCap =
      typeof window !== "undefined"
        ? Math.max(SIDE_PANEL_MIN_W, Math.floor(window.innerWidth * 0.54))
        : SIDE_PANEL_MAX_W;
    return Math.round(
      Math.min(Math.min(SIDE_PANEL_MAX_W, viewportCap), Math.max(SIDE_PANEL_MIN_W, raw))
    );
  };

  const handleResizeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    setIsResizingPanel(true);
    const prevSelect = document.body.style.userSelect;
    const prevCursor = document.body.style.cursor;
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";

    const onMove = (ev: PointerEvent) => {
      const next = clampSidePanelWidth(window.innerWidth - ev.clientX - 12);
      lastSidePanelWidth = next;
      sidePanelWidthRef.current = next;
      setSidePanelWidth(next);
    };

    const onUp = () => {
      setIsResizingPanel(false);
      document.body.style.userSelect = prevSelect;
      document.body.style.cursor = prevCursor;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      try {
        localStorage.setItem(SIDE_PANEL_WIDTH_KEY, String(sidePanelWidthRef.current));
      } catch {
        // ignore storage errors
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const handleResizeReset = () => {
    lastSidePanelWidth = SIDE_PANEL_DEFAULT_W;
    sidePanelWidthRef.current = SIDE_PANEL_DEFAULT_W;
    setSidePanelWidth(SIDE_PANEL_DEFAULT_W);
    try {
      localStorage.setItem(SIDE_PANEL_WIDTH_KEY, String(SIDE_PANEL_DEFAULT_W));
    } catch {
      // ignore storage errors
    }
  };

  const handleResizeKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const delta = e.key === "ArrowLeft" ? 28 : -28;
    const next = clampSidePanelWidth(sidePanelWidthRef.current + delta);
    lastSidePanelWidth = next;
    sidePanelWidthRef.current = next;
    setSidePanelWidth(next);
    try {
      localStorage.setItem(SIDE_PANEL_WIDTH_KEY, String(next));
    } catch {
      // ignore storage errors
    }
  };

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
    const demo = getDemoAccount(targetRole);
    if (!demo) return;
    setSwitchingRole(true);
    setSwitchError(null);
    try {
      await login(demo.email, demo.password, null);
      showSnack(`Berhasil masuk sebagai ${demo.label}`);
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
    !hideSearchBar &&
    pathname !== "/buyer/checkout" &&
    !contextualSearch &&
    !headerLeft &&
    (showTopBar || pathname !== "/profile");

  const hasCenteredSearch = Boolean(
    contextualSearch || (!headerLeft && showDockedSearchBar)
  );

  const userLocLabel = user
    ? `${(user.regency || "Bandung").replace(/^Kota\s+/i, "")} · ${user.name}`
    : "Bandung · Masuk Akun";

  const enableGlobalAI =
    !isAuthRoute &&
    !shouldHideSidebar &&
    pathname !== "/chat" &&
    sidePanel === undefined;

  const resolvedSidePanel = enableGlobalAI ? (
    <BerandaAIChatPanel onClose={() => ai.setOpen(false)} />
  ) : (
    sidePanel
  );
  const resolvedSidePanelOpen = enableGlobalAI ? ai.open : sidePanelOpen;
  const resolvedSidePanelClose = enableGlobalAI
    ? () => ai.setOpen(false)
    : onSidePanelClose;

  const resolvedTopBarExtra =
    topBarExtra !== undefined ? (
      topBarExtra
    ) : enableGlobalAI && !ai.open ? (
      <button
        type="button"
        onClick={ai.toggleOpen}
        aria-pressed={false}
        aria-label="Buka panel Asisten AI"
        className="group m3-view-enter inline-flex items-center gap-2 h-10 px-2.5 sm:pl-2 sm:pr-3.5 rounded-full font-display text-xs font-extrabold border-none cursor-pointer transition-all duration-200 shrink-0"
        style={{
          backgroundColor: "var(--md-sys-color-surface-container-low)",
          color: "var(--md-sys-color-on-surface)",
        }}
      >
        <span className="shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-6">
          <AgriMascot mood="idle" size={24} interactive />
        </span>
        <span className="hidden sm:inline">{isFarmerShell ? "Asisten Jualan AI" : "Asisten AI"}</span>
      </button>
    ) : null;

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
            topBarExtra={resolvedTopBarExtra}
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
                  aria-label="Memuat ruang kerja AgriLink"
                  className="space-y-6 py-2"
                >
                  <div className="space-y-2">
                    <div className="h-7 w-56 rounded-xl animate-pulse bg-[var(--md-sys-color-surface-container-high)]" />
                    <div className="h-4 w-72 max-w-full rounded-lg animate-pulse bg-[var(--md-sys-color-surface-container-low)]" />
                  </div>
                  <div className="m3-group">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="m3-group-item space-y-3">
                        <div className="h-5 w-48 rounded-lg animate-pulse bg-[var(--md-sys-color-surface-container-high)]" />
                        <div className="h-4 w-80 max-w-full rounded-lg animate-pulse bg-[var(--md-sys-color-surface-container)]" />
                      </div>
                    ))}
                  </div>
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
            className={`lg:hidden px-4 pt-3 shrink-0 z-30 ${
              shouldHideSidebar
                ? "pb-[max(0.75rem,env(safe-area-inset-bottom))]"
                : "pb-3"
            }`}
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

      {/* RIGHT SIDE PANEL (Single mount: smooth slide from right + draggable desktop resize) */}
      {resolvedSidePanel ? (
        <>
          <button
            type="button"
            aria-label="Tutup panel Asisten AI"
            tabIndex={resolvedSidePanelOpen ? 0 : -1}
            onClick={resolvedSidePanelClose}
            className={`m3-side-panel-backdrop ${
              resolvedSidePanelOpen ? "m3-side-panel-backdrop--open" : ""
            }`}
          />
          <aside
            aria-label="Panel Samping Asisten AI"
            aria-hidden={!resolvedSidePanelOpen}
            className={`m3-side-panel-wrap ${
              resolvedSidePanelOpen ? "m3-side-panel-wrap--open" : ""
            } ${isResizingPanel ? "m3-side-panel-wrap--resizing" : ""}`}
            style={
              {
                "--side-panel-w": `${sidePanelWidth}px`,
              } as React.CSSProperties
            }
          >
            <div className="m3-side-panel-inner">
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Geser untuk mengubah lebar panel Asisten AI"
                aria-valuemin={SIDE_PANEL_MIN_W}
                aria-valuemax={SIDE_PANEL_MAX_W}
                aria-valuenow={sidePanelWidth}
                tabIndex={resolvedSidePanelOpen ? 0 : -1}
                title="Geser kiri/kanan untuk ubah lebar · Klik 2x untuk reset"
                onPointerDown={handleResizeStart}
                onDoubleClick={handleResizeReset}
                onKeyDown={handleResizeKeyDown}
                className={`m3-side-panel-handle ${
                  isResizingPanel ? "m3-side-panel-handle--active" : ""
                }`}
              >
                <span className="m3-side-panel-grip" aria-hidden="true" />
              </div>
              {resolvedSidePanel}
            </div>
          </aside>
        </>
      ) : null}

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
