"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

type Timing = "IMMEDIATE" | "DAILY_DIGEST";

type Pref = {
  type: string;
  emailEnabled: boolean;
  whatsappEnabled: boolean;
  timing: Timing;
};

type Row = {
  type: string;
  /** Hebrew label shown to the user. */
  title: string;
  /** Optional secondary line of copy. */
  body?: string;
  /** PRD: only match notifications expose the immediate/daily toggle. */
  supportsDigest?: boolean;
  /** Roles allowed to see this row. */
  roles: Array<"CANDIDATE" | "EMPLOYER">;
};

const ROWS: Row[] = [
  {
    type: "MATCH_UPDATE",
    title: "התאמות חדשות (50% ומעלה)",
    body: "משרות/מועמדים בהתאמה גבוהה - ניתן לקבל מיד או בריכוז יומי בשעה 08:00.",
    supportsDigest: true,
    roles: ["CANDIDATE", "EMPLOYER"],
  },
  {
    type: "APPLICATION",
    title: "מועמדות חדשה",
    body: "התראה למעסיק כשמועמד הגיש מועמדות לאחת מהמשרות שלו.",
    roles: ["EMPLOYER"],
  },
  {
    type: "APPLICATION_FROM_INVITE",
    title: "המועמד שהזמנת הגיש מועמדות",
    roles: ["EMPLOYER"],
  },
  {
    type: "INVITE",
    title: "הזמנה להגיש מועמדות",
    body: "מעסיק הזמין אותך להגיש מועמדות למשרה ספציפית.",
    roles: ["CANDIDATE"],
  },
  {
    type: "REJECTION",
    title: "דחיית מועמדות",
    roles: ["CANDIDATE"],
  },
  {
    type: "EXPIRY",
    title: "המשרה שהגשת אליה הסתיימה",
    roles: ["CANDIDATE"],
  },
  {
    type: "JOB_EXPIRING",
    title: "תוקף המשרה שלך עומד לפוג",
    body: "התראות 3 ימים ויום אחד לפני שהמשרה תפוג, כדי שתוכל לחדש בזמן.",
    roles: ["EMPLOYER"],
  },
  {
    type: "SUBSCRIPTION_EXPIRING",
    title: "המנוי שלך למאגר המועמדים עומד להסתיים",
    roles: ["EMPLOYER"],
  },
  {
    type: "PAYMENT_FAILED",
    title: "התשלום לא עבר",
    roles: ["EMPLOYER"],
  },
  {
    type: "SUPPORT_MESSAGE",
    title: "הודעה חדשה מצוות התמיכה",
    roles: ["CANDIDATE", "EMPLOYER"],
  },
  {
    type: "MESSAGE",
    title: "עדכון על מועמדות שלך",
    roles: ["CANDIDATE"],
  },
  {
    type: "PROFILE_NUDGE",
    title: "תזכורת השלמת פרופיל",
    roles: ["CANDIDATE"],
  },
  {
    type: "DB_PRICING_SWITCH",
    title: "מעבר של מאגר המועמדים למודל בתשלום",
    roles: ["EMPLOYER"],
  },
  {
    type: "APPLY_REMINDER",
    title: "תזכורת להגשת מועמדות",
    body: "מעסיק מזכיר לך להגיש מועמדות למשרה שמתאימה לך ועדיין לא הגשת אליה.",
    roles: ["CANDIDATE"],
  },
  {
    type: "APPLY_REMINDER_NUDGE",
    title: "המלצה לשגר תזכורת להגשת מועמדות",
    body: "תזכורת חד-פעמית יומיים אחרי פרסום משרה, אם עדיין לא שיגרת תזכורת למועמדים המתאימים.",
    roles: ["EMPLOYER"],
  },
];

type Props = {
  role: "CANDIDATE" | "EMPLOYER";
};

