"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  ChevronDown,
  LineChart,
  Mail,
  MessageSquare,
  Phone,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { Heebo } from "next/font/google";

const heebo = Heebo({
  subsets: ["latin", "hebrew"],
  weight: ["400", "500", "600", "700", "800"],
});

type LandingVariant = "candidate" | "employer";

type LandingPageProps = {
  variant: LandingVariant;
  onSignIn: () => void;
  onSignUp: () => void;
};

type Metric = {
  value: string;
  label: string;
};

type WorkflowStep = {
  title: string;
  body: string;
};

type Feature = {
  title: string;
  body: string;
  icon: typeof Search;
};

type FaqItem = {
  q: string;
  a: string;
};

type LandingCopy = {
  navItems: string[];
  heroTag: string;
  heroTitle: string;
  heroSubtitle: string;
  primaryCta: string;
  secondaryCta: string;
  metrics: Metric[];
  fastActions: string[];
  panelTitle: string;
  panelRows: string[];
  sectionTitle: string;
  sectionSubtitle: string;
  workflowSteps: WorkflowStep[];
  featuresTitle: string;
  featuresSubtitle: string;
  features: Feature[];
  proofTitle: string;
  proofBody: string;
  proofStats: Metric[];
  faqItems: FaqItem[];
  contactTitle: string;
  contactBody: string;
};

