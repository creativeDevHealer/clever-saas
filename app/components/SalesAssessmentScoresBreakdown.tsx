"use client";

import dynamic from "next/dynamic";
import type { ApexOptions } from "apexcharts";
import { useTranslations } from "next-intl";
import { useLayoutEffect, useMemo, useState } from "react";

import {
  defaultNationalAverages,
  PROFESSIONAL_SALES_MODEL_KEYS,
  PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT,
} from "@/lib/static-professional-sales-assessment";

const ApexChart = dynamic(() => import("react-apexcharts"), { ssr: false });

export type SalesAssessmentScores = Record<string, number>;
export type SalesAssessmentNationalAverages = Record<string, number>;

const SCORE_BAR_COLOR = "#8CD4E1";
const NATIONAL_AVERAGE_BAR_COLOR = "#F5C400";
const NATIONAL_AVERAGE_STROKE_COLOR = "#D9AE00";

type SalesAssessmentScoresBreakdownProps = {
  variant: "badge_earned" | "badge_not_earned";
  scores: SalesAssessmentScores;
  averageScore: number;
  passingAveragePercent?: number;
  nationalAverages?: SalesAssessmentNationalAverages | null;
  className?: string;
};

export default function SalesAssessmentScoresBreakdown({
  variant,
  scores,
  averageScore,
  passingAveragePercent = PROFESSIONAL_SALES_PASSING_AVERAGE_PERCENT,
  nationalAverages,
  className,
}: SalesAssessmentScoresBreakdownProps) {
  const t = useTranslations("assessmentBreakdown");
  const roundedAvg = Math.round(averageScore * 10) / 10;
  const [chartFont, setChartFont] = useState<string | undefined>(undefined);

  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync chart font with document body (ApexCharts)
    setChartFont(getComputedStyle(document.body).fontFamily);
  }, []);

  const { options, series } = useMemo(() => {
    const keysRtl = [...PROFESSIONAL_SALES_MODEL_KEYS].reverse();
    const categories = keysRtl.map((key) =>
      t(`dimensions.${key}` as Parameters<typeof t>[0]),
    );
    const candidateSeries = keysRtl.map((key) =>
      Math.min(100, Math.max(0, Math.round(Number(scores[key]) || 0))),
    );
    const nationalSource = nationalAverages ?? defaultNationalAverages();
    const nationalSeries = keysRtl.map((key) =>
      Math.min(100, Math.max(0, Math.round(Number(nationalSource[key]) || 0))),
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
          columnWidth: "72%",
          borderRadius: 8,
          borderRadiusApplication: "end",
          dataLabels: {
            position: "top",
          },
        },
      },
      colors: [SCORE_BAR_COLOR, NATIONAL_AVERAGE_BAR_COLOR],
      dataLabels: {
        enabled: true,
        enabledOnSeries: [0, 1],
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
        colors: ["#5ec4d4", NATIONAL_AVERAGE_STROKE_COLOR],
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
        show: true,
        position: "top",
        horizontalAlign: "right",
        fontSize: "12px",
        fontFamily: chartFont,
        markers: { size: 6 },
        itemMargin: { horizontal: 12, vertical: 4 },
        labels: { colors: "#334155" },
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
              bar: { columnWidth: "86%" },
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
      series: [
        { name: t("seriesName"), data: candidateSeries },
        { name: t("nationalAverageSeriesName"), data: nationalSeries },
      ],
    };
  }, [scores, nationalAverages, chartFont, t]);

  return (
    <div className={`space-y-4 text-right ${className ?? "mt-5"}`} dir="rtl">
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-3">
        <p className="text-xs font-medium text-slate-600">
          {t("overallResultTitle")}
        </p>
        <p className="mt-1 text-lg font-semibold text-slate-900">
          {variant === "badge_earned"
            ? t("resultLineBadgeEarned", {
                avg: roundedAvg,
                threshold: passingAveragePercent,
              })
            : t("resultLineBadgeNotEarned", {
                avg: roundedAvg,
                threshold: passingAveragePercent,
              })}
        </p>
        <p className="mt-2 text-xs text-slate-600">
          {t("instruction", { percent: passingAveragePercent })}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_12px_32px_rgba(15,23,42,0.04)]">
        <div className="mb-4 text-right">
          <p className="text-sm font-semibold text-slate-900">{t("chartTitle")}</p>
          <p className="mt-0.5 text-xs text-slate-500">{t("chartSubtitle")}</p>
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

        <div className="mt-3 flex items-start justify-end gap-2 text-right">
          <span
            aria-hidden
            className="mt-1 inline-block h-3 w-3 shrink-0 rounded-sm"
            style={{ backgroundColor: NATIONAL_AVERAGE_BAR_COLOR }}
          />
          <p className="text-xs leading-5 text-slate-600">
            {t("nationalAverageCaption")}
          </p>
        </div>
      </div>
    </div>
  );
}
