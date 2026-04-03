"use client";

import type { ReactNode } from "react";
import {
  CUSTOMER_TYPE_OPTIONS,
  LEAD_ORIGIN_OPTIONS,
  SALES_INTERACTION_FORMAT_OPTIONS,
  parseMultiSelect,
} from "@/lib/matching-criteria";
import {
  formatAverageDealSizeDisplay,
  formatEmploymentPeriodMmYy,
  type EmploymentHistoryDisplayEntry,
} from "@/lib/employment-history-display";

function optionLabel(options: { value: string; label: string }[], value: string) {
  return options.find((o) => o.value === value)?.label ?? value;
}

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
  return (
    <thead className="sticky top-0 bg-white">
      <tr dir="rtl">
        <HeaderCell title="Period" subtitle="(month / year)" />
        <HeaderCell title="Company" subtitle="(brand)" />
        <HeaderCell title="Product" subtitle="(what the company sells)" />
        <HeaderCell title="Average price per transaction" />
        <HeaderCell title="Leads" subtitle="(Detection · Cold · Hot · Retention)" />
        <HeaderCell title="Customers" subtitle="(B2X)" />
        <HeaderCell title="Interaction" subtitle="(face-to-face / telephone)" />
        <HeaderCell title="Role" subtitle="(Title)" />
        {showActions ? (
          <th
            className={`whitespace-nowrap border-b border-slate-200 px-3 py-3 text-center align-middle text-sm font-semibold text-slate-900 ${cellBorder}`}
          >
            Actions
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
  const formats = parseMultiSelect(entry.salesInteractionFormat ?? "");
  const leads = parseMultiSelect(entry.leadOrigin ?? "");
  const cust = parseMultiSelect(entry.customerTypes ?? "");
  const customerLabels = cust.length
    ? cust.map((value) => optionLabel(CUSTOMER_TYPE_OPTIONS, value))
    : ["None/Unknown"];
  const formatText = formats.length
    ? formats.map((value) => optionLabel(SALES_INTERACTION_FORMAT_OPTIONS, value)).join(", ")
    : "—";
  const leadText = leads.length
    ? leads.map((value) => optionLabel(LEAD_ORIGIN_OPTIONS, value)).join(", ")
    : "—";
  const customerText = customerLabels.join(", ");
  const periodText = formatEmploymentPeriodMmYy(entry);
  const dealText = formatAverageDealSizeDisplay(entry.averageDealSize ?? "");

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
      {cell(<span className={`tabular-nums ${nowrapCellInner}`}>{dealText}</span>)}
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
