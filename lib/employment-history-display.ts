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
  if (!start) return "—";
  const end = entry.isCurrent
    ? "Present"
    : mmYy(entry.endMonth, entry.endYear) || "Present";
  return `${start} – ${end}`;
}

export function formatAverageDealSizeDisplay(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "—";
  const withoutSymbol = trimmed.replace(/₪/g, "").trim();
  const normalized = withoutSymbol.replace(/,/g, "").replace(/\s/g, "");
  const n = Number(normalized);
  if (Number.isFinite(n) && normalized !== "") {
    return `₪ ${n.toLocaleString("en-US")}`;
  }
  return `₪ ${withoutSymbol}`;
}
