import React from "react";

interface BrandLogoProps {
  variant?: "full" | "light" | "mark" | "mark-white";
  sizeClass?: string;
}

export function BrandLogo({
  variant = "full",
  sizeClass = "h-10 w-10",
}: BrandLogoProps) {
  if (variant === "mark-white") {
    return (
      <svg viewBox="0 0 64 64" className={sizeClass} fill="none" aria-label="AgriLink Jabar">
        <circle cx="32" cy="32" r="29" stroke="#FFFFFF" strokeWidth="2.5" fill="rgba(13,41,20,0.6)" />
        <path d="M21 25C21 18.4 26.4 13 33 13H36.5C43.1 13 48.5 18.4 48.5 25C48.5 31.6 43.1 37 36.5 37H34" stroke="#86E076" strokeWidth="3.8" strokeLinecap="round" />
        <path d="M43 39C43 45.6 37.6 51 31 51H27.5C20.9 51 15.5 45.6 15.5 39C15.5 32.4 20.9 27 27.5 27H30" stroke="#FFFFFF" strokeWidth="3.8" strokeLinecap="round" />
        <path d="M32 42V22" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M32 29C32 22.5 37.2 18.5 42.5 19C42 24.5 38 29 32 29Z" fill="#86E076" />
        <path d="M32 35C32 29.5 27.5 26 22.5 26.5C23 31.5 26.8 35 32 35Z" fill="#FFFFFF" />
      </svg>
    );
  }

  const isLight = variant === "light";
  const txtColor = isLight ? "#FFFFFF" : "#112416";
  const accentColor = isLight ? "#86E076" : "#164E1C";
  const badgeBg = isLight ? "#1B4723" : "#0D2914";

  const mark = (
    <svg viewBox="0 0 64 64" className={sizeClass} fill="none" aria-hidden="true">
      <rect x="2" y="2" width="60" height="60" rx="16" fill={badgeBg} />
      <path d="M21 25C21 18.4 26.4 13 33 13H36.5C43.1 13 48.5 18.4 48.5 25C48.5 31.6 43.1 37 36.5 37H34" stroke="#86E076" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M43 39C43 45.6 37.6 51 31 51H27.5C20.9 51 15.5 45.6 15.5 39C15.5 32.4 20.9 27 27.5 27H30" stroke="#E4F6E0" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M32 42V22" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
      <path d="M32 29C32 22.5 37.2 18.5 42.5 19C42 24.5 38 29 32 29Z" fill="#86E076" />
      <path d="M32 35C32 29.5 27.5 26 22.5 26.5C23 31.5 26.8 35 32 35Z" fill="#C8F2C1" />
    </svg>
  );

  if (variant === "mark") return mark;

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      {mark}
      <div className="flex flex-col justify-center text-left">
        <div
          className="text-lg font-extrabold leading-tight tracking-[-0.02em]"
          style={{ color: txtColor }}
        >
          Agri<span style={{ color: accentColor }}>Link</span>
        </div>
        <div
          className="text-xs font-bold leading-none tracking-[0.18em] uppercase mt-0.5"
          style={{ color: isLight ? "#C8F2C1" : "#4F6153" }}
        >
          JABAR
        </div>
      </div>
    </div>
  );
}
