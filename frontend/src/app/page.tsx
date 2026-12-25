"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Info,
  Store,
  X,
} from "lucide-react";
import AccordionGallery, {
  type AccordionGalleryItem,
} from "@/components/AccordionGallery";
import { AppShell } from "@/components/AppShell";
import { CountUp } from "@/components/CountUp";
import { CompactHarvestCard, ProductCard } from "@/components/ProductCard";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { formatRupiah } from "@/lib/api";
import {
  JABAR_CATEGORIES,
  calcSavePct,
  type CategoryMeta,
  type MarketplaceProduct,
} from "@/lib/marketplace";
import { useDialogFocusTrap } from "@/lib/useDialogFocusTrap";

function pickRandomCategories(
  list: CategoryMeta[],
  count = 5
): CategoryMeta[] {
  const pool = [...list];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

/**
 * Picks a diverse set of recommended listings prioritizing distinct
 * commodities first, ranked by savings vs market and distance.
 */
function pickDiverseProducts(
  list: MarketplaceProduct[],
  limit = 6
): MarketplaceProduct[] {
  if (list.length <= limit) return list;

  const scored = [...list].sort((a, b) => {
    const scoreA =
      calcSavePct(a) * 2 - a.distKm * 0.6 + (a.harvestKey === "TODAY" ? 8 : 0);
    const scoreB =
      calcSavePct(b) * 2 - b.distKm * 0.6 + (b.harvestKey === "TODAY" ? 8 : 0);
    return scoreB - scoreA;
  });

  const picked: MarketplaceProduct[] = [];
  const seenKeys = new Set<string>();
  const seenSlugs = new Set<string>();

  for (const item of scored) {
    if (picked.length >= limit) break;
    if (!seenSlugs.has(item.slug)) {
      seenSlugs.add(item.slug);
      seenKeys.add(item.stockId || item.slug);
      picked.push(item);
    }
  }

  for (const item of scored) {
    if (picked.length >= limit) break;
    const key = item.stockId || item.slug;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      picked.push(item);
    }
  }

  return picked;
}

