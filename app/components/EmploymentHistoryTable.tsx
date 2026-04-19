"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { parseMultiSelect } from "@/lib/matching-criteria";
import {
  formatAverageDealSizeFreeform,
  formatEmploymentPeriodMmYy,
  parseAverageDealSizeNumber,
  type EmploymentHistoryDisplayEntry,
} from "@/lib/employment-history-display";

const cellBorder = "border-e border-slate-200 last:border-e-0";

const nowrapCellInner = "whitespace-nowrap";

function HeaderCell({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <th
      className={`border-b border-slate-200 px-3 py-3 text-center align-middle ${cellBorder}`}
    >
      <div className={`text-sm font-semibold text-slate-900 ${nowrapCellInner}`}>{title}</div>
      {subtitle?.trim() ? (
        <div className={`mt-0.5 text-xs font-normal leading-tight text-slate-500 ${nowrapCellInner}`}>
          {subtitle}
        </div>
      ) : null}
    </th>
  );
}

export function EmploymentHistoryTableHead({
  showActions,
}: {
  showActions?: boolean;
}) {
  const t = useTranslations("employmentHistoryTable");

  return (
    <thead className="sticky top-0 bg-white">
      <tr dir="rtl">
        <HeaderCell title={t("period")} subtitle={t("periodSub")} />
        <HeaderCell title={t("company")} subtitle={t("companySub")} />
        <HeaderCell title={t("product")} subtitle={t("productSub")} />
        <HeaderCell title={t("avgDeal")} />
        <HeaderCell title={t("leads")} />
        <HeaderCell title={t("customers")} subtitle={t("customersSub")} />
        <HeaderCell title={t("interaction")} />
        <HeaderCell title={t("role")} subtitle={t("roleSub")} />
        {showActions ? (
          <th
            className={`whitespace-nowrap border-b border-slate-200 px-3 py-3 text-center align-middle text-sm font-semibold text-slate-900 ${cellBorder}`}
          >
            {t("actions")}
          </th>
        ) : null}
      </tr>
    </thead>
  );
}

export function EmploymentHistoryTableRow({
  entry,
  actions,
}: {
  entry: EmploymentHistoryDisplayEntry;
  actions?: ReactNode;
}) {
  const t = useTranslations("employmentHistoryTable");
  const tm = useTranslations("matchingCriteria");
  const locale = useLocale();
  const numberLocale = locale === "he" ? "he-IL" : "en-US";
  const formats = parseMultiSelect(entry.salesInteractionFormat ?? "");
  const leads = parseMultiSelect(entry.leadOrigin ?? "");
  const cust = parseMultiSelect(entry.customerTypes ?? "");
  const customerLabels = cust.length
    ? cust.map((value) => tm(`customerType.${value.trim().toLowerCase()}` as never))
    : [t("noneUnknown")];
  const formatText = formats.length
    ? formats.map((value) => tm(`salesFormat.${value.trim().toLowerCase()}` as never)).join(", ")
    : "—";
  const leadText = leads.length
    ? leads.map((value) => tm(`leadOrigin.${value.trim().toLowerCase()}` as never)).join(", ")
    : "—";
  const customerText = customerLabels.join(", ");
  const periodText = formatEmploymentPeriodMmYy(entry);
  const dealNumeric = parseAverageDealSizeNumber(entry.averageDealSize ?? "");
  const dealFreeform = formatAverageDealSizeFreeform(entry.averageDealSize ?? "");

  const ilsCell = (amountText: string) => (
    <span
      className={`inline-flex flex-row flex-nowrap items-baseline justify-center gap-1 tabular-nums ${nowrapCellInner}`}
      dir="ltr"
    >
      <span>₪</span>
      <span>{amountText}</span>
    </span>
  );

  const cell = (content: React.ReactNode) => (
    <td
      className={`border-b border-slate-100 px-3 py-3 text-center align-middle text-sm text-slate-700 ${cellBorder}`}
    >
      {content}
    </td>
  );

  return (
    <tr className="hover:bg-slate-50/60" dir="rtl">
      {cell(<span className={`tabular-nums ${nowrapCellInner}`}>{periodText}</span>)}
      {cell(<span className={nowrapCellInner}>{entry.companyName || "—"}</span>)}
      {cell(<span className={nowrapCellInner}>{entry.companySells || "—"}</span>)}
      {cell(
        dealNumeric != null
          ? ilsCell(dealNumeric.toLocaleString(numberLocale))
          : dealFreeform
            ? ilsCell(dealFreeform)
            : "—",
      )}
      {cell(<span className={nowrapCellInner}>{leadText}</span>)}
      {cell(<span className={nowrapCellInner}>{customerText}</span>)}
      {cell(<span className={nowrapCellInner}>{formatText}</span>)}
      {cell(<span className={nowrapCellInner}>{entry.roleTitle || "—"}</span>)}
      {actions != null ? (
        <td
          className={`border-b border-slate-100 px-2 py-3 text-center align-middle ${cellBorder}`}
        >
          {actions}
        </td>
      ) : null}
    </tr>
  );
}
