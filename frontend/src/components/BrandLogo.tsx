import React from "react";

interface BrandLogoProps {
  variant?: "full" | "light" | "mark" | "mark-white";
  sizeClass?: string;
  showTagline?: boolean;
}

export function BrandLogo({
  variant = "full",
  sizeClass = "h-9 w-9",
  showTagline = false,
}: BrandLogoProps) {
  const mark = (
    <svg
      viewBox="0 0 64 64"
      className={`${sizeClass} m3-brand-wrap overflow-visible`}
      fill="none"
      aria-hidden={variant === "full" || variant === "light"}
      aria-label={
        variant === "mark" || variant === "mark-white" ? "AgriLink" : undefined
      }
    >
      {/* Top-Left: Deep Forest Green Leaf */}
      <path
        className="m3-logo-leaf"
        d="M6 29C6 15 16 6 29 6C29 19 20 29 6 29Z"
        fill="#165B33"
      />
      {/* Top-Right: Tomato Red Circle + Tiny Green Leaf */}
      <g className="m3-logo-tomato">
        <circle cx="47" cy="19" r="11" fill="#E04832" />
        <path
          d="M47 8C47 5.2 49.4 3.5 52.5 3.5C52.2 6.3 50.1 8 47 8Z"
          fill="#165B33"
        />
      </g>
      {/* Bottom-Left: Harvest Amber Stacked Semicircles */}
      <g className="m3-logo-arcs">
        <path d="M6 46C6 39.4 11.4 34 18 34C24.6 34 30 39.4 30 46H6Z" fill="#F5B335" />
        <path d="M6 59C6 52.4 11.4 47 18 47C24.6 47 30 52.4 30 59H6Z" fill="#F5B335" />
      </g>
      {/* Bottom-Right: Fresh Lime Rounded Square + Bold Up-Right Arrow */}
      <g className="m3-logo-box">
        <rect x="34" y="34" width="25" height="25" rx="6.5" fill="#B4DF6A" />
        <path
          className="m3-logo-arrow"
          d="M41.5 51.5L51.5 41.5M51.5 41.5H43.5M51.5 41.5V49.5"
          stroke="#141D17"
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );

  if (variant === "mark" || variant === "mark-white") return mark;

  const isLight = variant === "light";

  return (
    <div className="m3-brand-wrap inline-flex items-center gap-2.5 select-none">
      {mark}
      <div className="flex flex-col justify-center text-left">
        <div
          className="font-display text-[20px] font-extrabold leading-none tracking-[-0.03em]"
          style={{
            color: isLight ? "#FFFFFF" : "var(--md-sys-color-on-surface)",
          }}
        >
          agrilink
        </div>
        {showTagline ? (
          <div
            className="text-[11px] font-medium leading-tight mt-1"
            style={{
              color: isLight
                ? "rgba(255,255,255,0.82)"
                : "var(--md-sys-color-on-surface-variant)",
            }}
          >
            Pasar hasil tani untuk bisnis
          </div>
        ) : null}
      </div>
    </div>
  );
}
