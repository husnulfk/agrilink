import React from "react";

interface BrandLogoProps {
  variant?: "full" | "light" | "mark" | "mark-white";
  sizeClass?: string;
}

export function BrandLogo({
  variant = "full",
  sizeClass = "h-8 w-8",
}: BrandLogoProps) {
  const mark = (
    <svg
      viewBox="0 0 40 40"
      className={sizeClass}
      fill="none"
      aria-hidden={variant === "full" || variant === "light"}
      aria-label={variant === "mark" || variant === "mark-white" ? "AgriLink Jabar" : undefined}
    >
      <rect width="40" height="40" rx="12" fill="var(--m3-primary)" />
      <path
        d="M12 24C12 16 18 11 28 12C27 21 22 27 12 24Z"
        fill="var(--m3-primary-container)"
      />
      <path
        d="M12 28L23 17"
        stroke="var(--m3-on-primary)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );

  if (variant === "mark" || variant === "mark-white") return mark;

  const isLight = variant === "light";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      {mark}
      <div className="flex flex-col justify-center text-left">
        <div
          className="text-lg font-medium leading-tight tracking-tight"
          style={{ color: isLight ? "#FFFFFF" : "var(--m3-ink)" }}
        >
          Agri<span style={{ color: isLight ? "#C4EED0" : "var(--m3-primary)" }}>Link</span>
        </div>
        <div
          className="text-xs font-medium leading-none tracking-[0.14em] uppercase mt-0.5"
          style={{ color: isLight ? "rgba(255,255,255,0.8)" : "var(--m3-ink-muted)" }}
        >
          JABAR
        </div>
      </div>
    </div>
  );
}
