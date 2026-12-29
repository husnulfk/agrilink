"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Clock, MapPin, Minus, Plus, Sparkles } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useMarketplace } from "@/context/MarketplaceContext";
import { useTheme } from "@/context/ThemeContext";
import { formatRupiah } from "@/lib/api";
import { launchCartBallisticPill } from "@/lib/cartFlyAnimation";
import { calcSavePct, type MarketplaceProduct } from "@/lib/marketplace";
import { gradeLabel } from "@/components/StatusBadges";

interface ProductCardProps {
  product: MarketplaceProduct;
  selected?: boolean;
  aiRank?: number;
  aiHighlighted?: boolean;
  onHoverChange?: (hovering: boolean) => void;
  onSelect: (product: MarketplaceProduct) => void;
}

function InlineCartAction({ product }: { product: MarketplaceProduct }) {
  const { user } = useAuth();
  const { cart, addToCart, updateCartQty, removeCartItem } = useMarketplace();
  const { showSnack } = useTheme();
  const router = useRouter();

  const cartItem = user
    ? cart.find((c) =>
        product.stockId && c.stockId
          ? c.stockId === product.stockId
          : c.slug === product.slug
      )
    : undefined;

  const step = Math.max(5, product.minOrder || 10);

  if (cartItem) {
    return (
      <div
        className="m3-pill-stepper"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="m3-pill-step-btn"
          aria-label={`Kurangi ${product.name}`}
          onClick={() => {
            if (cartItem.kg - step < product.minOrder) {
              removeCartItem(cartItem.slug, cartItem.stockId);
              showSnack(`${product.short} dihapus dari keranjang`);
            } else {
              updateCartQty(cartItem.slug, -step, product.minOrder, cartItem.stockId);
            }
          }}
        >
          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
        <span className="font-display text-xs font-extrabold min-w-[40px] text-center num">
          {cartItem.kg}kg
        </span>
        <button
          type="button"
          className="m3-pill-step-btn"
          aria-label={`Tambah ${product.name}`}
          onClick={() => {
            if (product.stockKg > 0 && cartItem.kg + step > product.stockKg) {
              showSnack(`Stok maksimal ${product.short} adalah ${product.stockKg} kg`);
              return;
            }
            updateCartQty(cartItem.slug, step, product.minOrder, cartItem.stockId);
          }}
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      className="m3-add-squircle"
      aria-label={
        user
          ? `Tambah ${product.name} ke keranjang`
          : `Masuk untuk memesan ${product.name}`
      }
      onClick={(e) => {
        e.stopPropagation();
        if (!user) {
          router.push("/login");
          return;
        }
        if (user.role === "FARMER") {
          showSnack("Masuk dengan akun Pembeli untuk menambahkan ke keranjang");
          return;
        }
        const sourceEl = e.currentTarget;
        addToCart(product.slug, step, product.price, product.stockId);
        launchCartBallisticPill({
          sourceEl,
          imageSrc: product.img,
          label: `+${step} kg`,
          subLabel: product.short,
          onLand: () => {
            showSnack(
              `${product.name} (${step} kg) masuk keranjang`,
              "Lihat",
              () => router.push("/buyer/cart")
            );
          },
        });
      }}
    >
      <Plus className="w-5 h-5" aria-hidden="true" />
    </button>
  );
}

function shortGradeLabel(grade?: string): string {
  if (grade === "GRADE_B") return "Mutu B";
  if (grade === "GRADE_CURAH") return "Curah";
  return "Mutu A";
}

export function ProductCard({
  product,
  selected = false,
  aiRank,
  aiHighlighted = false,
  onHoverChange,
  onSelect,
}: ProductCardProps) {
  const save = calcSavePct(product);
  const harvestShort = product.harvestLabel.replace("Panen ", "");
  const shortOrigin = product.origin.split(",")[0].trim();

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onSelect(product)}
      onMouseEnter={() => onHoverChange?.(true)}
      onMouseLeave={() => onHoverChange?.(false)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(product);
        }
      }}
      className={`m3-prod-card ${selected ? "selected" : ""} text-left transition-all duration-200`}
      style={
        aiHighlighted
          ? {
              boxShadow:
                "0 0 0 2.5px var(--md-sys-color-primary), 0 14px 32px -10px color-mix(in srgb, var(--md-sys-color-primary) 50%, rgba(0, 0, 0, 0.35))",
              transform: "translateY(-4px) scale(1.015)",
            }
          : aiRank
          ? {
              boxShadow:
                "0 0 0 1.5px color-mix(in srgb, var(--md-sys-color-primary) 48%, transparent)",
            }
          : undefined
      }
    >
      <div
        className="relative aspect-[16/10] rounded-[16px] overflow-hidden"
        style={{ backgroundColor: "var(--md-sys-color-surface-container-highest)" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- local static & farmer compressed photos */}
        <img
          src={product.img}
          alt={product.name}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover block"
        />

        {save > 0 ? (
          <span className="pill-hemat absolute top-2.5 left-2.5">
            Hemat {save}%
          </span>
        ) : null}

        {aiRank ? (
          <span
            className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full font-display text-[11px] font-extrabold inline-flex items-center gap-1 shadow-sm"
            style={{
              backgroundColor:
                aiRank === 1
                  ? "var(--md-sys-color-primary)"
                  : "var(--md-sys-color-primary-container)",
              color:
                aiRank === 1
                  ? "var(--md-sys-color-on-primary)"
                  : "var(--md-sys-color-on-primary-container)",
            }}
          >
            <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Pilihan AI #{aiRank}</span>
          </span>
        ) : null}

        <span
          className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full font-display text-[11px] font-bold inline-flex items-center gap-1 text-white"
          style={{
            backgroundColor: "rgba(14, 22, 16, 0.76)",
            backdropFilter: "blur(6px)",
          }}
        >
          <Clock className="w-3 h-3" aria-hidden="true" />
          <span>{harvestShort}</span>
        </span>
      </div>

      <div className="px-2 pt-1 pb-1.5 flex-1 flex flex-col gap-2.5">
        {/* Zone 1: Title + Grade Pill + Farmer + Location/Stock */}
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display text-[15px] font-extrabold leading-snug m-0 line-clamp-1 min-w-0">
              {product.name}
            </h3>
            <span
              className="pill-mutu shrink-0"
              title={gradeLabel(product.qualityGrade)}
            >
              {shortGradeLabel(product.qualityGrade)}
            </span>
          </div>

          <div
            className="font-display text-xs font-bold truncate"
            style={{ color: "var(--md-sys-color-primary)" }}
          >
            {product.farmerName}
          </div>

          <div
            className="flex items-center justify-between gap-2 text-[11.5px] num"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            <span className="inline-flex items-center gap-1 min-w-0 truncate">
              <MapPin className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />
              <span className="truncate">
                {shortOrigin} ({product.distKm} km)
              </span>
            </span>
            <span className="shrink-0 font-medium">Stok {product.stockKg} kg</span>
          </div>
        </div>

        {/* Zone 2: Clean Divider + Price Footer */}
        <div
          className="flex items-baseline justify-between gap-2 mt-auto pt-2.5 num"
          style={{
            borderTop:
              "1px solid color-mix(in srgb, var(--md-sys-color-outline-variant) 40%, transparent)",
          }}
        >
          <div className="flex items-baseline flex-wrap gap-x-1.5 min-w-0">
            <span className="font-display text-[17px] font-extrabold leading-none">
              {formatRupiah(product.price)}
              <span
                className="text-[11.5px] font-medium ml-0.5"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                /kg
              </span>
            </span>
            {product.market > product.price ? (
              <span
                className="text-[11px] line-through"
                style={{ color: "var(--md-sys-color-outline)" }}
              >
                {formatRupiah(product.market)}
              </span>
            ) : null}
          </div>

          <span
            className="text-[11px] font-medium shrink-0"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Min. {product.minOrder} kg
          </span>
        </div>
      </div>
    </article>
  );
}

