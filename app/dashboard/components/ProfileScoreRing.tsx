"use client";

import type { CSSProperties } from "react";

type Props = {
  /** 0-100 score. Values outside the range are clamped. */
  score: number;
  /** Outer diameter in px. */
  size?: number;
  /** Ring thickness in px. */
  strokeWidth?: number;
  /** aria-label for the progressbar. */
  label: string;
  /**
   * Extra px added to the number + "/ 100" text below the `sm` breakpoint
   * (mobile readability) without changing the ring's outer size.
   */
  mobileTextBoostPx?: number;
};

/**
 * Circular profile-strength indicator used by the checklist widget and the
 * inline profile panels. Colour-bands the ring (rose / blue / emerald) so the
 * user has an at-a-glance sense of profile strength without reading the label.
 */
export default function ProfileScoreRing({
  score,
  size = 96,
  strokeWidth = 8,
  label,
  mobileTextBoostPx = 0,
}: Props) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);
  const numberPx = Math.round(size * 0.28);
  const suffixPx = Math.max(9, Math.round(size * 0.11));
  // Font sizes go through CSS variables so a `max-sm:` utility can bump them
  // on mobile only (inline `fontSize` would always win over a class).
  const textVars = {
    "--ring-num": `${numberPx}px`,
    "--ring-num-m": `${numberPx + mobileTextBoostPx}px`,
    "--ring-sfx": `${suffixPx}px`,
    "--ring-sfx-m": `${suffixPx + mobileTextBoostPx}px`,
  } as CSSProperties;

  const ringColor =
    clamped >= 75
      ? "#10b981" // emerald-500
      : clamped >= 40
      ? "#2146f5"
      : "#f43f5e"; // rose-500

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={ringColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: "stroke-dashoffset 500ms ease-out, stroke 300ms ease-out" }}
        />
      </svg>
      <div
        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
        style={textVars}
      >
        <span className="text-[length:var(--ring-num)] font-bold tabular-nums leading-none text-slate-900 max-sm:text-[length:var(--ring-num-m)]">
          {clamped}
        </span>
        <span className="mt-0.5 text-[length:var(--ring-sfx)] font-medium text-slate-500 max-sm:text-[length:var(--ring-sfx-m)]">
          / 100
        </span>
      </div>
    </div>
  );
}
