/**
 * CSV export helpers for the admin panel (PRD §13).
 *
 * Two details matter for this market:
 *
 *  1. A UTF-8 BOM is prepended. Without it Excel on Windows decodes the
 *     file as the system ANSI codepage and every Hebrew company name comes
 *     out as mojibake. LibreOffice and Sheets are fine either way.
 *  2. Fields are quoted per RFC 4180 and any value starting with =, +, -
 *     or @ is prefixed with a single quote. Those characters make Excel
 *     treat a cell as a formula, which is a CSV-injection vector when the
 *     data is user-supplied (company names, report free-text, coupon notes
 *     all reach these exports).
 */

export type CsvColumn<T> = {
  /** Column header as it appears in the first row. */
  header: string;
  /** Pull the cell value out of a row. Return null/undefined for blank. */
  value: (row: T) => string | number | boolean | Date | null | undefined;
};

/** Exports are capped so one click can't pull the whole table into memory. */
export const CSV_EXPORT_MAX_ROWS = 10_000;

const FORMULA_PREFIXES = ["=", "+", "-", "@", "\t", "\r"];

function formatValue(value: string | number | boolean | Date | null | undefined): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "boolean") return value ? "true" : "false";
  return String(value);
}

function escapeCell(raw: string): string {
  // Neutralise spreadsheet formula injection before quoting.
  const guarded = FORMULA_PREFIXES.some((p) => raw.startsWith(p)) ? `'${raw}` : raw;
  // RFC 4180: wrap in quotes and double any embedded quote. We always
  // quote rather than quoting conditionally — simpler and always valid.
  return `"${guarded.replaceAll('"', '""')}"`;
}

export function toCsv<T>(rows: T[], columns: CsvColumn<T>[]): string {
  const lines: string[] = [];
  lines.push(columns.map((c) => escapeCell(c.header)).join(","));
  for (const row of rows) {
    lines.push(columns.map((c) => escapeCell(formatValue(c.value(row)))).join(","));
  }
  // CRLF is the RFC 4180 line ending and the one Excel is happiest with.
  return lines.join("\r\n");
}

/**
 * Build the download response. `basename` is suffixed with the current
 * date so repeated exports don't overwrite each other in the browser's
 * downloads folder.
 */
export function csvResponse(basename: string, csv: string): Response {
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `${basename}-${stamp}.csv`;
  const body = `﻿${csv}`;

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
