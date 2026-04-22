"use client";

type Props = {
  /** 0-100 score. Values outside the range are clamped. */
  score: number;
  /** Outer diameter in px. */
  size?: number;
  /** Ring thickness in px. */
  strokeWidth?: number;
  /** aria-label for the progressbar. */
  label: string;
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
}: Props) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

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
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="font-bold tabular-nums text-slate-900 leading-none"
          style={{ fontSize: Math.round(size * 0.28) }}
        >
          {clamped}
        </span>
        <span
          className="mt-0.5 font-medium text-slate-500"
          style={{ fontSize: Math.max(9, Math.round(size * 0.11)) }}
        >
          / 100
        </span>
      </div>
    </div>
  );
}
