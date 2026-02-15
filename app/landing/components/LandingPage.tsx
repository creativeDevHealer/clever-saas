"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  Layers,
  MessageSquare,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { Heebo } from "next/font/google";

const heebo = Heebo({
  subsets: ["latin", "hebrew"],
  weight: ["400", "500", "600", "700", "800"],
});

type LandingVariant = "candidate" | "employer";

type LandingPageProps = {
  variant: LandingVariant;
  onSignIn?: () => void;
  onSignUp?: () => void;
};

type Metric = {
  value: string;
  label: string;
};

type Card = {
  title: string;
  body: string;
};

type FaqItem = {
  q: string;
  a: string;
};

type LandingCopy = {
  heroKicker: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPrimary: string;
  heroSecondary: string;
  metrics: Metric[];
  flowTitle: string;
  steps: Card[];
  featureTitle: string;
  features: Card[];
  proofTitle: string;
  proofBody: string;
  highlightTitle: string;
  highlights: string[];
  faqTitle: string;
  faqItems: FaqItem[];
  finalTitle: string;
  finalBody: string;
  finalButton: string;
};

const contentByVariant: Record<LandingVariant, LandingCopy> = {
  candidate: {
    heroKicker: "Sales OS למועמדים",
    heroTitle: "מסלול מהיר לעבודה במכירות",
    heroSubtitle:
      "התאמה חכמה, תהליך שקוף ושיחה ישירה עם מגייסים. הכל במקום אחד, בלי בזבוז זמן.",
    heroPrimary: "מצאו משרה",
    heroSecondary: "לצפייה בדמו",
    metrics: [
      { value: "1,450+", label: "משרות פתוחות" },
      { value: "92%", label: "דיוק התאמה" },
      { value: "48h", label: "זמן לשיחה" },
    ],
    flowTitle: "תהליך קצר ומדויק",
    steps: [
      { title: "יוצרים פרופיל", body: "ניסיון, תחום ושכר מגדירים התאמות מדויקות." },
      { title: "מקבלים התאמות", body: "רק משרות שמתאימות לכם באמת." },
      { title: "מתקדמים מהר", body: "שיחה, משימות וסטטוס במקום אחד." },
    ],
    featureTitle: "יכולות המערכת",
    features: [
      { title: "דירוג התאמה", body: "אחוז התאמה ברור לכל משרה." },
      { title: "סינון מתקדם", body: "שכר, מיקום, ניסיון וסוג מכירה." },
      { title: "צ׳אט מובנה", body: "תקשורת מהירה מול מגייסים." },
      { title: "פרופיל דינמי", body: "עדכון כישורים והעדפות בקלות." },
      { title: "הודעות חכמות", body: "התראות על התאמות חדשות." },
      { title: "מעקב תהליך", body: "סטטוסים ושקיפות מלאה." },
    ],
    proofTitle: "למה זה עובד",
    proofBody:
      "מערכת אחת שמחברת בין מועמדים למשרות בצורה מדויקת, ומייצרת שיחות איכותיות מהר יותר.",
    highlightTitle: "חדר בקרה נקי",
    highlights: [
      "התאמות איכותיות",
      "תהליך מהיר",
      "שקיפות מול מגייסים",
      "הצעות רלוונטיות",
    ],
    faqTitle: "שאלות נפוצות",
    faqItems: [
      { q: "איך מתחילים?", a: "פותחים פרופיל ומגדירים ניסיון וזמינות." },
      { q: "איך נקבע אחוז התאמה?", a: "המערכת משקללת ניסיון, תחום ודרישות משרה." },
      { q: "אפשר לדבר ישירות עם מגייס?", a: "כן, צ׳אט מובנה זמין לכל משרה." },
      { q: "איך משדרגים פרופיל?", a: "מעדכנים כישורים והעדפות בתפריט האישי." },
    ],
    finalTitle: "הגיע הזמן לעבודה הבאה שלך",
    finalBody: "פתחו פרופיל וקבלו התאמות חכמות כבר היום.",
    finalButton: "התחילו עכשיו",
  },
  employer: {
    heroKicker: "Sales OS למעסיקים",
    heroTitle: "גיוס מכירות מדויק וממוקד",
    heroSubtitle:
      "מרכז בקרה חכם שמדרג התאמות, מסנן מועמדים ומקצר זמן גיוס עם תהליך ברור.",
    heroPrimary: "פתחו משרה",
    heroSecondary: "לצפייה בדמו",
    metrics: [
      { value: "12,800+", label: "מועמדים פעילים" },
      { value: "70%", label: "קיצור זמן גיוס" },
      { value: "4.8/5", label: "שביעות רצון" },
    ],
    flowTitle: "תהליך גיוס קצר",
    steps: [
      { title: "פותחים משרה", body: "מגדירים דרישות, תחום ושכר." },
      { title: "מסננים מועמדים", body: "מקבלים התאמות מדויקות בזמן אמת." },
      { title: "סוגרים מהר", body: "סטטוסים ושיחות במקום אחד." },
    ],
    featureTitle: "יכולות המערכת",
    features: [
      { title: "דירוג התאמה", body: "התאמות לפי פרמטרים שהוגדרו." },
      { title: "פילוח חכם", body: "סינון לפי סוג מכירה וניסיון." },
      { title: "צ׳אט מובנה", body: "תקשורת ישירה עם מועמדים." },
      { title: "דוחות ביצועים", body: "מדדים בזמן אמת." },
      { title: "ניהול צוות", body: "גישה מרובת משתמשים." },
      { title: "שקיפות מלאה", body: "מעקב תהליך במקום אחד." },
    ],
    proofTitle: "למה זה עובד",
    proofBody:
      "המערכת מאחדת סינון, התאמה וניהול תהליך – ומביאה גיוסים איכותיים מהר יותר.",
    highlightTitle: "חדר בקרה נקי",
    highlights: [
      "דיוק גבוה",
      "חיסכון בזמן",
      "תובנות גיוס",
      "תהליך מסודר",
    ],
    faqTitle: "שאלות נפוצות",
    faqItems: [
      { q: "איך מתחילים להעלות משרה?", a: "פותחים משרה ומגדירים דרישות." },
      { q: "האם ניתן להוסיף משתמשים לצוות?", a: "כן, ניתן להזמין חברי צוות נוספים." },
      { q: "איך עובד דירוג ההתאמה?", a: "דירוג לפי ניסיון, תחום ודרישות." },
      { q: "האם ניתן לקבל דוחות?", a: "כן, יש דוחות ונתונים בזמן אמת." },
    ],
    finalTitle: "הצעד הבא לגיוס חכם",
    finalBody: "העלו משרה, קבלו התאמות והתחילו שיחות היום.",
    finalButton: "פתחו משרה",
  },
};

