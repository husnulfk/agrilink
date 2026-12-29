"use client";

import React from "react";
import Link from "next/link";
import { Bell, Menu, Moon, Plus, Settings, Sun, type LucideIcon } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import type { User } from "@/types/api";

export interface NavTabItem {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  badge: number;
  badgeTone: "primary" | "tertiary";
}

interface DesktopRailProps {
  homeHref: string;
  isFarmerShell: boolean;
  railExpanded: boolean;
  toggleRailExpanded: () => void;
  railTabs: NavTabItem[];
  railNavRef: React.RefObject<HTMLElement | null>;
  railIndicatorRef: React.RefObject<HTMLSpanElement | null>;
  isActive: (href: string, exact?: boolean) => boolean;
  user: User | null;
  unreadCount: number;
  notifOpen: boolean;
  onToggleNotif: () => void;
  dark: boolean;
  toggleDark: () => void;
}

const badgeCls = (tone: "primary" | "tertiary") =>
  tone === "tertiary"
    ? "bg-[var(--md-sys-color-tertiary)] text-[var(--md-sys-color-on-tertiary)]"
    : "bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]";

export function DesktopRail({
  homeHref,
  isFarmerShell,
  railExpanded,
  toggleRailExpanded,
  railTabs,
  railNavRef,
  railIndicatorRef,
  isActive,
  user,
  unreadCount,
  notifOpen,
  onToggleNotif,
  dark,
  toggleDark,
}: DesktopRailProps) {
  return (
    <aside
      aria-label="Navigasi Utama"
      className={`m3-rail-shell hidden lg:flex shrink-0 flex-col py-4 z-30 bg-[var(--md-sys-color-surface-container)] ${
        railExpanded ? "w-[244px] items-stretch px-4" : "w-[88px] items-center px-3"
      }`}
    >
      <div className={`flex items-center gap-2.5 mb-3.5 min-h-[44px] ${railExpanded ? "justify-start" : "justify-center"}`}>
        <button
          type="button"
          onClick={toggleRailExpanded}
          className="android-icon-btn"
          aria-label={railExpanded ? "Ciutkan menu" : "Perluas menu"}
          aria-expanded={railExpanded}
          title={railExpanded ? "Ciutkan menu" : "Perluas menu"}
        >
          {railExpanded ? <Menu className="w-5 h-5" aria-hidden="true" /> : <BrandLogo variant="mark" sizeClass="w-8 h-8" />}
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

      <nav ref={railNavRef} className="relative flex flex-col gap-1.5 w-full flex-1 m3-nav-has-glide">
        <span ref={railIndicatorRef} aria-hidden="true" className="m3-glide-indicator opacity-0" />
        {railTabs.map((t) => {
          const active = isActive(t.href, t.exact);
          const Icon = t.icon;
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
                <Icon className="w-5 h-5 shrink-0" strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
                <span className="truncate flex-1">{t.label}</span>
                {t.badge > 0 ? (
                  <span
                    data-cart-badge={isCartTab ? "true" : undefined}
                    className={`min-w-[20px] h-5 px-1.5 rounded-full text-xs font-bold leading-none whitespace-nowrap num flex items-center justify-center ${badgeCls(t.badgeTone)}`}
                  >
                    {t.badge}
                  </span>
                ) : null}
              </Link>
            );
          }

          return (
            <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={`m3-nav-btn ${active ? "active" : ""}`}>
              <span data-cart-target={isCartTab ? "sidebar" : undefined} className="m3-nav-pill">
                <Icon className="w-[22px] h-[22px]" strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
                {t.badge > 0 ? (
                  <span
                    data-cart-badge={isCartTab ? "true" : undefined}
                    className={`absolute top-0 right-1 min-w-[20px] h-5 px-1.5 rounded-full text-xs font-bold leading-none whitespace-nowrap num flex items-center justify-center ${badgeCls(t.badgeTone)}`}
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

      <div className={`flex flex-col gap-1 w-full pt-2 shrink-0 ${railExpanded ? "items-stretch" : "items-center"}`}>
        {user ? (
          <button
            type="button"
            onClick={onToggleNotif}
            aria-label={unreadCount > 0 ? `Notifikasi, ${unreadCount} belum dibaca` : "Notifikasi"}
            aria-expanded={notifOpen}
            className={railExpanded ? "m3-drawer-btn" : "android-icon-btn"}
            title="Notifikasi"
          >
            <Bell className="w-5 h-5 shrink-0" aria-hidden="true" />
            {railExpanded ? <span className="truncate flex-1">Notifikasi</span> : null}
            {unreadCount > 0 ? (
              <span
                className={`${railExpanded ? "" : "absolute top-1 right-1"} min-w-[20px] h-5 px-1.5 rounded-full text-xs font-bold leading-none whitespace-nowrap num flex items-center justify-center bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)]`}
              >
                {unreadCount}
              </span>
            ) : null}
          </button>
        ) : null}

        <Link
          href="/profile"
          className={railExpanded ? `m3-drawer-btn ${isActive("/profile") ? "active" : ""}` : "android-icon-btn"}
          title={user ? "Pengaturan Akun" : "Pengaturan"}
          aria-label={user ? "Pengaturan Akun" : "Pengaturan"}
        >
          <Settings className="w-5 h-5 shrink-0" aria-hidden="true" />
          {railExpanded ? <span className="truncate flex-1">{user ? "Akun" : "Pengaturan"}</span> : null}
        </Link>

        <button
          type="button"
          onClick={toggleDark}
          className={railExpanded ? "m3-drawer-btn" : "android-icon-btn"}
          title={dark ? "Mode Terang" : "Mode Gelap"}
          aria-label={dark ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
        >
          {dark ? <Sun className="w-5 h-5 shrink-0" aria-hidden="true" /> : <Moon className="w-5 h-5 shrink-0" aria-hidden="true" />}
          {railExpanded ? <span className="truncate flex-1">{dark ? "Mode Terang" : "Mode Gelap"}</span> : null}
        </button>
      </div>
    </aside>
  );
}

interface MobileBottomNavProps {
  mobileTabs: NavTabItem[];
  mobileNavRef: React.RefObject<HTMLDivElement | null>;
  mobileIndicatorRef: React.RefObject<HTMLSpanElement | null>;
  isActive: (href: string, exact?: boolean) => boolean;
}

export function MobileBottomNav({ mobileTabs, mobileNavRef, mobileIndicatorRef, isActive }: MobileBottomNavProps) {
  const colsCls = mobileTabs.length === 2 ? "grid-cols-2" : mobileTabs.length === 4 ? "grid-cols-4" : "grid-cols-5";

  return (
    <nav aria-label="Navigasi Ponsel" className="lg:hidden shrink-0 z-40 bg-[var(--md-sys-color-surface-container)]">
      <div
        ref={mobileNavRef}
        className={`relative m3-nav-has-glide grid ${colsCls} items-center min-h-[76px] max-w-lg mx-auto px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]`}
      >
        <span ref={mobileIndicatorRef} aria-hidden="true" className="m3-glide-indicator opacity-0" />
        {mobileTabs.map((t) => {
          const active = isActive(t.href, t.exact);
          const Icon = t.icon;
          const isCartTab = t.href === "/buyer/cart";
          return (
            <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined} className={`m3-nav-btn ${active ? "active" : ""}`}>
              <span data-cart-target={isCartTab ? "mobile" : undefined} className="m3-nav-pill w-16">
                <Icon className="w-[22px] h-[22px]" strokeWidth={active ? 2.4 : 1.9} aria-hidden="true" />
                {t.badge > 0 ? (
                  <span
                    data-cart-badge={isCartTab ? "true" : undefined}
                    className={`absolute top-0 right-2 min-w-[20px] h-5 px-1.5 rounded-full text-xs font-bold leading-none whitespace-nowrap num flex items-center justify-center ${badgeCls(t.badgeTone)}`}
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
  );
}
