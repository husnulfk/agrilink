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
  KACANG_BIJI: (
    <>
      <ellipse cx="22" cy="24" rx="11" ry="14" transform="rotate(-24 22 24)" fill="#F5B335" />
      <ellipse cx="42" cy="38" rx="11" ry="14" transform="rotate(20 42 38)" fill="#E04832" />
      <circle cx="22" cy="46" r="8" fill="#165B33" />
      <circle cx="44" cy="18" r="6" fill="#B4DF6A" />
    </>
  ),
  BUMBU_DAUN: (
    <>
      <path d="M12 52L46 12" stroke="#165B33" strokeWidth="6" strokeLinecap="round" />
      <path d="M10 34C10 20 20 12 34 12C34 26 24 34 10 34Z" fill="#B4DF6A" />
      <path d="M54 50C38 50 30 42 30 28C46 28 54 36 54 50Z" fill="#165B33" />
      <circle cx="46" cy="20" r="5" fill="#F5B335" />
    </>
  ),
  JAMUR: (
    <>
      <path d="M10 34C10 18 20 10 32 10C44 10 54 18 54 34H10Z" fill="#F5B335" />
      <rect x="24" y="34" width="16" height="20" rx="7" fill="#B4DF6A" />
      <circle cx="23" cy="23" r="3.5" fill="#141D17" />
      <circle cx="39" cy="21" r="4" fill="#E04832" />
    </>
  ),
  DAGING_UNGGAS: (
    <>
      <rect x="10" y="18" width="38" height="28" rx="14" fill="#E04832" />
      <circle cx="24" cy="32" r="7" fill="#F5B335" />
      <circle cx="24" cy="32" r="3" fill="#141D17" />
      <path d="M40 16C48 16 54 22 54 30C46 30 40 24 40 16Z" fill="#B4DF6A" />
    </>
  ),
  TELUR_SUSU: (
    <>
      <path d="M22 14C29 14 34 24 34 36C34 46 29 52 22 52C15 52 10 46 10 36C10 24 15 14 22 14Z" fill="#F5B335" />
      <rect x="38" y="20" width="16" height="32" rx="6" fill="#B4DF6A" />
      <rect x="41" y="11" width="10" height="8" rx="3" fill="#165B33" />
      <circle cx="22" cy="37" r="5" fill="#E04832" />
    </>
  ),
  IKAN_TAWAR: (
    <>
      <path d="M12 32C18 18 36 16 48 32C36 48 18 46 12 32Z" fill="#165B33" />
      <path d="M46 32L56 20V44L46 32Z" fill="#B4DF6A" />
      <circle cx="23" cy="30" r="3.5" fill="#F5B335" />
      <circle cx="23" cy="30" r="1.5" fill="#141D17" />
    </>
  ),
  HASIL_LAUT: (
    <>
      <path d="M16 42C12 26 24 12 40 14C50 16 52 26 44 32C38 36 32 32 32 26" stroke="#E04832" strokeWidth="9" strokeLinecap="round" />
      <path d="M12 48C22 44 34 44 48 48" stroke="#165B33" strokeWidth="5" strokeLinecap="round" />
      <circle cx="44" cy="20" r="3" fill="#141D17" />
      <circle cx="22" cy="52" r="4" fill="#B4DF6A" />
    </>
  ),
  TAHU_TEMPE: (
    <>
      <rect x="10" y="14" width="24" height="24" rx="5" fill="#F5B335" />
      <rect x="30" y="26" width="24" height="24" rx="5" fill="#B4DF6A" />
      <circle cx="38" cy="34" r="2.2" fill="#141D17" />
      <circle cx="46" cy="38" r="2.2" fill="#141D17" />
      <circle cx="38" cy="43" r="2.2" fill="#141D17" />
      <path d="M38 12C46 12 52 16 54 22C46 22 40 18 38 12Z" fill="#165B33" />
    </>
  ),
  OLAHAN_DAPUR: (
    <>
      <path d="M12 32H52C52 44 43 52 32 52C21 52 12 44 12 32Z" fill="#165B33" />
      <rect x="16" y="18" width="32" height="12" rx="6" fill="#F5B335" />
      <circle cx="26" cy="14" r="5" fill="#E04832" />
      <circle cx="39" cy="14" r="4" fill="#B4DF6A" />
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