export default function LandingPage({
  variant,
  onSignIn,
  onSignUp,
}: LandingPageProps) {
  const router = useRouter();
  const copy = contentByVariant[variant];
  const [openFaq, setOpenFaq] = useState(-1);
  const isEmployer = variant === "employer";

  const handleToggle = () => {
    router.push(isEmployer ? "/" : "/employer");
  };

  return (
    <main className={`${heebo.className} bg-[#F5F7FB] text-slate-900`} dir="rtl">
      <section className="relative overflow-hidden bg-[#0b1026] text-white">
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,#1c2557,transparent_55%)]" />
          <div className="absolute -right-56 top-[-160px] h-[620px] w-[620px] rounded-full bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.2),transparent_60%)] animate-glow" />
          <div className="absolute -left-40 bottom-[-140px] h-[480px] w-[480px] rounded-full bg-[conic-gradient(from_180deg_at_50%_50%,rgba(255,255,255,0.08),transparent_60%)] opacity-40" />
        </div>

        <div className="relative z-10 mx-auto max-w-6xl px-6 pb-24 pt-10">
          <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-white/70">
            <div className="flex items-center gap-5">
              <div className="text-lg font-semibold tracking-tight">
                clever<span className="text-[#2146f5]">.</span>
              </div>
              <nav className="hidden items-center gap-6 text-white/60 md:flex">
                <a href="#process">התהליך</a>
                <a href="#features">המערכת</a>
                <a href="#proof">למה אנחנו</a>
                <a href="#faq">שאלות נפוצות</a>
              </nav>
            </div>

            <button
              className="flex items-center gap-3 rounded-full border border-white/15 bg-white/10 px-3 py-2 transition hover:border-white/30"
              type="button"
              onClick={handleToggle}
            >
              <span className={isEmployer ? "text-white" : "text-white/60"}>למעסיק</span>
              <div className="relative h-5 w-10 rounded-full bg-white/15">
                <span
                  className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
                    isEmployer ? "translate-x-5" : "translate-x-1"
                  }`}
                />
              </div>
              <span className={!isEmployer ? "text-white" : "text-white/60"}>למועמד</span>
            </button>

            <div className="flex items-center gap-3">
              <button
                className="rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-white/80 transition hover:border-white/40"
                type="button"
                onClick={onSignIn}
              >
                התחברות
              </button>
              <button
                className="rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#0b1026]"
                type="button"
                onClick={onSignUp}
              >
                הרשמה
              </button>
            </div>
          </div>

          <div className="mt-16 grid gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
            <div className="text-right">
              <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-4 py-2 text-xs text-white/80 animate-fade-up">
                <Sparkles className="h-4 w-4" />
                {copy.heroKicker}
              </p>
              <h1
                className="mt-6 whitespace-pre-line text-3xl font-semibold leading-tight sm:text-4xl lg:text-5xl animate-fade-up"
                style={{ animationDelay: "80ms" }}
              >
                {copy.heroTitle}
              </h1>
              <p
                className="mt-5 max-w-xl text-sm leading-7 text-white/70 animate-fade-up"
                style={{ animationDelay: "140ms" }}
              >
                {copy.heroSubtitle}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4 animate-fade-up" style={{ animationDelay: "200ms" }}>
                <button
                  className="rounded-full bg-[#2146f5] px-8 py-3 text-sm font-semibold text-white shadow-[0_18px_40px_rgba(33,70,245,0.35)]"
                  type="button"
                  onClick={onSignUp}
                >
                  {copy.heroPrimary}
                </button>
                <a
                  className="rounded-full border border-white/30 px-8 py-3 text-sm font-semibold text-white"
                  href="#process"
                >
                  {copy.heroSecondary}
                </a>
              </div>
              <div className="mt-10 grid gap-4 sm:grid-cols-3">
                {copy.metrics.map((metric, index) => (
                  <div
                    key={metric.label}
                    className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4 animate-fade-up"
                    style={{ animationDelay: `${260 + index * 80}ms` }}
                  >
                    <p className="text-lg font-semibold text-white">{metric.value}</p>
                    <p className="text-xs text-white/60">{metric.label}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative">
              <div className="grid gap-4">
                <div className="rounded-[26px] border border-white/10 bg-white/10 p-5 shadow-[0_35px_90px_rgba(8,12,30,0.5)]">
                  <div className="flex items-center justify-between text-xs text-white/60">
                    <span>התאמה בזמן אמת</span>
                    <ArrowUpRight className="h-4 w-4" />
                  </div>
                  <div className="mt-4 grid gap-3">
                    {copy.features.map((item) => (
                      <div
                        key={item.title}
                        className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3"
                      >
                        <span className="text-sm text-white/80">{item.title}</span>
                        <span className="h-2 w-2 rounded-full bg-[#38bdf8]" />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-[26px] border border-white/10 bg-[#10183a] p-5 shadow-[0_35px_90px_rgba(8,12,30,0.5)]">
                  <div className="flex items-center justify-between text-xs text-white/60">
                    <span>{copy.highlightTitle}</span>
                    <Target className="h-4 w-4" />
                  </div>
                  <div className="mt-4 space-y-3">
                    {copy.highlights.map((item) => (
                      <div key={item} className="flex items-center gap-2 text-xs text-white/80">
                        <span className="h-2 w-2 rounded-full bg-[#22d3ee]" />
                        {item}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="absolute -left-12 -bottom-12 hidden rounded-3xl border border-white/10 bg-white/95 p-4 text-slate-900 shadow-[0_25px_60px_rgba(10,15,40,0.35)] lg:block animate-float-slow">
                <div className="flex items-center gap-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#eff4ff] text-[#2146f5]">
                    <Target className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">התאמה מדויקת</p>
                    <p className="text-xs text-slate-500">דירוג חכם בזמן אמת</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="process" className="relative -mt-14 pb-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid gap-6 rounded-[36px] border border-slate-100 bg-white p-8 shadow-[0_30px_80px_rgba(15,23,42,0.08)] lg:grid-cols-[0.45fr_0.55fr]">
            <div className="text-right">
              <p className="text-sm text-slate-500">{copy.flowTitle}</p>
              <h2 className="mt-3 text-2xl font-semibold text-slate-900">תהליך קצר ומדויק</h2>
              <p className="mt-4 text-sm leading-6 text-slate-500">
                כל שלב מעוצב כדי לחסוך זמן ולהעלות את איכות ההתאמות.
              </p>
            </div>
            <div className="grid gap-4">
              {copy.steps.map((step, index) => (
                <div
                  key={step.title}
                  className="flex items-start gap-4 rounded-2xl border border-slate-100 bg-[#f7f9ff] px-4 py-4"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2146f5] text-sm font-semibold text-white">
                    {index + 1}
                  </span>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-slate-900">{step.title}</p>
                    <p className="mt-1 text-xs text-slate-500">{step.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="pb-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid gap-8 lg:grid-cols-[0.6fr_0.4fr] lg:items-center">
            <div className="rounded-[32px] border border-slate-100 bg-white p-8 shadow-[0_20px_60px_rgba(15,23,42,0.08)]">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#eff4ff] text-[#2146f5]">
                  <Layers className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-slate-500">{copy.highlightTitle}</p>
                  <p className="text-lg font-semibold text-slate-900">חדר בקרה נקי</p>
                </div>
              </div>
              <p className="mt-4 text-sm text-slate-500">{copy.proofTitle}</p>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {copy.highlights.map((item) => (
                  <div
                    key={item}
                    className="rounded-2xl border border-slate-100 bg-[#f7f9ff] px-4 py-3 text-right text-sm text-slate-700"
                  >
                    {item}
                  </div>
                ))}
              </div>
            </div>
            <div className="grid gap-4">
              <p className="text-sm text-slate-500">{copy.featureTitle}</p>
              {copy.features.map((card) => (
                <div
                  key={card.title}
                  className="rounded-3xl border border-slate-100 bg-white px-6 py-6 shadow-[0_18px_40px_rgba(15,23,42,0.06)]"
                >
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="h-5 w-5 text-[#2146f5]" />
                    <p className="text-sm font-semibold text-slate-900">{card.title}</p>
                  </div>
                  <p className="mt-2 text-xs leading-6 text-slate-500">{card.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="proof" className="bg-white pb-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid gap-6 rounded-[36px] border border-slate-100 bg-[#f7f9ff] p-8 shadow-[0_24px_60px_rgba(15,23,42,0.08)] lg:grid-cols-[0.6fr_0.4fr]">
            <div className="text-right">
              <p className="text-sm text-slate-500">{copy.proofTitle}</p>
              <h3 className="mt-3 text-2xl font-semibold text-slate-900">{copy.heroTitle}</h3>
              <p className="mt-3 text-sm text-slate-500">{copy.proofBody}</p>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {copy.highlights.map((item) => (
                  <div key={item} className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-sm text-slate-700 shadow-sm">
                    <CheckCircle2 className="h-4 w-4 text-[#2146f5]" />
                    {item}
                  </div>
                ))}
              </div>
            </div>
            <div className="grid gap-4">
              {[{ icon: Users, label: "תהליכים", value: "12" }, { icon: MessageSquare, label: "שיחות", value: "+350" }, { icon: BarChart3, label: "התאמה", value: "86%" }].map((item) => (
                <div key={item.label} className="rounded-2xl bg-white px-5 py-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">{item.label}</span>
                    <item.icon className="h-4 w-4 text-slate-400" />
                  </div>
                  <p className="mt-2 text-2xl font-semibold text-slate-900">{item.value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="faq" className="bg-[#0b1026] py-20 text-white">
        <div className="mx-auto max-w-5xl px-6">
          <div className="text-center">
            <h2 className="text-2xl font-semibold sm:text-3xl">{copy.faqTitle}</h2>
            <p className="mt-3 text-sm text-white/70">כל מה שצריך לדעת כדי להתחיל לעבוד חכם.</p>
          </div>
          <div className="mt-10 space-y-4">
            {copy.faqItems.map((item, index) => {
              const isOpen = openFaq === index;
              return (
                <button
                  key={item.q}
                  className="w-full rounded-2xl border border-white/10 bg-white/5 px-6 py-4 text-right text-sm transition hover:border-white/30"
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? -1 : index)}
                >
                  <div className="flex items-center justify-between">
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-white/70 transition ${isOpen ? "rotate-180" : ""}`}
                    />
                  </div>
                  <div
                    className={`mt-3 text-xs text-white/70 transition-all ${
                      isOpen ? "max-h-32 opacity-100" : "max-h-0 opacity-0"
                    } overflow-hidden`}
                  >
                    {item.a}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section id="cta" className="bg-[#F5F7FB] pb-24 pt-20">
        <div className="mx-auto max-w-5xl px-6">
          <div className="rounded-[36px] border border-slate-100 bg-gradient-to-br from-white to-[#eef2ff] px-8 py-12 text-right shadow-[0_20px_60px_rgba(15,23,42,0.08)]">
            <h2 className="text-2xl font-semibold text-slate-900 sm:text-3xl">
              {copy.finalTitle}
            </h2>
            <p className="mt-3 text-sm text-slate-500">{copy.finalBody}</p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                className="rounded-full bg-[#2146f5] px-8 py-3 text-sm font-semibold text-white shadow-[0_20px_40px_rgba(33,70,245,0.3)]"
                type="button"
                onClick={onSignUp}
              >
                {copy.finalButton}
              </button>
              <button
                className="rounded-full border border-slate-200 px-8 py-3 text-sm font-semibold text-slate-700"
                type="button"
                onClick={onSignIn}
              >
                דברו איתנו
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