const contentByVariant: Record<LandingVariant, LandingCopy> = {
  employer: {
    navItems: ["יכולות", "תהליך", "לקוחות", "צור קשר"],
    heroTag: "Sales OS למעסיקים",
    heroTitle: "גיוס אנשי מכירות מדויק ומהיר",
    heroSubtitle:
      "פלטפורמה אחת לניהול כל תהליך הגיוס, מהתאמה חכמה ועד שיחה ישירה עם מועמדים איכותיים.",
    primaryCta: "פתחו משרה",
    secondaryCta: "צפייה בדמו",
    metrics: [
      { value: "12,800+", label: "מועמדים פעילים" },
      { value: "72%", label: "קיצור זמן גיוס" },
      { value: "4.8/5", label: "שביעות רצון" },
    ],
    fastActions: ["סינון מתקדם", "התאמה בזמן אמת", "צ'אט מובנה"],
    panelTitle: "פייפליין גיוס חכם",
    panelRows: [
      "דירוג התאמה לכל מועמד",
      "ניהול שלבי תהליך במקום אחד",
      "מעקב ביצועים בזמן אמת",
    ],
    sectionTitle: "תהליך ברור לצוותי גיוס",
    sectionSubtitle: "שלושה שלבים להפעלה מהירה ולתוצאות מדויקות יותר.",
    workflowSteps: [
      { title: "פותחים משרה", body: "מגדירים דרישות, שכר ויעדים." },
      { title: "מקבלים התאמות", body: "המערכת מדרגת מועמדים בזמן אמת." },
      { title: "סוגרים מהר", body: "שיחות, סטטוסים והחלטות בפאנל אחד." },
    ],
    featuresTitle: "יכולות ליבה",
    featuresSubtitle: "עיצוב נקי ורכיבי מוצר חזקים בסגנון Proven SaaS.",
    features: [
      {
        title: "חיפוש וסינון מדויק",
        body: "סינון לפי ניסיון, שכר, זמינות וסוג מכירה.",
        icon: Search,
      },
      {
        title: "ניהול תקשורת מובנה",
        body: "תכתובות ועדכונים מהירים בלי מעבר בין מערכות.",
        icon: MessageSquare,
      },
      {
        title: "דוחות ביצועים",
        body: "מדדי גיוס ויעילות בתצוגה אחת ברורה.",
        icon: LineChart,
      },
      {
        title: "אבטחת מידע",
        body: "גישה מאובטחת והרשאות לצוותים שונים.",
        icon: ShieldCheck,
      },
    ],
    proofTitle: "נתונים שמחזקים החלטות",
    proofBody:
      "כל רכיב בנוי למהירות עבודה, שיפור איכות התאמה וצמצום זמן עד סגירה.",
    proofStats: [
      { value: "39%", label: "יותר התאמות איכותיות" },
      { value: "2.1x", label: "עלייה בקצב ראיונות" },
      { value: "58%", label: "פחות זמן ניהולי" },
    ],
    faqItems: [
      {
        q: "כמה זמן לוקח להתחיל?",
        a: "ברוב המקרים אפשר להעלות משרה ראשונה תוך דקות בודדות.",
      },
      {
        q: "אפשר להוסיף משתמשים לצוות?",
        a: "כן. ניתן להוסיף משתמשים ולהגדיר הרשאות לפי תפקיד.",
      },
      {
        q: "איך מחשבים את דירוג ההתאמה?",
        a: "הדירוג מבוסס ניסיון, דרישות תפקיד ונתוני זמינות.",
      },
      {
        q: "האם ניתן לייצא נתונים?",
        a: "כן. אפשר להוציא דוחות מרכזיים ולהמשיך ניתוח חיצוני.",
      },
    ],
    contactTitle: "השאירו פרטים ונחזור אליכם",
    contactBody: "צוות המוצר יסייע לכם להטמיע תהליך גיוס יעיל ומדויק.",
  },
  candidate: {
    navItems: ["יכולות", "תהליך", "משרות", "צור קשר"],
    heroTag: "Sales OS למועמדים",
    heroTitle: "מסלול מהיר למשרת מכירות איכותית",
    heroSubtitle:
      "מערכת חכמה שמרכזת התאמות מדויקות, שקיפות מלאה בתהליך ותקשורת ישירה עם מגייסים.",
    primaryCta: "מצאו משרה",
    secondaryCta: "צפייה בדמו",
    metrics: [
      { value: "1,450+", label: "משרות פעילות" },
      { value: "91%", label: "דיוק התאמה" },
      { value: "48h", label: "זמן עד שיחה" },
    ],
    fastActions: ["משרות חדשות", "דירוג התאמה", "מעקב תהליך"],
    panelTitle: "לוח מועמד אישי",
    panelRows: [
      "הצעות מותאמות ברמת דיוק גבוהה",
      "סטטוס ברור לכל משרה",
      "שיחה מהירה עם מגייסים",
    ],
    sectionTitle: "תהליך חיפוש פשוט ומהיר",
    sectionSubtitle: "שלבים קצרים שיעזרו לכם להתקדם לעבודה הבאה.",
    workflowSteps: [
      { title: "יוצרים פרופיל", body: "ניסיון, תחום וזמינות." },
      { title: "מקבלים הצעות", body: "רק משרות שמתאימות לכם באמת." },
      { title: "מתקדמים לראיון", body: "תקשורת ישירה ועדכונים רציפים." },
    ],
    featuresTitle: "יכולות ליבה",
    featuresSubtitle: "עיצוב מקצועי וממשק חד שמתמקד במה שחשוב למועמד.",
    features: [
      {
        title: "משרות לפי התאמה",
        body: "חיפוש מהיר ודיוק גבוה בהתאם לפרופיל שלכם.",
        icon: Search,
      },
      {
        title: "שקיפות תהליך",
        body: "כל סטטוס מוצג בצורה ברורה ומעודכנת.",
        icon: MessageSquare,
      },
      {
        title: "תובנות התקדמות",
        body: "מעקב אחר ביצועים והמלצות לשיפור פרופיל.",
        icon: LineChart,
      },
      {
        title: "פרופיל מאובטח",
        body: "שליטה במידע ופרטיות מלאה לאורך כל הדרך.",
        icon: ShieldCheck,
      },
    ],
    proofTitle: "מנוע התאמה שמייצר תוצאות",
    proofBody:
      "השילוב בין דירוג חכם וממשק נקי עוזר לכם להתמקד רק בהזדמנויות הנכונות.",
    proofStats: [
      { value: "64%", label: "יותר פניות רלוונטיות" },
      { value: "2x", label: "מהירות תגובה ממגייסים" },
      { value: "83%", label: "שביעות רצון מועמדים" },
    ],
    faqItems: [
      {
        q: "איך מתחילים?",
        a: "נרשמים, משלימים פרופיל ומקבלים התאמות מיידיות.",
      },
      {
        q: "האם השירות ללא עלות למועמד?",
        a: "כן, חיפוש משרות וניהול תהליך זמינים ללא עלות למועמדים.",
      },
      {
        q: "האם אפשר לשנות העדפות?",
        a: "כן. ניתן לעדכן תחום, מיקום וזמינות בכל רגע.",
      },
      {
        q: "איך פונים למגייס?",
        a: "דרך הצ'אט המובנה במשרה עצמה לאחר התאמה.",
      },
    ],
    contactTitle: "השאירו פרטים ונעזור לכם להתחיל",
    contactBody: "נלווה אתכם ביצירת פרופיל איכותי ובהתקדמות מהירה למשרה מתאימה.",
  },
};

