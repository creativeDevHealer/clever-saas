/**
 * Canonical `value` is the English city name (stored in DB / APIs).
 * Labels are chosen by locale for UI; search matches EN + HE via `searchAliases` on options.
 */
export type IsraeliCityRow = {
  value: string;
  labelEn: string;
  labelHe: string;
};

export const ISRAELI_CITIES_DATA: IsraeliCityRow[] = [
  { value: "Acre", labelEn: "Acre", labelHe: "עכו" },
  { value: "Afula", labelEn: "Afula", labelHe: "עפולה" },
  { value: "Arad", labelEn: "Arad", labelHe: "ערד" },
  { value: "Ariel", labelEn: "Ariel", labelHe: "אריאל" },
  { value: "Ashdod", labelEn: "Ashdod", labelHe: "אשדוד" },
  { value: "Ashkelon", labelEn: "Ashkelon", labelHe: "אשקלון" },
  { value: "Baqa al-Gharbiyye", labelEn: "Baqa al-Gharbiyye", labelHe: "באקה אל-גרביה" },
  { value: "Bat Yam", labelEn: "Bat Yam", labelHe: "בת ים" },
  { value: "Beersheba", labelEn: "Beersheba", labelHe: "באר שבע" },
  { value: "Beit She'an", labelEn: "Beit She'an", labelHe: "בית שאן" },
  { value: "Beit Shemesh", labelEn: "Beit Shemesh", labelHe: "בית שמש" },
  { value: "Bnei Brak", labelEn: "Bnei Brak", labelHe: "בני ברק" },
  { value: "Dimona", labelEn: "Dimona", labelHe: "דימונה" },
  { value: "Eilat", labelEn: "Eilat", labelHe: "אילת" },
  { value: "Elad", labelEn: "Elad", labelHe: "אלעד" },
  { value: "Givatayim", labelEn: "Givatayim", labelHe: "גבעתיים" },
  { value: "Givat Shmuel", labelEn: "Givat Shmuel", labelHe: "גבעת שמואל" },
  { value: "Hadera", labelEn: "Hadera", labelHe: "חדרה" },
  { value: "Haifa", labelEn: "Haifa", labelHe: "חיפה" },
  { value: "Harish", labelEn: "Harish", labelHe: "חריש" },
  { value: "Herzliya", labelEn: "Herzliya", labelHe: "הרצליה" },
  { value: "Hod HaSharon", labelEn: "Hod HaSharon", labelHe: "הוד השרון" },
  { value: "Holon", labelEn: "Holon", labelHe: "חולון" },
  { value: "Jerusalem", labelEn: "Jerusalem", labelHe: "ירושלים" },
  { value: "Karmiel", labelEn: "Karmiel", labelHe: "כרמיאל" },
  { value: "Kfar Saba", labelEn: "Kfar Saba", labelHe: "כפר סבא" },
  { value: "Kfar Yona", labelEn: "Kfar Yona", labelHe: "כפר יונה" },
  { value: "Kiryat Ata", labelEn: "Kiryat Ata", labelHe: "קריית אתא" },
  { value: "Kiryat Bialik", labelEn: "Kiryat Bialik", labelHe: "קריית ביאליק" },
  { value: "Kiryat Gat", labelEn: "Kiryat Gat", labelHe: "קריית גת" },
  { value: "Kiryat Malakhi", labelEn: "Kiryat Malakhi", labelHe: "קריית מלאכי" },
  { value: "Kiryat Motzkin", labelEn: "Kiryat Motzkin", labelHe: "קריית מוצקין" },
  { value: "Kiryat Ono", labelEn: "Kiryat Ono", labelHe: "קריית אונו" },
  { value: "Kiryat Shmona", labelEn: "Kiryat Shmona", labelHe: "קריית שמונה" },
  { value: "Kiryat Yam", labelEn: "Kiryat Yam", labelHe: "קריית ים" },
  { value: "Lod", labelEn: "Lod", labelHe: "לוד" },
  { value: "Ma'ale Adumim", labelEn: "Ma'ale Adumim", labelHe: "מעלה אדומים" },
  { value: "Maalot-Tarshiha", labelEn: "Maalot-Tarshiha", labelHe: "מעלות-תרשיחא" },
  { value: "Migdal HaEmek", labelEn: "Migdal HaEmek", labelHe: "מגדל העמק" },
  {
    value: "Modi'in-Maccabim-Re'ut",
    labelEn: "Modi'in-Maccabim-Re'ut",
    labelHe: "מודיעין-מכבים-רעות",
  },
  { value: "Nahariya", labelEn: "Nahariya", labelHe: "נהריה" },
  { value: "Nazareth", labelEn: "Nazareth", labelHe: "נצרת" },
  { value: "Nesher", labelEn: "Nesher", labelHe: "נשר" },
  { value: "Netanya", labelEn: "Netanya", labelHe: "נתניה" },
  { value: "Netivot", labelEn: "Netivot", labelHe: "נתיבות" },
  { value: "Ofakim", labelEn: "Ofakim", labelHe: "אופקים" },
  { value: "Or Akiva", labelEn: "Or Akiva", labelHe: "אור עקיבא" },
  { value: "Or Yehuda", labelEn: "Or Yehuda", labelHe: "אור יהודה" },
  { value: "Petah Tikva", labelEn: "Petah Tikva", labelHe: "פתח תקווה" },
  { value: "Raanana", labelEn: "Raanana", labelHe: "רעננה" },
  { value: "Rahat", labelEn: "Rahat", labelHe: "רהט" },
  { value: "Ramat Gan", labelEn: "Ramat Gan", labelHe: "רמת גן" },
  { value: "Ramat HaSharon", labelEn: "Ramat HaSharon", labelHe: "רמת השרון" },
  { value: "Ramla", labelEn: "Ramla", labelHe: "רמלה" },
  { value: "Rehovot", labelEn: "Rehovot", labelHe: "רחובות" },
  { value: "Rishon LeZion", labelEn: "Rishon LeZion", labelHe: "ראשון לציון" },
  { value: "Rosh HaAyin", labelEn: "Rosh HaAyin", labelHe: "ראש העין" },
  { value: "Safed", labelEn: "Safed", labelHe: "צפת" },
  { value: "Sakhnin", labelEn: "Sakhnin", labelHe: "סח'נין" },
  { value: "Sderot", labelEn: "Sderot", labelHe: "שדרות" },
  { value: "Tamra", labelEn: "Tamra", labelHe: "טמרה" },
  { value: "Tel Aviv", labelEn: "Tel Aviv", labelHe: "תל אביב" },
  { value: "Tiberias", labelEn: "Tiberias", labelHe: "טבריה" },
  { value: "Tira", labelEn: "Tira", labelHe: "טירה" },
  { value: "Tirat Carmel", labelEn: "Tirat Carmel", labelHe: "טירת כרמל" },
  { value: "Um al-Fahm", labelEn: "Um al-Fahm", labelHe: "אום אל-פחם" },
  { value: "Yavne", labelEn: "Yavne", labelHe: "יבנה" },
  { value: "Yehud-Monosson", labelEn: "Yehud-Monosson", labelHe: "יהוד-מונוסון" },
  { value: "Yokneam", labelEn: "Yokneam", labelHe: "יקנעם" },
  { value: "Zikhron Ya'akov", labelEn: "Zikhron Ya'akov", labelHe: "זכרון יעקב" },
];

