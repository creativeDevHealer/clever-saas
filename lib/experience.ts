export type EmploymentHistoryEntry = {
  startMonth: number;
  startYear: number;
  endMonth?: number | null;
  endYear?: number | null;
  isCurrent?: boolean | null;
  customerTypes?: string | null;
};

function toMonthIndex(year: number, month: number) {
  return year * 12 + (month - 1);
}

function clampMonth(value: number) {
  if (value < 1) return 1;
  if (value > 12) return 12;
  return value;
}

export function computeExperienceBracket(entries: EmploymentHistoryEntry[], now = new Date()) {
  if (!entries.length) {
    return "no_experience";
  }

  const intervals = entries
    .map((entry) => {
      const startMonth = clampMonth(entry.startMonth);
      const startYear = entry.startYear;
      if (!startYear || !startMonth) return null;
      const start = toMonthIndex(startYear, startMonth);

      if (entry.isCurrent) {
        const end = toMonthIndex(now.getFullYear(), now.getMonth() + 1);
        return { start, end };
      }

      const endMonth = entry.endMonth ? clampMonth(entry.endMonth) : null;
      const endYear = entry.endYear ?? null;
      if (!endMonth || !endYear) {
        const end = toMonthIndex(now.getFullYear(), now.getMonth() + 1);
        return { start, end };
      }
      const end = toMonthIndex(endYear, endMonth);
      return { start, end };
    })
    .filter((interval): interval is { start: number; end: number } => Boolean(interval));

  if (!intervals.length) {
    return "no_experience";
  }

  intervals.sort((a, b) => a.start - b.start);
  let totalMonths = 0;
  let currentStart = intervals[0].start;
  let currentEnd = intervals[0].end;

  for (let i = 1; i < intervals.length; i += 1) {
    const interval = intervals[i];
    if (interval.start <= currentEnd + 1) {
      currentEnd = Math.max(currentEnd, interval.end);
    } else {
      totalMonths += currentEnd - currentStart + 1;
      currentStart = interval.start;
      currentEnd = interval.end;
    }
  }

  totalMonths += currentEnd - currentStart + 1;

  if (totalMonths <= 0) return "no_experience";
  if (totalMonths <= 12) return "0-1";
  if (totalMonths <= 24) return "1-2";
  if (totalMonths <= 36) return "2-3";
  return "3+";
}

export function computeCustomerTypes(entries: EmploymentHistoryEntry[]) {
  const values = new Set<string>();
  for (const entry of entries) {
    const raw = entry.customerTypes ?? "";
    raw
      .split(",")
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean)
      .forEach((item) => values.add(item));
  }
  if (values.size === 0) {
    return "none_unknown";
  }
  return Array.from(values).join(", ");
}
