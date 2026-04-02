"use client";

import { PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT } from "@/lib/static-professional-sales-assessment";

export type SalesAssessmentScores = Record<string, number>;

const SCORE_LABELS: Record<string, string> = {
  confidenceScore: "Confidence",
  objectionHandlingScore: "Objection handling",
  proactivityScore: "Proactivity",
  resilienceScore: "Resilience",
  communicationScore: "Communication",
  processDisciplineScore: "Process & discipline",
  learningAgilityScore: "Learning agility",
  empathyScore: "Empathy",
  assertivenessScore: "Assertiveness",
};

type SalesAssessmentScoresBreakdownProps = {
  variant: "passed" | "failed";
  scores: SalesAssessmentScores;
  averageScore: number;
  passingAveragePercent?: number;
  className?: string;
};

export default function SalesAssessmentScoresBreakdown({
  variant,
  scores,
  averageScore,
  passingAveragePercent = PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT,
  className,
}: SalesAssessmentScoresBreakdownProps) {
  const roundedAvg = Math.round(averageScore * 10) / 10;
  const sorted = Object.entries(scores).sort((a, b) => a[1] - b[1]);

  return (
    <div className={`space-y-4 text-right ${className ?? "mt-5"}`} dir="rtl">
      <div
        className={`rounded-xl border px-4 py-3 ${variant === "passed"
          ? "border-emerald-200 bg-emerald-50/80"
          : "border-amber-200 bg-amber-50/80"
          }`}
      >
        <p className="text-xs font-medium text-slate-600">
          Overall result (average across all nine skill dimensions)
        </p>
        <p className="mt-1 text-lg font-semibold text-slate-900">
          {roundedAvg}%{" "}
          <span className="text-sm font-normal text-slate-600">
            {variant === "passed" ? "meets" : "below"} the {passingAveragePercent}% threshold
          </span>
        </p>
        <p className="mt-2 text-xs text-slate-600">
          Passing requires at least {passingAveragePercent}% when averaging the nine scores below. Individual
          dimensions can vary; use the breakdown to see where your profile is strongest and where to improve.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {sorted.map(([key, value]) => {
          const label = SCORE_LABELS[key] ?? key;
          const meets = value >= passingAveragePercent;
          return (
            <div
              key={key}
              className={`rounded-xl border px-4 py-3 text-right ${meets
                ? "border-slate-200 bg-[#F7F9FF]"
                : "border-rose-200/80 bg-rose-50/60"
                }`}
            >
              <p className="text-xs text-slate-500">{label}</p>
              <p className="mt-1 text-lg font-semibold text-slate-900">{value}%</p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full transition-[width] ${meets ? "bg-emerald-500" : "bg-rose-400"
                    }`}
                  style={{ width: `${Math.min(100, value)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