const brands = [
  "CLEVER",
  "PIPELINE",
  "MATCH",
  "INSIGHT",
  "SALES",
  "FOCUS",
  "GROWTH",
];

export default function LandingPage({
  variant,
  onSignIn,
  onSignUp,
}: LandingPageProps) {
  const router = useRouter();
  const copy = contentByVariant[variant];
  const [openFaqIndex, setOpenFaqIndex] = useState(0);
  const isEmployer = variant === "employer";

  return (
    <main
      className={`${heebo.className} overflow-x-hidden bg-[#EDF1F7] text-slate-900`}
      dir="rtl"
    >
      <section className="relative overflow-hidden bg-[#040a28] text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_10%_12%,rgba(32,93,255,0.25),transparent_38%),radial-gradient(circle_at_88%_8%,rgba(30,41,90,0.7),transparent_42%)]" />
        <div className="absolute inset-x-0 bottom-0 h-[1px] bg-white/10" />

        <div className="relative z-10 mx-auto max-w-7xl px-6 pb-20 pt-8">
          <header className="rounded-xl border border-white/10 bg-white/[0.03] px-5 py-3 backdrop-blur-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-6">
                <div className="text-2xl font-bold tracking-tight">
                  clever<span className="text-[#3f64ff]">.</span>
                </div>
                <nav className="hidden items-center gap-7 text-sm text-white/70 lg:flex">
                  {copy.navItems.map((item) => (
                    <a
                      key={item}
                      href="#"
                      className="transition-colors hover:text-white"
                    >
                      {item}
                    </a>
                  ))}
                </nav>
              </div>

              <div className="flex items-center gap-3">
                <div className="inline-flex rounded-lg border border-white/15 bg-white/[0.04] p-1 text-xs">
                  <button
                    type="button"
                    onClick={() => router.push("/employer")}
                    className={`rounded-md px-3 py-1.5 font-medium transition ${
                      isEmployer
                        ? "bg-white text-[#0a1235]"
                        : "text-white/70 hover:text-white"
                    }`}
                  >
                    למעסיקים
                  </button>
                  <button
                    type="button"
                    onClick={() => router.push("/")}
                    className={`rounded-md px-3 py-1.5 font-medium transition ${
                      !isEmployer
                        ? "bg-white text-[#0a1235]"
                        : "text-white/70 hover:text-white"
                    }`}
                  >
                    למועמדים
                  </button>
                </div>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="rounded-md border border-white/20 px-4 py-2 text-xs font-medium text-white/85 transition hover:border-white/40"
                >
                  התחברות
                </button>
                <button
                  type="button"
                  onClick={onSignUp}
                  className="rounded-md bg-[#2f57ff] px-4 py-2 text-xs font-semibold text-white shadow-[0_12px_28px_rgba(47,87,255,0.35)] transition hover:bg-[#4569ff]"
                >
                  הרשמה
                </button>
              </div>
            </div>
          </header>

          <div className="mt-12 grid gap-10 lg:grid-cols-[1.02fr_0.98fr] lg:items-center">
            <div className="animate-fade-up text-right">
              <p className="inline-flex items-center gap-2 rounded-md border border-white/10 bg-white/5 px-4 py-2 text-xs font-medium text-white/80">
                <Sparkles className="h-4 w-4 text-cyan-300" />
                {copy.heroTag}
              </p>
              <h1 className="mt-6 text-4xl font-semibold leading-tight text-white sm:text-5xl lg:text-6xl">
                {copy.heroTitle}
              </h1>
              <p className="mt-5 max-w-xl text-sm leading-7 text-white/70 sm:text-base">
                {copy.heroSubtitle}
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onSignUp}
                  className="rounded-md bg-[#2f57ff] px-7 py-3 text-sm font-semibold text-white shadow-[0_20px_45px_rgba(47,87,255,0.35)] transition hover:bg-[#4569ff]"
                >
                  {copy.primaryCta}
                </button>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="rounded-md border border-white/25 px-7 py-3 text-sm font-semibold text-white transition hover:border-white/45"
                >
                  {copy.secondaryCta}
                </button>
              </div>
              <div className="mt-8 grid gap-3 sm:grid-cols-3">
                {copy.metrics.map((metric, index) => (
                  <div
                    key={metric.label}
                    className="rounded-lg border border-white/10 bg-white/[0.04] px-4 py-3.5 backdrop-blur-sm animate-fade-up"
                    style={{ animationDelay: `${80 + index * 80}ms` }}
                  >
                    <div className="text-xl font-semibold text-white">
                      {metric.value}
                    </div>
                    <div className="mt-1 text-xs text-white/60">{metric.label}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative">
              <div className="rounded-xl border border-white/10 bg-gradient-to-b from-[#111c4a] to-[#0c1438] p-5 shadow-[0_35px_90px_rgba(2,6,23,0.6)] animate-fade-up">
                <div className="flex items-center justify-between text-xs text-white/60">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#22d3ee]" />
                    {copy.panelTitle}
                  </div>
                  <button
                    type="button"
                    className="rounded-md border border-white/15 bg-white/5 px-3 py-1 text-[11px] text-white/75 transition hover:border-white/30"
                  >
                    תצוגה חיה
                  </button>
                </div>

                <div className="mt-4 grid gap-3">
                  <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-xs text-white/70">
                    <Search className="h-4 w-4 text-cyan-300" />
                    חיפוש התאמות...
                  </div>
                  <div className="grid gap-2">
                    {copy.panelRows.map((row) => (
                      <div
                        key={row}
                        className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5"
                      >
                        <span className="text-xs text-white/80">{row}</span>
                        <CheckCircle2 className="h-4 w-4 text-cyan-300" />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {copy.fastActions.map((item) => (
                    <div
                      key={item}
                      className="rounded-md border border-white/10 bg-white/[0.05] px-3 py-1.5 text-[11px] text-white/75"
                    >
                      {item}
                    </div>
                  ))}
                </div>
              </div>

              <div className="absolute -bottom-7 -left-5 rounded-xl border border-slate-200/60 bg-white p-3 shadow-[0_20px_45px_rgba(15,23,42,0.2)] animate-float-slow">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#eaf0ff] text-[#2f57ff]">
                    <Zap className="h-4 w-4" />
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold text-slate-900">
                      התאמה מדויקת
                    </div>
                    <div className="text-xs text-slate-500">תוצאות בזמן אמת</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-slate-200/70 bg-white">
        <div className="mx-auto max-w-7xl overflow-hidden px-6 py-4">
          <div className="animate-ticker flex w-max gap-12 text-xs font-semibold tracking-[0.3em] text-slate-500">
            {brands.concat(brands).map((brand, index) => (
              <span key={`${brand}-${index}`}>{brand}</span>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#EDF1F7] py-16">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid gap-8 rounded-2xl border border-white/80 bg-white p-6 shadow-[0_24px_60px_rgba(15,23,42,0.07)] lg:grid-cols-[0.48fr_0.52fr]">
            <div className="text-right">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-600">
                {copy.sectionSubtitle}
              </p>
              <h2 className="mt-4 text-3xl font-semibold text-slate-900 sm:text-4xl">
                {copy.sectionTitle}
              </h2>
              <p className="mt-4 text-sm leading-6 text-slate-600">
                ממשק מהיר ומדויק שמאפשר להתחיל לעבוד מיד בלי עומס מיותר.
              </p>
            </div>
            <div className="grid gap-3.5">
              {copy.workflowSteps.map((step, index) => (
                <div
                  key={step.title}
                  className="rounded-lg border border-slate-100 bg-[#F7F9FD] px-4 py-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#2f57ff] text-xs font-semibold text-white">
                      {index + 1}
                    </span>
                    <div className="text-right">
                      <h3 className="text-base font-semibold text-slate-900">
                        {step.title}
                      </h3>
                      <p className="mt-1 text-sm text-slate-600">{step.body}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#060d2d] py-16 text-white">
        <div className="mx-auto max-w-7xl px-6">
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/50">
              {copy.featuresTitle}
            </p>
            <h2 className="mt-4 text-3xl font-semibold sm:text-4xl">
              תשתית מוצר נקייה ומודולרית
            </h2>
            <p className="mt-4 max-w-3xl text-sm text-white/70">
              {copy.featuresSubtitle}
            </p>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {copy.features.map((feature, index) => (
              <div
                key={feature.title}
                className="rounded-xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-sm transition hover:-translate-y-1 hover:border-white/20"
                style={{ animationDelay: `${80 + index * 70}ms` }}
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-cyan-300">
                    <feature.icon className="h-5 w-5" />
                  </span>
                  <h3 className="text-lg font-semibold">{feature.title}</h3>
                </div>
                <p className="mt-4 text-sm leading-6 text-white/70">{feature.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-[#EDF1F7] py-16">
        <div className="mx-auto grid max-w-7xl gap-6 px-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-100 bg-white p-6 shadow-[0_20px_50px_rgba(15,23,42,0.08)]">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-600">
              ביצועים
            </p>
            <h2 className="mt-4 text-3xl font-semibold text-slate-900">
              {copy.proofTitle}
            </h2>
            <p className="mt-4 text-sm leading-6 text-slate-600">{copy.proofBody}</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {copy.proofStats.map((item) => (
                <div key={item.label} className="rounded-lg border border-slate-100 bg-[#F7F9FD] px-4 py-3.5 text-right">
                  <div className="text-xl font-semibold text-slate-900">
                    {item.value}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">{item.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 bg-white p-6 shadow-[0_20px_50px_rgba(15,23,42,0.08)]">
            <div className="grid gap-3.5">
              <div className="flex items-center gap-3 rounded-lg bg-[#F7F9FD] px-4 py-3.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#eaf0ff] text-[#2f57ff]">
                  <Users className="h-5 w-5" />
                </span>
                <div className="text-right">
                  <div className="text-sm font-semibold text-slate-900">
                    צוותים עובדים מהר יותר
                  </div>
                  <div className="text-xs text-slate-600">
                    פחות עומס תפעולי ויותר החלטות מדויקות.
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-lg bg-[#F7F9FD] px-4 py-3.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#eaf0ff] text-[#2f57ff]">
                  <BriefcaseBusiness className="h-5 w-5" />
                </span>
                <div className="text-right">
                  <div className="text-sm font-semibold text-slate-900">
                    זרימת עבודה אחידה
                  </div>
                  <div className="text-xs text-slate-600">
                    לכל צוות, בכל שלב, עם שקיפות מלאה.
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 rounded-lg bg-[#F7F9FD] px-4 py-3.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#eaf0ff] text-[#2f57ff]">
                  <Building2 className="h-5 w-5" />
                </span>
                <div className="text-right">
                  <div className="text-sm font-semibold text-slate-900">
                    בנוי לסקייל ארגוני
                  </div>
                  <div className="text-xs text-slate-600">
                    רכיבים מודולריים שגדלים יחד עם הפעילות.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-[#060d2d] py-16 text-white">
        <div className="mx-auto max-w-5xl px-6">
          <div className="text-center">
            <h2 className="text-3xl font-semibold sm:text-4xl">שאלות נפוצות</h2>
            <p className="mt-3 text-sm text-white/70">
              תשובות קצרות לפני שמתחילים לעבוד.
            </p>
          </div>
          <div className="mt-8 space-y-3.5">
            {copy.faqItems.map((item, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <button
                  key={item.q}
                  type="button"
                  onClick={() => setOpenFaqIndex(isOpen ? -1 : index)}
                  className="w-full rounded-lg border border-white/10 bg-white/[0.04] px-5 py-3.5 text-right transition hover:border-white/20"
                >
                  <div className="flex items-center justify-between gap-3">
                    <ChevronDown
                      className={`h-4 w-4 text-white/70 transition ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                    <span className="text-sm font-medium">{item.q}</span>
                  </div>
                  <div
                    className={`overflow-hidden text-xs text-white/70 transition-all ${
                      isOpen ? "mt-3 max-h-24 opacity-100" : "max-h-0 opacity-0"
                    }`}
                  >
                    {item.a}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="bg-[#EDF1F7] pb-20 pt-16">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid gap-8 rounded-2xl border border-white/70 bg-white p-6 shadow-[0_24px_60px_rgba(15,23,42,0.08)] lg:grid-cols-[0.46fr_0.54fr]">
            <div className="order-2 rounded-xl border border-slate-100 bg-[#F7F9FD] p-5 lg:order-1">
              <form className="grid gap-4">
                <label className="text-xs font-medium text-slate-700">
                  שם מלא
                  <input
                    className="mt-2 h-11 w-full rounded-lg border border-transparent bg-white px-4 text-sm text-slate-800 placeholder:text-slate-500 focus:border-[#2f57ff] focus:outline-none"
                    placeholder="הזן שם מלא"
                    type="text"
                  />
                </label>
                <label className="text-xs font-medium text-slate-700">
                  כתובת מייל
                  <input
                    className="mt-2 h-11 w-full rounded-lg border border-transparent bg-white px-4 text-sm text-slate-800 placeholder:text-slate-500 focus:border-[#2f57ff] focus:outline-none"
                    placeholder="הזן כתובת מייל"
                    type="email"
                  />
                </label>
                <label className="text-xs font-medium text-slate-700">
                  נייד
                  <input
                    className="mt-2 h-11 w-full rounded-lg border border-transparent bg-white px-4 text-sm text-slate-800 placeholder:text-slate-500 focus:border-[#2f57ff] focus:outline-none"
                    placeholder="הזן מספר נייד"
                    type="tel"
                  />
                </label>
                <label className="text-xs font-medium text-slate-700">
                  נושא
                  <textarea
                    className="mt-2 min-h-[120px] w-full rounded-lg border border-transparent bg-white px-4 py-3 text-sm text-slate-800 placeholder:text-slate-500 focus:border-[#2f57ff] focus:outline-none"
                    placeholder="הקלידו כאן את נושא הפנייה..."
                  />
                </label>
                <button
                  type="button"
                  className="mt-1 h-11 rounded-lg bg-[#2f57ff] text-sm font-semibold text-white shadow-[0_16px_36px_rgba(47,87,255,0.3)] transition hover:bg-[#4569ff]"
                >
                  שליחה
                </button>
              </form>
            </div>

            <div className="order-1 text-right lg:order-2">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-600">
                יצירת קשר
              </p>
              <h2 className="mt-4 text-3xl font-semibold text-slate-900 sm:text-4xl">
                {copy.contactTitle}
              </h2>
              <p className="mt-4 max-w-md text-sm leading-6 text-slate-700">
                {copy.contactBody}
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-end gap-3">
                <a href="mailto:info@clever.com" className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs text-slate-600 shadow-[0_8px_20px_rgba(15,23,42,0.08)] transition hover:border-slate-300">
                  <Mail className="h-4 w-4 text-[#2f57ff]" />
                  info@clever.com
                </a>
                <a href="tel:+972503822282" className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs text-slate-600 shadow-[0_8px_20px_rgba(15,23,42,0.08)] transition hover:border-slate-300">
                  <Phone className="h-4 w-4 text-[#2f57ff]" />
                  0503-822282
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-[#040a28] py-8 text-white/65">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 text-xs">
          <div>© 2026 Clever</div>
          <div className="flex items-center gap-5">
            <Link href="#" className="transition hover:text-white">
              תנאי שימוש
            </Link>
            <Link href="#" className="transition hover:text-white">
              פרטיות
            </Link>
            <Link href="#" className="transition hover:text-white">
              נגישות
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