export function CompactHarvestCard({
  product,
  onSelect,
  className = "",
}: {
  product: MarketplaceProduct;
  onSelect: (product: MarketplaceProduct) => void;
  className?: string;
}) {
  const save = calcSavePct(product);
  const shortOrigin = product.origin.split(",")[0].trim();

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onSelect(product)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(product);
        }
      }}
      className={`m3-harvest-card text-left ${className}`}
    >
      <div
        className="relative w-[84px] h-[84px] sm:w-[88px] sm:h-[88px] rounded-[16px] overflow-hidden shrink-0 self-start sm:self-center"
        style={{ backgroundColor: "var(--md-sys-color-surface-container-highest)" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- compact harvest thumbnail */}
        <img
          src={product.img}
          alt={product.name}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover block"
        />
        {save > 0 ? (
          <span className="pill-hemat absolute top-1 left-1 px-1.5 py-0.5 text-[10px]">
            -{save}%
          </span>
        ) : null}
      </div>

      <div className="flex-1 min-w-0 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
        <div className="flex-1 min-w-0 flex flex-col gap-0.5 sm:gap-1">
          <div className="flex items-center justify-between sm:justify-start gap-1.5 min-w-0">
            <h3 className="font-display text-[14px] sm:text-[14.5px] font-extrabold truncate m-0 min-w-0">
              {product.name}
            </h3>
            <span
              className="pill-mutu shrink-0"
              title={gradeLabel(product.qualityGrade)}
            >
              {shortGradeLabel(product.qualityGrade)}
            </span>
          </div>
          <div
            className="text-xs truncate"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            <strong style={{ color: "var(--md-sys-color-primary)" }}>
              {product.farmerName}
            </strong>{" "}
            · {shortOrigin} ({product.distKm} km)
          </div>
          <div
            className="text-[11px] num"
            style={{ color: "var(--md-sys-color-on-surface-variant)" }}
          >
            Min. {product.minOrder} kg · Stok {product.stockKg} kg
          </div>
        </div>

        <div className="flex items-center justify-between sm:flex-col sm:items-end gap-2 sm:gap-1.5 shrink-0 num pt-1 sm:pt-0">
          <div className="flex items-baseline gap-1.5 sm:block sm:text-right">
            <div
              className="font-display text-[15px] sm:text-[15.5px] font-extrabold leading-tight"
              style={{ color: "var(--md-sys-color-primary)" }}
            >
              {formatRupiah(product.price)}
              <span
                className="text-[11px] font-medium"
                style={{ color: "var(--md-sys-color-on-surface-variant)" }}
              >
                /kg
              </span>
            </div>
            {product.market > product.price ? (
              <div
                className="text-[11px] line-through"
                style={{ color: "var(--md-sys-color-outline)" }}
              >
                {formatRupiah(product.market)}
              </div>
            ) : null}
          </div>
          <InlineCartAction product={product} />
        </div>
      </div>
    </article>
  );
}
