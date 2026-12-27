"use client";

import React, { useState } from "react";

export type AgriMascotMood =
  | "idle"
  | "thinking"
  | "jumping"
  | "happy"
  | "curious";

interface AgriMascotProps {
  mood?: AgriMascotMood;
  size?: number;
  className?: string;
  interactive?: boolean;
}

export function AgriMascot({
  mood = "idle",
  size = 32,
  className = "",
  interactive = false,
}: AgriMascotProps) {
  const [hovered, setHovered] = useState(false);

  const effectiveMood: AgriMascotMood =
    interactive && hovered && mood === "idle" ? "happy" : mood;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Maskot Asisten AI AgriLink"
      onMouseEnter={interactive ? () => setHovered(true) : undefined}
      onMouseLeave={interactive ? () => setHovered(false) : undefined}
      className={`agri-mascot agri-mascot--${effectiveMood} ${className}`}
      style={{
        overflow: "visible",
        display: "block",
      }}
    >
      {/* SPROUT LEAVES (independently animated left & right) */}
      <g className="agri-mascot__leaves">
        <path
          className="agri-mascot__leaf-left"
          d="M59 31 C53 14 37 6 27 8 C28 22 42 32 59 31 Z"
          fill="#13552D"
        />
        <path
          className="agri-mascot__leaf-right"
          d="M61 31 C67 14 83 6 93 8 C92 22 78 32 61 31 Z"
          fill="#13552D"
        />
      </g>

      {/* SIGNATURE LIME-GREEN SPROUT DROP BODY */}
      <path
        className="agri-mascot__body"
        d="M19 113 Q15 113 15 109 L15 72 C15 44 35.5 29 60 29 C84.5 29 105 44 105 72 C105 95 85 113 60 113 Z"
        fill="#B3DF64"
      />

      {/* SOFT TOP HIGHLIGHT FOR SUBTLE VOLUME */}
      <path
        d="M36 44 C44 36 55 34 66 36"
        stroke="#D8F49E"
        strokeWidth="4.5"
        strokeLinecap="round"
        opacity="0.55"
      />

      {/* ROSY BLUSH CHEEKS (visible on happy & jumping) */}
      <g className="agri-mascot__cheeks">
        <ellipse cx="32" cy="83" rx="7.5" ry="4.5" fill="#F08A6C" />
        <ellipse cx="88" cy="83" rx="7.5" ry="4.5" fill="#F08A6C" />
      </g>

      {/* EXPRESSIVE FACE GROUP */}
      <g className="agri-mascot__face">
        {effectiveMood === "happy" || effectiveMood === "jumping" ? (
          <>
            {/* Joyful arched ^ ^ eyes */}
            <path
              d="M36 73 Q44 62 52 73"
              stroke="#141D18"
              strokeWidth="6.5"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M68 73 Q76 62 84 73"
              stroke="#141D18"
              strokeWidth="6.5"
              strokeLinecap="round"
              fill="none"
            />
            {/* Big joyful smile */}
            {effectiveMood === "jumping" ? (
              <path
                d="M44 84 Q60 103 76 84 Z"
                fill="#141D18"
                stroke="#141D18"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
            ) : (
              <path
                d="M43 85 Q60 101 77 85"
                stroke="#141D18"
                strokeWidth="7"
                strokeLinecap="round"
                fill="none"
              />
            )}
          </>
        ) : effectiveMood === "thinking" ? (
          <>
            {/* Scanning thoughtful eyes looking up-sideways */}
            <g className="agri-mascot__eyes-think">
              <circle cx="44" cy="68" r="7" fill="#141D18" />
              <circle cx="46.5" cy="65.5" r="2.2" fill="#FFFFFF" opacity="0.85" />
              <ellipse cx="76" cy="67" rx="7" ry="5.5" fill="#141D18" />
              <circle cx="78" cy="65" r="2" fill="#FFFFFF" opacity="0.85" />
            </g>
            {/* Subtle inquisitive brow tilt on right eye */}
            <path
              d="M69 57 Q76 54 83 58"
              stroke="#13552D"
              strokeWidth="3.5"
              strokeLinecap="round"
              opacity="0.7"
            />
            {/* Contemplative small mouth */}
            <path
              d="M52 90 Q60 87 68 90"
              stroke="#141D18"
              strokeWidth="6"
              strokeLinecap="round"
              fill="none"
            />
          </>
        ) : effectiveMood === "curious" ? (
          <>
            {/* Wide sparkly curious eyes */}
            <g className="agri-mascot__eyes-idle">
              <circle cx="44" cy="70" r="8.2" fill="#141D18" />
              <circle cx="47" cy="67" r="2.6" fill="#FFFFFF" opacity="0.92" />
              <circle cx="76" cy="70" r="8.2" fill="#141D18" />
              <circle cx="79" cy="67" r="2.6" fill="#FFFFFF" opacity="0.92" />
            </g>
            {/* Curious tiny "o" mouth */}
            <ellipse
              cx="60"
              cy="91"
              rx="6.2"
              ry="7"
              fill="#141D18"
            />
          </>
        ) : (
          <>
            {/* Classic friendly idle eyes with natural blink + subtle glint */}
            <g className="agri-mascot__eyes-idle">
              <g className="agri-mascot__eye-blink">
                <circle cx="44" cy="71" r="7.5" fill="#141D18" />
                <circle cx="46.5" cy="68.5" r="2.1" fill="#FFFFFF" opacity="0.82" />
              </g>
              <g className="agri-mascot__eye-blink">
                <circle cx="76" cy="71" r="7.5" fill="#141D18" />
                <circle cx="78.5" cy="68.5" r="2.1" fill="#FFFFFF" opacity="0.82" />
              </g>
            </g>
            {/* Signature warm AgriLink smile */}
            <path
              className="agri-mascot__smile"
              d="M44 87 Q60 99 76 87"
              stroke="#141D18"
              strokeWidth="6.8"
              strokeLinecap="round"
              fill="none"
            />
          </>
        )}
      </g>
    </svg>
  );
}
