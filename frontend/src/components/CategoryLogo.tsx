import React from "react";
import type { CommodityCategory } from "@/types/api";

const CATEGORY_SHAPES: Record<CommodityCategory, React.ReactNode> = {
  PANGAN: (
    <>
      <path d="M12 52C12 36 22 26 36 26C36 40 26 52 12 52Z" fill="#165B33" />
      <rect x="28" y="10" width="12" height="18" rx="6" fill="#F5B335" />
      <rect x="42" y="18" width="12" height="18" rx="6" fill="#F5B335" />
      <rect x="34" y="38" width="20" height="16" rx="6" fill="#B4DF6A" />
      <circle cx="44" cy="46" r="3.5" fill="#141D17" />
    </>
  ),
  PALAWIJA: (
    <>
      <rect x="21" y="10" width="22" height="36" rx="11" fill="#F5B335" />
      <circle cx="28" cy="21" r="2.5" fill="#141D17" />
      <circle cx="36" cy="21" r="2.5" fill="#141D17" />
      <circle cx="28" cy="30" r="2.5" fill="#141D17" />
      <circle cx="36" cy="30" r="2.5" fill="#141D17" />
      <path d="M10 54C10 40 18 32 32 32C32 46 22 54 10 54Z" fill="#165B33" />
      <path d="M54 54C42 54 32 46 32 32C46 32 54 40 54 54Z" fill="#B4DF6A" />
    </>
  ),
  CABAI: (
    <>
      <path d="M40 16C40 10 45 7 51 7C50 13 46 16 40 16Z" fill="#165B33" />
      <path d="M44 18C44 37 31 53 12 53C15 39 24 27 36 18H44Z" fill="#E04832" />
      <rect x="36" y="38" width="18" height="18" rx="6" fill="#B4DF6A" />
      <circle cx="45" cy="47" r="4" fill="#F5B335" />
    </>
  ),
  SAYUR_DAUN: (
    <>
      <path d="M8 36C8 18 20 8 36 8C36 26 24 36 8 36Z" fill="#165B33" />
      <path d="M56 36C40 36 28 26 28 8C44 8 56 18 56 36Z" fill="#B4DF6A" />
      <path d="M14 54C14 43 22 36 32 36C42 36 50 43 50 54H14Z" fill="#F5B335" />
      <circle cx="32" cy="47" r="4" fill="#165B33" />
    </>
  ),
  SAYUR: (
    <>
      <circle cx="24" cy="38" r="15" fill="#E04832" />
      <path d="M24 23C24 18 28 15 33 15C32 20 29 23 24 23Z" fill="#165B33" />
      <path d="M42 20H54L46 54H40L42 20Z" fill="#F5B335" />
      <rect x="40" y="10" width="14" height="8" rx="4" fill="#B4DF6A" />
    </>
  ),
  UMBI: (
    <>
      <path d="M32 10C38 10 42 14 42 20H22C22 14 26 10 32 10Z" fill="#B4DF6A" />
      <path d="M16 38C16 26 24 20 32 20C40 20 48 26 48 38C48 48 41 55 32 55C23 55 16 48 16 38Z" fill="#E04832" />
      <path d="M24 40C24 32 28 27 32 27C36 27 40 32 40 40C40 46 36 50 32 50C28 50 24 46 24 40Z" fill="#F5B335" />
      <rect x="29" y="6" width="6" height="8" rx="3" fill="#165B33" />
    </>
  ),
  REMPAH: (
    <>
      <rect x="10" y="30" width="24" height="22" rx="11" fill="#F5B335" />
      <rect x="28" y="22" width="24" height="22" rx="11" fill="#E04832" />
      <path d="M18 28C18 18 25 11 35 11C35 21 28 28 18 28Z" fill="#165B33" />
      <circle cx="44" cy="50" r="7" fill="#B4DF6A" />
    </>
  ),
  BUAH: (
    <>
      <path d="M12 46C16 54 32 56 44 46C52 38 54 24 50 14C44 26 32 38 12 46Z" fill="#F5B335" />
      <circle cx="24" cy="24" r="12" fill="#E04832" />
      <path d="M24 12C24 8 28 6 33 6C32 10 29 12 24 12Z" fill="#165B33" />
      <rect x="38" y="10" width="10" height="10" rx="4" fill="#B4DF6A" />
    </>
  ),
  BUAH_MUSIM: (
    <>
      <rect x="14" y="16" width="28" height="36" rx="14" fill="#F5B335" />
      <circle cx="42" cy="40" r="13" fill="#E04832" />
      <path d="M28 16C28 10 34 6 42 6C41 12 36 16 28 16Z" fill="#165B33" />
      <circle cx="42" cy="40" r="4.5" fill="#B4DF6A" />
    </>
  ),
  KOPI_TEH: (
    <>
      <rect x="10" y="14" width="22" height="36" rx="11" fill="#E04832" />
      <path d="M21 18V46" stroke="#141D17" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M36 32C36 18 45 10 56 10C56 24 47 32 36 32Z" fill="#165B33" />
      <rect x="36" y="36" width="18" height="18" rx="6" fill="#B4DF6A" />
      <circle cx="45" cy="45" r="4" fill="#F5B335" />
    </>
  ),
  KELAPA_GULA: (
    <>
      <circle cx="24" cy="38" r="15" fill="#165B33" />
      <circle cx="24" cy="38" r="8" fill="#F5B335" />
      <rect x="42" y="10" width="12" height="13" rx="4" fill="#B4DF6A" />
      <rect x="42" y="26" width="12" height="13" rx="4" fill="#B4DF6A" />
      <rect x="42" y="42" width="12" height="13" rx="4" fill="#E04832" />
    </>
  ),
  PERKEBUNAN: (
    <>
      <path d="M10 44C10 22 24 10 44 10C44 32 30 44 10 44Z" fill="#165B33" />
      <path d="M14 40L38 16" stroke="#B4DF6A" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="47" cy="45" r="10" fill="#F5B335" />
      <rect x="10" y="48" width="22" height="8" rx="4" fill="#E04832" />
    </>
  ),
};

export function CategoryLogo({ code }: { code: CommodityCategory }) {
  return (
    <svg viewBox="0 0 64 64" className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 overflow-visible" fill="none" aria-hidden="true">
      {CATEGORY_SHAPES[code]}
    </svg>
  );
}
