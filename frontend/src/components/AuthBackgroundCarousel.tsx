"use client";

import React, { useEffect, useState } from "react";

const BG_SLIDES = [
  {
    src: "/images/auth/login-bg-1.webp",
    alt: "Petani merawat padi di lahan pertanian Jawa Barat",
    pos: "center 32%",
  },
  {
    src: "/images/auth/login-bg-2.webp",
    alt: "Panen cabai bersama petani Jawa Barat",
    pos: "center 24%",
  },
  {
    src: "/images/auth/login-bg-3.webp",
    alt: "Penanaman bibit padi bersama di sawah Jawa Barat",
    pos: "center 22%",
  },
  {
    src: "/images/auth/login-bg-4.webp",
    alt: "Koperasi Desa Kelurahan Merah Putih di tengah sawah",
    pos: "center 45%",
  },
  {
    src: "/images/auth/login-bg-5.webp",
    alt: "Panggung pertanian terasering Jawa Barat",
    pos: "center 26%",
  },
];

export function AuthBackgroundCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % BG_SLIDES.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <>
      <div
        className="fixed inset-0 z-0 overflow-hidden pointer-events-none select-none"
        aria-hidden="true"
      >
        {BG_SLIDES.map((slide, idx) => {
          const isActive = idx === activeIndex;
          return (
            /* eslint-disable-next-line @next/next/no-img-element -- full-bleed auth background slideshow */
            <img
              key={slide.src}
              src={slide.src}
              alt={slide.alt}
              loading={idx === 0 ? "eager" : "lazy"}
              decoding="async"
              className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-[1200ms] ease-out ${
                isActive ? "opacity-100 m3-kenburns" : "opacity-0"
              }`}
              style={{ objectPosition: slide.pos }}
            />
          );
        })}

        {/* Atmospheric deep forest scrim for high-contrast floating auth card */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 50% 42%, rgba(10, 22, 14, 0.42) 0%, rgba(10, 20, 14, 0.78) 100%)",
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(10, 20, 14, 0.56) 0%, rgba(10, 20, 14, 0.28) 45%, rgba(10, 20, 14, 0.68) 100%)",
          }}
        />
      </div>

      {/* Expressive slide indicator pills */}
      <div
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-full"
        style={{
          backgroundColor: "rgba(12, 22, 16, 0.46)",
          backdropFilter: "blur(10px)",
        }}
        role="tablist"
        aria-label="Latar belakang halaman masuk"
      >
        {BG_SLIDES.map((slide, idx) => {
          const active = idx === activeIndex;
          return (
            <button
              key={slide.src}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={`Latar belakang ${idx + 1}`}
              onClick={() => setActiveIndex(idx)}
              className="h-2 rounded-full border-none p-0 cursor-pointer transition-all duration-300"
              style={{
                width: active ? 24 : 8,
                backgroundColor: active ? "#B4DF6A" : "rgba(255, 255, 255, 0.45)",
                transitionTimingFunction: "var(--md-spring-bouncy)",
              }}
            />
          );
        })}
      </div>
    </>
  );
}