export default function NotificationPreferencesScreen({ role }: Props) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [whatsappConsent, setWhatsappConsent] = useState(true);
  const [prefs, setPrefs] = useState<Record<string, Pref>>({});

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/notifications/preferences", { cache: "no-store" });
        const payload = (await res.json()) as {
          preferences?: Pref[];
          whatsappConsent?: boolean;
        };
        if (!active) return;
        const byType: Record<string, Pref> = {};
        for (const p of payload.preferences ?? []) {
          byType[p.type] = p;
        }
        setPrefs(byType);
        setWhatsappConsent(Boolean(payload.whatsappConsent));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const getPref = (type: string): Pref =>
    prefs[type] ?? { type, emailEnabled: true, whatsappEnabled: whatsappConsent, timing: "IMMEDIATE" };

  const update = async (
    type: string,
    patch: Partial<Pick<Pref, "emailEnabled" | "whatsappEnabled" | "timing">>,
  ) => {
    setSaving(type);
    // Optimistic — flip locally, server will return the truth.
    setPrefs((prev) => ({ ...prev, [type]: { ...getPref(type), ...patch } }));
    try {
      const res = await fetch("/api/notifications/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, ...patch }),
      });
      const payload = (await res.json()) as { preference?: Pref; error?: string };
      if (!res.ok || !payload.preference) {
        throw new Error(payload.error ?? "save failed");
      }
      setPrefs((prev) => ({ ...prev, [type]: payload.preference! }));
    } catch (err) {
      console.error(err);
      toast.error("שמירת ההעדפה נכשלה.");
    } finally {
      setSaving(null);
    }
  };

  const visibleRows = ROWS.filter((row) => row.roles.includes(role));

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-6 sm:px-6 md:py-8" dir="rtl">
      <header className="text-right">
        <h1 className="text-xl font-semibold text-slate-900">העדפות התראות</h1>
        <p className="mt-1 text-sm text-slate-600">
          התראות בתוך האפליקציה תמיד פעילות. כאן אפשר לבחור אילו ערוצים נוספים
          (אימייל / וואטסאפ) להפעיל לכל סוג התראה, ומתי לקבל אותן.
        </p>
      </header>

      {!whatsappConsent ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
          וואטסאפ כבוי בפרופיל שלך - ניתן להפעיל אותו בעמוד הפרופיל. עד אז כל
          המתגי הוואטסאפ כאן נטרלים.
        </div>
      ) : null}

      <ul className="space-y-3">
        {visibleRows.map((row) => {
          const pref = getPref(row.type);
          const isSaving = saving === row.type;
          return (
            <li
              key={row.type}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{row.title}</p>
                  {row.body ? (
                    <p className="mt-1 text-xs text-slate-500">{row.body}</p>
                  ) : null}
                </div>
                {isSaving ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin text-slate-400" aria-hidden />
                ) : null}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-slate-700">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={pref.emailEnabled}
                    onChange={(e) => update(row.type, { emailEnabled: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-[#2146f5] focus:ring-[#2146f5]"
                  />
                  <span>אימייל</span>
                </label>
                <label className={`inline-flex items-center gap-2 ${whatsappConsent ? "cursor-pointer" : "opacity-50 cursor-not-allowed"}`}>
                  <input
                    type="checkbox"
                    disabled={!whatsappConsent}
                    checked={whatsappConsent && pref.whatsappEnabled}
                    onChange={(e) => update(row.type, { whatsappEnabled: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-[#2146f5] focus:ring-[#2146f5]"
                  />
                  <span>וואטסאפ</span>
                </label>
                {row.supportsDigest ? (
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600">
                    <span>תדירות:</span>
                    <select
                      value={pref.timing}
                      onChange={(e) => update(row.type, { timing: e.target.value as Timing })}
                      className="rounded-lg border border-slate-200 bg-[#F6F8FC] px-2 py-1 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                    >
                      <option value="IMMEDIATE">מיד</option>
                      <option value="DAILY_DIGEST">פעם ביום (08:00)</option>
                    </select>
                  </label>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
