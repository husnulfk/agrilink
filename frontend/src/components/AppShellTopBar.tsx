"use client";

import React from "react";
import Link from "next/link";
import { Bell, LogIn, MapPin, Search, User as UserIcon, X } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { GlobalSearchBar } from "@/components/GlobalSearchBar";
import type { User } from "@/types/api";

interface ContextualSearch {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel?: string;
}

interface AppShellTopBarProps {
  scrolled: boolean;
  hasCenteredSearch: boolean;
  contextualSearch?: ContextualSearch;
  headerLeft?: React.ReactNode;
  topBarExtra?: React.ReactNode;
  showDockedSearchBar: boolean;
  shouldHideSidebar: boolean;
  homeHref: string;
  user: User | null;
  userAvatar: string | null;
  userLocLabel: string;
  unreadCount: number;
  isFarmerShell: boolean;
  pathname: string;
  onToggleNotif: () => void;
}

export function AppShellTopBar({
  scrolled,
  hasCenteredSearch,
  contextualSearch,
  headerLeft,
  topBarExtra,
  showDockedSearchBar,
  shouldHideSidebar,
  homeHref,
  user,
  userAvatar,
  userLocLabel,
  unreadCount,
  isFarmerShell,
  pathname,
  onToggleNotif,
}: AppShellTopBarProps) {
  return (
    <header
      className={`${
        hasCenteredSearch
          ? "flex items-center gap-2 md:grid md:grid-cols-[1fr_minmax(320px,540px)_1fr] md:gap-3"
          : "flex items-center gap-2"
      } px-3.5 sm:px-6 py-2.5 shrink-0 z-20 relative transition-colors duration-200 ${
        scrolled ? "bg-[var(--md-sys-color-surface-container-low)]" : "bg-[var(--md-sys-color-surface)]"
      }`}
    >
      {contextualSearch ? (
        <>
          <div className="hidden md:block" aria-hidden="true" />
          <div className="flex-1 md:w-full max-w-[540px] md:justify-self-center relative min-w-0">
            <form onSubmit={(e) => e.preventDefault()} role="search" className="m3-search-bar h-[46px] sm:h-[52px]">
              <Link href={homeHref} className="lg:hidden flex items-center shrink-0" aria-label="Beranda AgriLink">
                <BrandLogo variant="mark" sizeClass="w-7 h-7" />
              </Link>
              <Search className="hidden lg:block w-5 h-5 shrink-0" aria-hidden="true" />
              <input
                type="search"
                value={contextualSearch.value}
                onChange={(e) => contextualSearch.onChange(e.target.value)}
                placeholder={contextualSearch.placeholder}
                aria-label={contextualSearch.ariaLabel || contextualSearch.placeholder}
                className="bg-transparent border-none text-sm sm:text-[14.5px] flex-1 min-w-0 outline-none text-[var(--md-sys-color-on-surface)]"
              />
              {contextualSearch.value.trim() ? (
                <button
                  type="button"
                  onClick={() => contextualSearch.onChange("")}
                  aria-label="Hapus pencarian"
                  className="w-8 h-8 rounded-full border-none bg-transparent inline-flex items-center justify-center cursor-pointer shrink-0 text-[var(--md-sys-color-on-surface-variant)]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              ) : null}
            </form>
          </div>
        </>
      ) : headerLeft ? (
        <div className="flex items-center gap-2 min-w-0 flex-1">{headerLeft}</div>
      ) : showDockedSearchBar ? (
        <>
          <div className="hidden md:block" aria-hidden="true" />
          <GlobalSearchBar homeHref={homeHref} />
        </>
      ) : (
        <Link href={homeHref} className={`inline-flex items-center gap-2 no-underline ${shouldHideSidebar ? "" : "lg:hidden"}`}>
          <BrandLogo variant="full" sizeClass="w-8 h-8" />
        </Link>
      )}

      <div
        className={
          hasCenteredSearch
            ? "flex items-center gap-1.5 sm:gap-2 ml-auto md:ml-0 md:justify-self-end min-w-0 max-w-full shrink-0"
            : "flex items-center gap-1.5 sm:gap-2 ml-auto shrink-0"
        }
      >
        {topBarExtra}
        {!user ? (
          <Link href="/login" className="m3-btn m3-btn-filled m3-btn-sm">
            <LogIn className="w-4 h-4" aria-hidden="true" />
            <span>Masuk</span>
          </Link>
        ) : (
          <>
            <Link
              href="/profile"
              className="hidden md:inline-flex items-center gap-2 h-10 pl-2 pr-3.5 rounded-full no-underline font-display text-xs font-bold whitespace-nowrap transition-colors max-w-full min-w-0 bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)]"
            >
              {userAvatar ? (
                /* eslint-disable-next-line @next/next/no-img-element -- user avatar */
                <img src={userAvatar} alt={user.name} className="w-6 h-6 rounded-full object-cover shrink-0" />
              ) : (
                <MapPin className="w-4 h-4 ml-1 shrink-0 text-[var(--md-sys-color-primary)]" aria-hidden="true" />
              )}
              <span className="max-w-[220px] truncate">{userLocLabel}</span>
            </Link>

            <button
              type="button"
              onClick={onToggleNotif}
              className="lg:hidden android-icon-btn"
              aria-label={unreadCount > 0 ? `Notifikasi, ${unreadCount} belum dibaca` : "Notifikasi"}
            >
              <Bell className="w-5 h-5" aria-hidden="true" />
              {unreadCount > 0 ? (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold num flex items-center justify-center bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error)]">
                  {unreadCount}
                </span>
              ) : null}
            </button>

            {!isFarmerShell && pathname !== "/profile" ? (
              <Link href="/profile" className="lg:hidden android-icon-btn" aria-label="Pengaturan Akun">
                {userAvatar ? (
                  /* eslint-disable-next-line @next/next/no-img-element -- mobile user avatar */
                  <img src={userAvatar} alt={user.name} className="w-7 h-7 rounded-full object-cover" />
                ) : (
                  <UserIcon className="w-5 h-5" aria-hidden="true" />
                )}
              </Link>
            ) : null}
          </>
        )}
      </div>
    </header>
  );
}
