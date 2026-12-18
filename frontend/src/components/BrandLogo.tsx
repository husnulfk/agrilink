import React from "react";

interface BrandLogoProps {
  variant?: "full" | "light" | "mark" | "mark-white";
  sizeClass?: string;
}

export function BrandLogo({
  variant = "full",
  sizeClass = "h-8",
}: BrandLogoProps) {
  if (variant === "mark-white") {
    return (
      <svg viewBox="0 0 64 64" className={sizeClass} fill="none" aria-label="AgriLink Jabar">
        <circle cx="32" cy="32" r="29" stroke="#FFFFFF" strokeWidth="2.5" fill="rgba(18,43,29,0.45)" />
        <path d="M21 25C21 18.4 26.4 13 33 13H36.5C43.1 13 48.5 18.4 48.5 25C48.5 31.6 43.1 37 36.5 37H34" stroke="#8AD465" strokeWidth="3.8" strokeLinecap="round" />
        <path d="M43 39C43 45.6 37.6 51 31 51H27.5C20.9 51 15.5 45.6 15.5 39C15.5 32.4 20.9 27 27.5 27H30" stroke="#FFFFFF" strokeWidth="3.8" strokeLinecap="round" />
        <path d="M32 42V22" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M32 29C32 22.5 37.2 18.5 42.5 19C42 24.5 38 29 32 29Z" fill="#8AD465" />
        <path d="M32 35C32 29.5 27.5 26 22.5 26.5C23 31.5 26.8 35 32 35Z" fill="#FFFFFF" />
      </svg>
    );
  }

  const isLight = variant === "light";
  const txtColor = isLight ? "#FFFFFF" : "#14281D";
  const accentColor = isLight ? "#9CE07D" : "#4E9435";
  const badgeBg = isLight ? "#1B402A" : "#122B1D";

  const mark = (
    <svg viewBox="0 0 64 64" className={sizeClass} fill="none" aria-hidden="true">
      <rect x="2" y="2" width="60" height="60" rx="18" fill={badgeBg} />
      <path d="M21 25C21 18.4 26.4 13 33 13H36.5C43.1 13 48.5 18.4 48.5 25C48.5 31.6 43.1 37 36.5 37H34" stroke="#7EC95B" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M43 39C43 45.6 37.6 51 31 51H27.5C20.9 51 15.5 45.6 15.5 39C15.5 32.4 20.9 27 27.5 27H30" stroke="#E4F5DE" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M32 42V22" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
      <path d="M32 29C32 22.5 37.2 18.5 42.5 19C42 24.5 38 29 32 29Z" fill="#7EC95B" />
      <path d="M32 35C32 29.5 27.5 26 22.5 26.5C23 31.5 26.8 35 32 35Z" fill="#BCE8A5" />
    </svg>
  );

  if (variant === "mark") return mark;

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      {mark}
      <div className="flex flex-col justify-center text-left">
        <div
          className="text-[17px] font-bold leading-[1.18] tracking-[-0.025em]"
          style={{ color: txtColor }}
        >
          Agri<span style={{ color: accentColor }}>Link</span>
        </div>
        <div
          className="text-[9.5px] font-bold leading-none tracking-[0.26em] uppercase mt-[3px]"
          style={{ color: isLight ? "rgba(255,255,255,0.72)" : "#5B6E62" }}
        >
          JABAR
        </div>
      </div>
    </div>
  );
}