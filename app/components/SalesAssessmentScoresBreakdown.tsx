"use client";

import dynamic from "next/dynamic";
import type { ApexOptions } from "apexcharts";
import { useLayoutEffect, useMemo, useState } from "react";

import {
  PROFESSIONAL_SALES_MODEL_KEYS,
  PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT,
} from "@/lib/static-professional-sales-assessment";

const ApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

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

const SCORE_BAR_COLOR = "#8CD4E1";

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
  const [chartFont, setChartFont] = useState<string | undefined>(undefined);

  useLayoutEffect(() => {
    setChartFont(getComputedStyle(document.body).fontFamily);
  }, []);

  const { options, series } = useMemo(() => {
    const keysRtl = [...PROFESSIONAL_SALES_MODEL_KEYS].reverse();
    const categories = keysRtl.map((key) => SCORE_LABELS[key] ?? key);
    const candidateSeries = keysRtl.map((key) =>
      Math.min(100, Math.max(0, Math.round(Number(scores[key]) || 0))),
    );

    const opts: ApexOptions = {
      chart: {
        type: "bar",
        stacked: false,
        toolbar: { show: false },
        zoom: { enabled: false },
        fontFamily:
          chartFont ??
          'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
        animations: {
          enabled: true,
          speed: 900,
          animateGradually: {
            enabled: true,
            delay: 120,
          },
          dynamicAnimation: {
            enabled: true,
            speed: 550,
          },
        },
      },
      plotOptions: {
        bar: {
          horizontal: false,
          columnWidth: "48%",
          borderRadius: 8,
          borderRadiusApplication: "end",
          dataLabels: {
            position: "top",
          },
        },
      },
      colors: [SCORE_BAR_COLOR],
      dataLabels: {
        enabled: true,
        offsetY: -18,
        style: {
          fontSize: "10px",
          fontWeight: 600,
          colors: ["#0f172a"],
          fontFamily: chartFont,
        },
        formatter(val: number) {
          return `${Math.round(val)}%`;
        },
      },
      stroke: {
        show: true,
        width: 2,
        colors: ["#5ec4d4"],
      },
      xaxis: {
        categories,
        labels: {
          rotate: -45,
          rotateAlways: true,
          trim: false,
          hideOverlappingLabels: false,
          style: {
            fontSize: "11px",
            colors: "#64748b",
            fontFamily: chartFont,
          },
        },
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
      yaxis: {
        min: 0,
        max: 100,
        tickAmount: 5,
        labels: {
          formatter(val: number) {
            return `${Math.round(val)}%`;
          },
          style: {
            fontSize: "11px",
            colors: "#64748b",
            fontFamily: chartFont,
          },
        },
      },
      grid: {
        borderColor: "#e2e8f0",
        strokeDashArray: 4,
        padding: { top: 8, right: 8, bottom: 4, left: 8 },
        xaxis: { lines: { show: false } },
        yaxis: { lines: { show: true } },
      },
      legend: {
        show: false,
      },
      tooltip: {
        shared: true,
        intersect: false,
        fillSeriesColor: false,
        theme: "light",
        style: {
          fontFamily: chartFont,
          fontSize: "13px",
        },
        y: {
          formatter(val: number) {
            return `${Math.round(val)}%`;
          },
        },
      },
      responsive: [
        {
          breakpoint: 640,
          options: {
            chart: { height: 400 },
            plotOptions: {
              bar: { columnWidth: "72%" },
            },
            grid: {
              padding: { bottom: 8, top: 8, left: 8, right: 8 },
            },
            xaxis: {
              labels: {
                rotate: -45,
                rotateAlways: true,
                trim: false,
                hideOverlappingLabels: false,
              },
            },
          },
        },
      ],
    };

    return {
      options: opts,
      series: [{ name: "Your score", data: candidateSeries }],
    };
  }, [scores, chartFont]);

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
          dimensions can vary; use the chart to see where your profile is strongest and where to improve.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_12px_32px_rgba(15,23,42,0.04)]">
        <div className="mb-4 text-right">
          <p className="text-sm font-semibold text-slate-900">Sales skills breakdown</p>
          <p className="mt-0.5 text-xs text-slate-500">Your score for each dimension</p>
        </div>

        <div className="sales-assessment-apex w-full overflow-hidden" dir="ltr">
          <ApexChart
            options={options}
            series={series}
            type="bar"
            height={380}
            width="100%"
          />
        </div>
      </div>
    </div>
  );
}
