/**
 * Canonical business-field / industry list shown to employers (profile +
 * onboarding) and displayed back on the candidate side.
 *
 * These are Hebrew-canonical: the stored value IS the Hebrew label, so we
 * don't keep a separate i18n key per entry. New selections store the
 * Hebrew string directly; the candidate-facing `localizeIndustry` returns
 * unknown values as-is, so they render correctly without extra mapping.
 *
 * Ordering: sorted by Hebrew collation at module load so we don't risk a
 * hand-sort mistake, with "אחר" (Other) pinned last as is conventional
 * for a catch-all option.
 */

const OTHER = "אחר";

// Source list (unsorted). Edit here to add/remove fields.
const RAW_INDUSTRIES: string[] = [
  "אסתטיקה רפואית",
  "אנרגיה / אנרגיה מתחדשת",
  "אירוח ומלונאות",
  "ביטוח",
  "ביטחון / אבטחה",
  "בנייה ושיפוצים",
  "בנקאות",
  "בריאות ורפואה",
  "דיגיטל ומדיה חברתית",
  "הייטק וטכנולוגיה",
  "השקעות / שוק ההון",
  "חשמל ואלקטרוניקה",
  "טלמרקטינג ומכירות טלפוניות",
  "ייבוא וייצוא",
  "ייעוץ עסקי",
  "ייצור ותעשייה",
  "יח״צ",
  "כושר וספורט",
  "לוגיסטיקה ושילוח",
  "ליסינג והשכרת רכב",
  "מזון ומשקאות",
  "מוקדים טלפוניים / Call Centers",
  "ממשלה / רשויות / מגזר ציבורי",
  "משאבי אנוש / גיוס והשמה",
  "משכנתאות",
  "נדל״ן",
  "ניקיון ואחזקה",
  "סייבר ואבטחת מידע",
  "עיצוב פנים ואדריכלות",
  "עמותות / מגזר שלישי",
  "עריכת דין / שירותים משפטיים",
  "פארמה / תרופות",
  "פיננסים / שירותים פיננסיים",
  "פרסום ושיווק",
  "ציוד רפואי",
  "קידום אתרים / SEO",
  "קמעונאות",
  "קוסמטיקה וטיפוח",
  "קורסים ולימודים",
  "רכב",
  "ריהוט ועיצוב הבית",
  "ראיית חשבון / הנהלת חשבונות",
  "שירותי ענן",
  "שירותים מקצועיים",
  "שליחויות והפצה",
  "תיירות ונופש",
  "תוכנה ומערכות מידע",
  "תוכנה כשירות / SaaS",
  "תזונה וליווי",
  "תקשורת וסלולר",
  "תשתיות תקשורת ואינטרנט",
  "תרבות, בידור ואירועים",
];

export const INDUSTRY_VALUES: string[] = [
  ...RAW_INDUSTRIES.slice().sort((a, b) => a.localeCompare(b, "he")),
  OTHER,
];

/** Ready-to-render `{ value, label }[]` for our select components. */
export const INDUSTRY_OPTIONS = INDUSTRY_VALUES.map((value) => ({
  value,
  label: value,
}));