function localeUsesHebrew(locale: string): boolean {
  return locale === "he" || locale.startsWith("he-");
}

export type IsraeliCityAutocompleteOption = {
  value: string;
  label: string;
  /** Extra strings to match when filtering (e.g. EN + HE names). */
  searchAliases?: string[];
};

export function getIsraeliCityAutocompleteOptions(locale: string): IsraeliCityAutocompleteOption[] {
  const he = localeUsesHebrew(locale);
  return ISRAELI_CITIES_DATA.map((c) => ({
    value: c.value,
    label: he ? c.labelHe : c.labelEn,
    searchAliases: [c.labelEn, c.labelHe],
  }));
}

/** Resolve stored canonical or legacy display string to a locale-appropriate label. */
export function getIsraeliCityDisplayLabel(
  stored: string | null | undefined,
  locale: string,
): string {
  if (stored == null || !String(stored).trim()) return "";
  const t = String(stored).trim();
  const row = ISRAELI_CITIES_DATA.find(
    (c) => c.value === t || c.labelEn === t || c.labelHe === t,
  );
  if (!row) return stored;
  return localeUsesHebrew(locale) ? row.labelHe : row.labelEn;
}

/** English options only (legacy); prefer {@link getIsraeliCityAutocompleteOptions}. */
export const ISRAELI_CITIES: { value: string; label: string }[] = ISRAELI_CITIES_DATA.map((c) => ({
  value: c.value,
  label: c.labelEn,
}));
