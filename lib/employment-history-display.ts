export type EmploymentHistoryDisplayEntry = {
  id?: string;
  startMonth: number;
  startYear: number;
  endMonth: number | null;
  endYear: number | null;
  isCurrent: boolean;
  companyName: string;
  companySells: string;
  averageDealSize: string;
  leadOrigin: string;
  customerTypes: string;
  salesInteractionFormat: string;
  roleTitle: string;
};

function mmYy(month: number | null | undefined, year: number | null | undefined): string {
  if (month == null || year == null || !month || !year) return "";
  return `${String(month).padStart(2, "0")}.${String(year).slice(-2)}`;
}

export function formatEmploymentPeriodMmYy(entry: EmploymentHistoryDisplayEntry): string {
  const start = mmYy(entry.startMonth, entry.startYear);
  if (!start) return "-";
  const end = entry.isCurrent
    ? "Present"
    : mmYy(entry.endMonth, entry.endYear) || "Present";
  return `${start} – ${end}`;
}

export function parseAverageDealSizeNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withoutSymbol = trimmed.replace(/₪/g, "").trim();
  const normalized = withoutSymbol.replace(/,/g, "").replace(/\s/g, "");
  const n = Number(normalized);
  if (Number.isFinite(n) && normalized !== "") {
    return n;
  }
  return null;
}

export function formatAverageDealSizeFreeform(raw: string): string {
  return raw.trim().replace(/₪/g, "").trim();
}