export default function LandingPage() {
  const { user } = useAuth();
  const { products, loadingCatalog } = useMarketplace();
  const router = useRouter();

  const recCarouselRef = useRef<HTMLDivElement | null>(null);
  const [activeTicker, setActiveTicker] = useState<MarketplaceProduct | null>(
    null
  );
  const [priceInfoOpen, setPriceInfoOpen] = useState(false);
  const [featuredCategories, setFeaturedCategories] = useState<CategoryMeta[]>(
    () => JABAR_CATEGORIES.slice(0, 5)
  );
  const [isMobileView, setIsMobileView] = useState(false);

  useEffect(() => {
    let active = true;
    const mq =
      typeof window !== "undefined" && window.matchMedia
        ? window.matchMedia("(max-width: 639px)")
        : null;
    Promise.resolve().then(() => {
      if (!active) return;
      setFeaturedCategories(pickRandomCategories(JABAR_CATEGORIES, 5));
      if (mq) setIsMobileView(mq.matches);
    });
    if (!mq) return () => { active = false; };
    const onChange = (e: MediaQueryListEvent) => setIsMobileView(e.matches);
    mq.addEventListener("change", onChange);
    return () => {
      active = false;
      mq.removeEventListener("change", onChange);
    };
  }, []);

  const tickerModalRef = useDialogFocusTrap(Boolean(activeTicker), () =>
    setActiveTicker(null)
  );
  const infoModalRef = useDialogFocusTrap(priceInfoOpen, () =>
    setPriceInfoOpen(false)
  );

  // 5 Tonal Price Ticker Cards matching the 5 featured categories in Jelajah Kategori
  const priceTickers = useMemo(() => {
    const bySlug = new Map<string, MarketplaceProduct>();
    for (const p of products) {
      const ex = bySlug.get(p.slug);
      if (!ex || p.price < ex.price) {
        bySlug.set(p.slug, p);
      }
    }
    const distinct = Array.from(bySlug.values());
    const picked: MarketplaceProduct[] = [];
    const usedSlugs = new Set<string>();
    for (const cat of featuredCategories) {
      const hit = distinct.find((p) => p.cat === cat.code && !usedSlugs.has(p.slug));
      if (hit) {
        picked.push(hit);
        usedSlugs.add(hit.slug);
      }
    }
    for (const p of distinct) {
      if (picked.length >= 5) break;
      if (!usedSlugs.has(p.slug)) {
        picked.push(p);
        usedSlugs.add(p.slug);
      }
    }
    return picked.slice(0, 5);
  }, [featuredCategories, products]);

  // 5 Random Visual Category Items for AccordionGallery on every Beranda load
  const categoryGalleryItems = useMemo<AccordionGalleryItem[]>(() => {
    return featuredCategories.map((meta) => {
      const count = products.filter((p) => p.cat === meta.code).length;
      return {
        image: meta.img,
        label: meta.label,
        badge: `${count} stok tersedia · ${meta.subsector}`,
        link: `/buyer?cat=${meta.code}`,
        alt: `${meta.label} — ${meta.sentra}`,
      };
    });
  }, [featuredCategories, products]);

  const recommendedProducts = useMemo(
    () => pickDiverseProducts(products, 6),
    [products]
  );

  const freshTodayProducts = useMemo(() => {
    const todayOnly = products.filter((p) => p.harvestKey === "TODAY");
    return todayOnly.slice(0, 6);
  }, [products]);

  const openProductDetail = (product: MarketplaceProduct) => {
    const qs = new URLSearchParams({
      commodity: product.slug,
      view: "detail",
    });
    if (product.stockId) qs.set("stockId", product.stockId);
    router.push(`/buyer?${qs.toString()}`);
  };

  const scrollRec = (dx: number) => {
    recCarouselRef.current?.scrollBy({ left: dx, behavior: "smooth" });
  };

  return (
    <AppShell requiredRole="PUBLIC" showTopBar={true}>
      {/* 1. EDITORIAL HERO CARD */}
      <article
        className="relative rounded-[28px] overflow-hidden min-h-[224px] sm:min-h-[240px] flex items-center"
        style={{ backgroundColor: "#123620" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- full-bleed hero image */}
        <img
          src="/images/hero-lembang.webp"
          alt="Terasering pertanian Jawa Barat"
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(104deg, rgba(8, 28, 15, 0.94) 0%, rgba(12, 42, 22, 0.80) 56%, rgba(12, 42, 22, 0.34) 100%)",
          }}
        />
        <div className="relative z-[2] w-full p-5 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-5 sm:gap-6 text-white">
          <div className="max-w-[580px]">
            <h1 className="text-[22px] sm:text-[34px] font-extrabold leading-[1.22] m-0 mb-2.5 sm:mb-3.5">
              Belanja hasil panen langsung dari petani Jawa Barat
            </h1>
            <p className="text-[13.5px] sm:text-[15px] leading-[1.58] m-0 max-w-[54ch] text-white/90">
              Harga transparan sesuai acuan Bapanas dan SILINDA Jabar. Stok petani terdekat digabung otomatis dan tagihan mengikuti timbangan barang tiba.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 w-full sm:w-auto shrink-0">
            <Link
              href="/categories"
              className="m3-btn m3-btn-lg m3-btn-primary-tonal w-full sm:w-auto"
            >
              <Store className="w-4 h-4" aria-hidden="true" />
              <span>Jelajahi Katalog</span>
            </Link>
            <Link
              href="/prices"
              className="m3-btn m3-btn-lg text-white w-full sm:w-auto"
              style={{
                backgroundColor: "rgba(255, 255, 255, 0.16)",
                backdropFilter: "blur(8px)",
              }}
            >
              <span>Lihat Acuan Harga</span>
            </Link>
          </div>
        </div>
      </article>

      {/* Farmer Quick Action Strip */}
      {user?.role === "FARMER" ? (
        <section className="flex flex-wrap items-center justify-between gap-2.5">
          <span
            className="text-sm"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Masuk sebagai Petani ({user.name})
          </span>
          <Link
            href="/farmer"
            className="m3-btn m3-btn-sm m3-btn-primary-tonal"
          >
            Buka Beranda Kebun
          </Link>
        </section>
      ) : null}

      {/* 2. ACUAN HARGA PETANI HARI INI (5 Tonal Ticker Cards) */}
      <section id="tickerSection" aria-label="Acuan Harga Petani Hari Ini">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="m3-section-title min-w-0">
            Acuan Harga Petani Hari Ini
          </h2>
          <button
            type="button"
            onClick={() => setPriceInfoOpen(true)}
            className="m3-btn m3-btn-text m3-btn-sm font-semibold shrink-0"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            <Info className="w-4 h-4" aria-hidden="true" />
            <span className="sm:hidden">Info</span>
            <span className="hidden sm:inline">Sumber Open Data Jabar (Bapanas &amp; SILINDA)</span>
          </button>
        </div>

        <div className="m3-stagger flex gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory md:grid md:grid-cols-3 lg:grid-cols-5 md:overflow-visible">
          {priceTickers.map((t, idx) => {
            const save = calcSavePct(t);
            return (
              <button
                key={`ticker-${t.slug}`}
                type="button"
                onClick={() => setActiveTicker(t)}
                className="m3-ticker-card shrink-0 w-[160px] md:w-auto snap-start"
              >
                <span
                  className="font-display text-[13px] font-bold truncate"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
                  {t.short}
                </span>
                <div className="num">
                  <CountUp
                    value={t.price}
                    mode="currency"
                    duration={0.85}
                    delay={idx * 0.06}
                    className="font-display text-[18px] font-extrabold"
                  />
                  <span
                    className="text-[11.5px] font-medium ml-0.5"
                    style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                  >
                    /kg
                  </span>
                </div>
                {save > 0 ? (
                  <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                    <span className="pill-hemat">
                      <CountUp
                        value={save}
                        mode="percent"
                        prefix="Hemat "
                        duration={0.75}
                        delay={idx * 0.06 + 0.08}
                      />
                    </span>
                    <span
                      className="text-[11px]"
                      style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                    >
                      dari pasar
                    </span>
                  </div>
                ) : null}
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. JELAJAH KATEGORI (5 Random Categories with GSAP AccordionGallery) */}
      <section aria-label="Jelajah Kategori">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="m3-section-title">
            Jelajah Kategori
          </h2>
          <Link href="/categories" className="m3-btn m3-btn-text m3-btn-sm shrink-0">
            Semua Komoditas
          </Link>
        </div>

        <AccordionGallery
          items={categoryGalleryItems}
          defaultIndex={2}
          accentColor="var(--md-sys-color-primary)"
          overlayColor="#091C11"
          textColor="#ffffff"
          height={isMobileView ? 216 : 320}
          gap={isMobileView ? 6 : 10}
          radius={isMobileView ? 18 : 22}
          expandRatio={isMobileView ? 0.62 : 0.52}
          orientation="horizontal"
          duration={0.55}
          ease="power3.out"
          parallax={isMobileView ? 0.35 : 0.5}
          tilt={isMobileView ? 0 : 6}
          stagger={0.06}
          trigger={isMobileView ? "click" : "hover"}
          showLabels={true}
          grayscale={true}
        />
      </section>

      {/* 4. REKOMENDASI UNTUK DAPUR ANDA (Tonal Filled Carousel + Morphing Steppers) */}
      <section aria-label="Rekomendasi untuk Dapur Anda">
        <div className="mb-3 space-y-0.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="m3-section-title min-w-0">
              Rekomendasi buat Dapur Kamu
            </h2>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => scrollRec(-300)}
                aria-label="Geser rekomendasi ke kiri"
                className="hidden sm:inline-flex android-icon-btn"
                style={{
                  backgroundColor: "var(--md-sys-color-surface-container-low)",
                }}
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollRec(300)}
                aria-label="Geser rekomendasi ke kanan"
                className="hidden sm:inline-flex android-icon-btn"
                style={{
                  backgroundColor: "var(--md-sys-color-surface-container-low)",
                }}
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
              <Link
                href="/buyer?sort=NEAREST"
                className="m3-btn m3-btn-text m3-btn-sm shrink-0"
              >
                Lihat Semua
              </Link>
            </div>
          </div>
          <p className="m3-page-subtitle hidden sm:block">
            Pilihan panen terdekat yang paling hemat buat kamu
          </p>
        </div>

        {loadingCatalog && products.length === 0 ? (
          <div
            className="flex gap-3 sm:gap-3.5 overflow-x-auto no-scrollbar pb-1.5"
            aria-busy="true"
          >
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="w-[232px] sm:w-[248px] lg:w-[calc((100%-42px)/4)] h-72 shrink-0 rounded-[24px] animate-pulse"
                style={{
                  backgroundColor: "var(--md-sys-color-surface-container-low)",
                }}
              />
            ))}
          </div>
        ) : (
          <div
            ref={recCarouselRef}
            className="flex gap-3 sm:gap-3.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1.5"
          >
            {recommendedProducts.map((p) => (
              <div
                key={`rec-${p.stockId || p.slug}`}
                className="flex-none w-[232px] sm:w-[248px] lg:w-[calc((100%-42px)/4)] snap-start flex [&>*]:w-full"
              >
                <ProductCard product={p} onSelect={openProductDetail} />
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 5. PANEN SEGAR HARI INI (Android 16 Compact Horizontal Cards) */}
      {freshTodayProducts.length > 0 ? (
        <section aria-label="Panen Segar Hari Ini">
          <div className="mb-3 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="m3-section-title min-w-0">
                Panen Segar Hari Ini
              </h2>
              <Link
                href="/buyer?harvest=TODAY"
                className="m3-btn m3-btn-text m3-btn-sm shrink-0"
              >
                Lihat Semua
              </Link>
            </div>
            <p className="m3-page-subtitle hidden sm:block">
              Baru dipetik subuh, siap kirim langsung ke dapur kamu
            </p>
          </div>

          <div className="m3-stagger grid grid-cols-1 md:grid-cols-2 gap-0.5 md:gap-3">
            {freshTodayProducts.map((p, idx) => {
              const isFirst = idx === 0;
              const isLast = idx === freshTodayProducts.length - 1;
              const mobileCorners = `${
                isFirst ? "rounded-t-[24px]" : "rounded-t-[8px]"
              } ${
                isLast ? "rounded-b-[24px]" : "rounded-b-[8px]"
              } md:rounded-[22px]`;
              return (
                <CompactHarvestCard
                  key={`fresh-${p.stockId || p.slug}`}
                  product={p}
                  onSelect={openProductDetail}
                  className={mobileCorners}
                />
              );
            })}
          </div>
        </section>
      ) : null}

      {/* MODAL BOTTOM SHEET: ACUAN HARGA DETAIL */}
      {activeTicker ? (
        <div
          className="m3-scrim-enter fixed inset-0 z-[60] flex items-end lg:items-center justify-center p-0 lg:p-4"
          style={{ backgroundColor: "var(--md-scrim)" }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveTicker(null);
          }}
        >
          <div
            ref={tickerModalRef}
            role="dialog"
            aria-modal="true"
            aria-label={`Acuan Harga ${activeTicker.short}`}
            className="m3-sheet-enter w-full max-w-[520px] rounded-t-[28px] lg:rounded-[28px] p-6 space-y-4"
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
              <h2 className="font-display text-xl font-extrabold m-0">
                Acuan Harga: {activeTicker.short}
              </h2>
              <button
                type="button"
                onClick={() => setActiveTicker(null)}
                aria-label="Tutup"
                className="android-icon-btn"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 num">
              <div
                className="rounded-[18px] p-3.5"
                style={{
                  backgroundColor: "var(--md-sys-color-primary-container)",
                  color: "var(--md-sys-color-on-primary-container)",
                }}
              >
                <div className="text-xs font-bold">Harga Petani Hari Ini</div>
                <div className="font-display text-xl sm:text-[22px] font-extrabold mt-0.5">
                  {formatRupiah(activeTicker.price)}/kg
                </div>
              </div>
              <div
                className="rounded-[18px] p-3.5"
                style={{
                  backgroundColor: "var(--md-sys-color-surface-container-low)",
                }}
              >
                <div
                  className="text-xs"
                  style={{ color: "var(--md-sys-color-on-surface-variant)" }}
                >
                  Harga Pasar Konsumen
                </div>
                <div className="font-display text-xl sm:text-[22px] font-extrabold line-through opacity-70 mt-0.5">
                  {formatRupiah(activeTicker.market)}/kg
                </div>
              </div>
            </div>

            <div
              className="rounded-[20px] p-3.5 space-y-2"
              style={{
                backgroundColor: "var(--md-sys-color-surface-container-low)",
              }}
            >
              <div className="font-display text-xs font-bold">
                Grafik Mini 7 Hari (Bapanas &amp; SILINDA Jabar)
              </div>
              <div className="grid grid-cols-7 gap-1.5 items-end h-[72px]">
                {[88, 91, 90, 94, 96, 98, 100].map((h, i) => (
                  <div
                    key={i}
                    className="m3-bar-grow rounded-t-[8px] rounded-b-[4px]"
                    style={{
                      height: `${h}%`,
                      animationDelay: `${i * 55}ms`,
                      backgroundColor:
                        i === 6
                          ? "var(--md-sys-color-primary)"
                          : "var(--md-sys-color-surface-container-highest)",
                    }}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const target = activeTicker;
                setActiveTicker(null);
                openProductDetail(target);
              }}
              className="m3-btn m3-btn-filled w-full"
            >
              Lihat Stok Tersedia
            </button>
          </div>
        </div>
      ) : null}

      {/* MODAL BOTTOM SHEET: SUMBER ACUAN HARGA */}
      {priceInfoOpen ? (
        <div
          className="m3-scrim-enter fixed inset-0 z-[60] flex items-end lg:items-center justify-center p-0 lg:p-4"
          style={{ backgroundColor: "var(--md-scrim)" }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setPriceInfoOpen(false);
          }}
        >
          <div
            ref={infoModalRef}
            role="dialog"
            aria-modal="true"
            aria-label="Sumber Acuan Harga Resmi"
            className="m3-sheet-enter w-full max-w-[520px] rounded-t-[28px] lg:rounded-[28px] p-6 space-y-4"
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
            <h2 className="font-display text-xl font-extrabold m-0">
              Sumber Acuan Harga Resmi
            </h2>
            <p
              className="text-sm leading-relaxed m-0"
              style={{ color: "var(--md-sys-color-on-surface-variant)" }}
            >
              Harga acuan harian AgriLink JABAR disinkronkan dari Open Data Jabar (Bapanas &amp; SILINDA) untuk menjaga transparansi antara petani Jawa Barat dan dapur usaha.
            </p>
            <button
              type="button"
              onClick={() => setPriceInfoOpen(false)}
              className="m3-btn m3-btn-filled w-full"
            >
              Mengerti
            </button>
          </div>
        </div>
      ) : null}
    </AppShell>
  );
}
