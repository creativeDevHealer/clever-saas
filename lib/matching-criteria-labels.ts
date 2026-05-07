import { parseMultiSelect } from "@/lib/matching-criteria";

export function normalizeCriterionKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\u2013\u2014-]+/g, "_")
    .replace(/[.\s/]+/g, "_")
    .replace(/__+/g, "_")
    .replace(/^_+|_+$/g, "");
}

type Translate = (key: string) => string;


export function translateCriterionValue(t: Translate, group: string, raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const normalized = normalizeCriterionKey(raw);
  // `normalizeCriterionKey` strips punctuation + whitespace, so inputs like
  // "," or "—" collapse to "". Bail before calling `t()` with an empty key
  // because next-intl throws MISSING_MESSAGE for that.
  if (!normalized) return trimmed;
  const key = `${group}.${normalized}`;
  try {
    const result = t(key);
    // next-intl returns the namespaced key path on missing messages — fall back
    // to the raw user input rather than leaking the English key into the UI.
    if (!result || result === key || result.endsWith(`.${key}`) || result.endsWith(`.${normalized}`)) {
      return trimmed;
    }
    return result;
  } catch {
    return trimmed;
  }
}

export function translateCriterionList(
  t: Translate,
  group: string,
  raw: string | null | undefined,
  split: (v: string) => string[] = parseMultiSelect,
): string {
  if (!raw) return "";
  const values = split(String(raw));
  if (!values.length) return "";
  return values
    .map((item) => translateCriterionValue(t, group, item))
    .filter(Boolean)
    .join(", ");
}
