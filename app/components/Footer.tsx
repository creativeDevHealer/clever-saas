import { Facebook, Instagram, Music2, Youtube } from "lucide-react";

const socialLinks = [
  {
    label: "YouTube",
    href: "#",
    Icon: Youtube,
  },
  {
    label: "Instagram",
    href: "#",
    Icon: Instagram,
  },
  {
    label: "TikTok",
    href: "#",
    Icon: Music2,
  },
  {
    label: "Facebook",
    href: "#",
    Icon: Facebook,
  },
];

export default function Footer() {
  return (
    <footer className="bg-[#0b0f2b] text-slate-200">
      <div className="flex w-full flex-col gap-12 px-6 py-14 sm:px-10 lg:px-16">
        <div className="flex flex-col gap-12 lg:grid lg:grid-cols-[1fr_1fr_1fr_1.2fr] lg:items-start lg:gap-10">
          <div className="min-w-[140px] text-right" dir="rtl">
            <h3 className="text-sm font-semibold text-white">עוד</h3>
            <ul className="mt-4 space-y-2 text-sm text-slate-300">
              <li>שאלות נפוצות</li>
              <li>יצירת קשר</li>
            </ul>
          </div>
          <div className="min-w-[180px] text-right" dir="rtl">
            <h3 className="text-sm font-semibold text-white">סוגי סוכני מכירות</h3>
            <ul className="mt-4 space-y-2 text-sm text-slate-300">
              <li>סוכן מכירות טלפוני</li>
              <li>סוכן מכירות שטח</li>
              <li>סוכן מכירות פרונטלי</li>
              <li>סוכן מכירות אונליין</li>
            </ul>
          </div>
          <div className="min-w-[160px] text-right" dir="rtl">
            <h3 className="text-sm font-semibold text-white">קישורים</h3>
            <ul className="mt-4 space-y-2 text-sm text-slate-300">
              <li>כל סוכני המכירות</li>
              <li>המדיניות שלי</li>
              <li>הצטרפות ל‑Clever</li>
              <li>כל המועמדים</li>
            </ul>
          </div>

          <div className="flex flex-col gap-4 text-right" dir="rtl">
            <span className="text-3xl font-semibold tracking-tight text-white" dir="ltr">
              clever<span className="text-[#2146f5]">.</span>
            </span>
            <p className="max-w-[360px] text-sm leading-7 text-slate-300">
              לורם איפסום דולור סיט אמט, קונסקטורר אדיפיסינג אלית. נומקו
              אדיפיסינג מאגנא, קלאסי קומפוסטר לדקוטה. לורם איפסום בלינדו סולי
              קומציץ, בריקנה נונסטי לפרומי.
            </p>
          </div>
        </div>

        <div className="h-px w-full bg-slate-500/50" />

        <div className="flex flex-col gap-6 text-sm text-slate-300 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 text-slate-200">
            {socialLinks.map(({ Icon, href, label }) => (
              <a
                key={label}
                href={href}
                aria-label={label}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-400/70 transition hover:border-white hover:text-white"
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </a>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-sm text-slate-300" dir="rtl">
            <span dir="ltr">© 2025 Clever</span>
            <span>תנאי שימוש</span>
            <span>פרטיות</span>
            <span>נגישות</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
