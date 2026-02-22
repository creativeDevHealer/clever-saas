"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  Bell,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronDown,
  LineChart,
  Mail,
  MessageSquare,
  Phone,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { Sora } from "next/font/google";

const sora = Sora({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

type LandingVariant = "candidate" | "employer";

type LandingPageProps = {
  variant: LandingVariant;
  onSignIn: () => void;
  onSignUp: () => void;
};

type HeroMetric = {
  label: string;
  value: string;
};

type ProcessStep = {
  title: string;
  body: string;
};

type FeatureItem = {
  title: string;
  body: string;
  icon: typeof Search;
};

type FaqItem = {
  question: string;
  answer: string;
};

type LandingCopy = {
  navItems: Array<{ label: string; href: string }>;
  badge: string;
  title: string;
  subtitle: string;
  ctaPrimary: string;
  metrics: HeroMetric[];
  boardTitle: string;
  boardItems: string[];
  processTitle: string;
  processSubtitle: string;
  processSteps: ProcessStep[];
  featureTitle: string;
  featureSubtitle: string;
  features: FeatureItem[];
  faqTitle: string;
  faqSubtitle: string;
  faqs: FaqItem[];
  contactTitle: string;
  contactBody: string;
};

const copyByVariant: Record<LandingVariant, LandingCopy> = {
  candidate: {
    navItems: [
      { label: "Process", href: "#process" },
      { label: "Features", href: "#features" },
      { label: "FAQ", href: "#faq" },
      { label: "Contact", href: "#contact" },
    ],
    badge: "Candidate OS",
    title: "Find the right sales role with a transparent matching workflow",
    subtitle:
      "Complete your profile once, get ranked job matches in real time, and manage every conversation from one clean workspace.",
    ctaPrimary: "Start onboarding",
    metrics: [
      { label: "Active sales jobs", value: "1,450+" },
      { label: "Average fit precision", value: "91%" },
      { label: "Time to first response", value: "48h" },
    ],
    boardTitle: "Your candidate workspace",
    boardItems: [
      "Required criteria profile (10/10) with live recalculation",
      "Optional one-time professional sales assessment",
      "Applied jobs timeline and messaging in one place",
    ],
    processTitle: "Candidate Flow",
    processSubtitle:
      "A four-step onboarding that captures required criteria and optional profile enrichment.",
    processSteps: [
      {
        title: "Select role and complete account setup",
        body: "Choose candidate flow and create your base account profile.",
      },
      {
        title: "Complete all 10 mandatory criteria",
        body: "Required fields power the compatibility score for every job.",
      },
      {
        title: "Add optional profile depth",
        body: "Achievements, files, and optional one-time assessment.",
      },
      {
        title: "Start receiving matched opportunities",
        body: "Review fit score, apply, and message employers directly.",
      },
    ],
    featureTitle: "Built For Sales Candidates",
    featureSubtitle:
      "Every component focuses on clarity, speed, and better job fit decisions.",
    features: [
      {
        title: "Compatibility-first matching",
        body: "Every role displays fit percentage based on mandatory criteria.",
        icon: Target,
      },
      {
        title: "One view for applications",
        body: "Track submitted applications, statuses, and next actions.",
        icon: BriefcaseBusiness,
      },
      {
        title: "Built-in recruiter messaging",
        body: "No context switching between external communication channels.",
        icon: MessageSquare,
      },
      {
        title: "Assessment insight panel",
        body: "Compare your score vs national average without pass/fail labels.",
        icon: LineChart,
      },
    ],
    faqTitle: "Frequently Asked Questions",
    faqSubtitle: "Key answers before starting the candidate flow.",
    faqs: [
      {
        question: "Is the assessment mandatory?",
        answer:
          "No. It is optional, but recommended to improve profile visibility and provide deeper insights.",
      },
      {
        question: "Can I retake the assessment?",
        answer:
          "Currently no. It is one-time only, and results remain fixed after submission.",
      },
      {
        question: "Do updates affect my match scores?",
        answer:
          "Yes. Changes in mandatory criteria trigger real-time recalculation of compatibility.",
      },
      {
        question: "Can I update my profile later?",
        answer:
          "Yes. You can edit profile details anytime, except completed assessment results.",
      },
    ],
    contactTitle: "Need help with setup?",
    contactBody:
      "Share your details and we will guide you through onboarding and profile optimization.",
  },
  employer: {
    navItems: [
      { label: "Process", href: "#process" },
      { label: "Features", href: "#features" },
      { label: "FAQ", href: "#faq" },
      { label: "Contact", href: "#contact" },
    ],
    badge: "Employer OS",
    title: "Hire sales talent faster with requirement-driven matching",
    subtitle:
      "Open jobs with mandatory matching criteria, publish through payment-gated plans, and manage pipeline decisions from one dashboard.",
    ctaPrimary: "Create employer account",
    metrics: [
      { label: "Active candidate profiles", value: "12,800+" },
      { label: "Faster shortlist creation", value: "72%" },
      { label: "Employer satisfaction", value: "4.8/5" },
    ],
    boardTitle: "Recruitment control center",
    boardItems: [
      "10 mandatory criteria required for each posting",
      "Draft postings do not consume quota",
      "Publishing is unlocked only after subscription payment",
    ],
    processTitle: "Employer Flow",
    processSubtitle:
      "A two-step onboarding focused on company setup and posting package activation.",
    processSteps: [
      {
        title: "Select employer role and account context",
        body: "Choose company flow and define account ownership details.",
      },
      {
        title: "Complete company and subscription setup",
        body: "Configure package, duration, and posting management constraints.",
      },
      {
        title: "Create draft posting with required criteria",
        body: "Posting remains draft until all mandatory fields are complete.",
      },
      {
        title: "Publish after payment and manage pipeline",
        body: "Open position becomes live and candidate matching starts instantly.",
      },
    ],
    featureTitle: "Built For Recruiters",
    featureSubtitle:
      "Professional workflow components aligned with posting lifecycle rules.",
    features: [
      {
        title: "Payment-gated publishing",
        body: "Publish actions are blocked until a valid posting package is active.",
        icon: ShieldCheck,
      },
      {
        title: "Clear posting lifecycle",
        body: "Draft, pending payment, live, and expired states are explicitly managed.",
        icon: CheckCircle2,
      },
      {
        title: "Candidate search workspace",
        body: "Filter by role type, salary, availability, and profile readiness.",
        icon: Search,
      },
      {
        title: "Messaging and shortlist control",
        body: "Move candidates through stages and communicate from one panel.",
        icon: Users,
      },
    ],
    faqTitle: "Frequently Asked Questions",
    faqSubtitle: "Critical platform rules and posting constraints.",
    faqs: [
      {
        question: "Can I publish without a package?",
        answer:
          "No. A posting can move live only after payment confirmation on a valid package.",
      },
      {
        question: "Do draft jobs consume posting quota?",
        answer:
          "No. Draft postings remain free and do not reduce your purchased posting credits.",
      },
      {
        question: "Can I pause a live posting?",
        answer:
          "No. Live postings currently cannot be paused/frozen. They remain live until expiry.",
      },
      {
        question: "What if criteria are incomplete?",
        answer:
          "The job remains draft until all 10 mandatory criteria are completed.",
      },
    ],
    contactTitle: "Design your hiring setup with us",
    contactBody:
      "We can help your team configure posting workflow, package strategy, and dashboard rollout.",
  },
};

export default function LandingPage({
  variant,
  onSignIn,
  onSignUp,
}: LandingPageProps) {
  const router = useRouter();
  const copy = copyByVariant[variant];
  const [openFaqIndex, setOpenFaqIndex] = useState(0);
  const [formState, setFormState] = useState({
    fullName: "",
    email: "",
    phone: "",
    message: "",
  });
  const [submitted, setSubmitted] = useState(false);

  const isEmployer = variant === "employer";

  const processCards = useMemo(
    () =>
      copy.processSteps.map((step, index) => ({
        ...step,
        id: index + 1,
      })),
    [copy.processSteps],
  );

  return (
    <main className={`${sora.className} bg-[#f4f6fb] text-slate-900`}>
      <section className="relative overflow-hidden bg-[linear-gradient(130deg,#050b2b_12%,#0c1a52_62%,#153481_100%)] text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_10%,rgba(72,133,255,0.3),transparent_30%),radial-gradient(circle_at_85%_5%,rgba(97,222,255,0.18),transparent_34%)]" />
        <div className="absolute inset-x-0 top-0 h-[1px] bg-white/15" />

        <div className="relative mx-auto max-w-7xl px-6 pb-20 pt-8">
          <header className="rounded-2xl border border-white/15 bg-white/5 px-5 py-3 backdrop-blur-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-7">
                <span className="text-2xl font-semibold tracking-tight">
                  clever<span className="text-[#3f64ff]">.</span>
                </span>
                <nav className="hidden items-center gap-5 text-sm text-white/70 md:flex">
                  {copy.navItems.map((item) => (
                    <a key={item.href} href={item.href} className="transition hover:text-white">
                      {item.label}
                    </a>
                  ))}
                </nav>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-full border border-white/20 bg-white/5 p-1 text-xs">
                  <button
                    type="button"
                    onClick={() => router.push("/")}
                    className={`rounded-full px-3 py-1.5 font-medium transition ${
                      !isEmployer ? "bg-white text-[#0c1847]" : "text-white/70 hover:text-white"
                    }`}
                  >
                    Candidate
                  </button>
                  <button
                    type="button"
                    onClick={() => router.push("/employer")}
                    className={`rounded-full px-3 py-1.5 font-medium transition ${
                      isEmployer ? "bg-white text-[#0c1847]" : "text-white/70 hover:text-white"
                    }`}
                  >
                    Employer
                  </button>
                </div>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="rounded-full border border-white/30 px-4 py-2 text-xs font-medium text-white/90"
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={onSignUp}
                  className="rounded-full bg-[#2f57ff] px-4 py-2 text-xs font-semibold text-white shadow-[0_16px_35px_rgba(47,87,255,0.35)]"
                >
                  Sign up
                </button>
              </div>
            </div>
          </header>

          <div className="mt-14 grid gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
            <div className="animate-fade-up">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-medium text-white/85">
                <Sparkles className="h-4 w-4 text-cyan-300" />
                {copy.badge}
              </span>
              <h1 className="mt-6 max-w-2xl text-4xl font-semibold leading-tight sm:text-5xl">
                {copy.title}
              </h1>
              <p className="mt-5 max-w-2xl text-sm leading-7 text-white/70 sm:text-base">
                {copy.subtitle}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => router.push("/onboarding")}
                  className="inline-flex items-center gap-2 rounded-full bg-[#2f57ff] px-6 py-3 text-sm font-semibold text-white shadow-[0_18px_40px_rgba(47,87,255,0.38)]"
                >
                  {copy.ctaPrimary}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-9 grid gap-3 sm:grid-cols-3">
                {copy.metrics.map((item, index) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-white/15 bg-white/[0.06] px-4 py-4 backdrop-blur-sm animate-fade-up"
                    style={{ animationDelay: `${index * 90 + 90}ms` }}
                  >
                    <p className="text-2xl font-semibold">{item.value}</p>
                    <p className="mt-1 text-xs text-white/65">{item.label}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative animate-fade-up">
              <div className="rounded-3xl border border-white/15 bg-[#0e1b4f]/90 p-6 shadow-[0_45px_100px_rgba(2,9,35,0.65)] backdrop-blur-sm">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-white">{copy.boardTitle}</p>
                  <Bell className="h-4 w-4 text-cyan-300" />
                </div>
                <div className="mt-5 space-y-3">
                  {copy.boardItems.map((item) => (
                    <div
                      key={item}
                      className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 text-cyan-300" />
                      <p className="text-sm text-white/80">{item}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="animate-float-slower absolute -bottom-8 -left-6 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-[0_25px_50px_rgba(15,23,42,0.2)]">
                <p className="text-sm font-semibold text-slate-900">Live scoring active</p>
                <p className="text-xs text-slate-500">Updates recalculate fit percentages instantly</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="process" className="bg-[#f4f6fb] py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
              {copy.processTitle}
            </p>
            <h2 className="mt-4 text-3xl font-semibold text-slate-900 sm:text-4xl">
              Requirement-driven onboarding flow
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-slate-600">
              {copy.processSubtitle}
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {processCards.map((step) => (
              <article
                key={step.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_18px_45px_rgba(15,23,42,0.06)]"
              >
                <div className="flex items-start gap-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#e9eeff] text-sm font-semibold text-[#2247e4]">
                    {step.id}
                  </span>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{step.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{step.body}</p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="features" className="bg-[#070f33] py-20 text-white">
        <div className="mx-auto max-w-7xl px-6">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/45">
              {copy.featureTitle}
            </p>
            <h2 className="mt-4 text-3xl font-semibold sm:text-4xl">
              Clean component system, real workflow behavior
            </h2>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-white/70">
              {copy.featureSubtitle}
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {copy.features.map((feature, index) => (
              <article
                key={feature.title}
                className="rounded-2xl border border-white/12 bg-white/[0.05] p-5 backdrop-blur-sm transition hover:-translate-y-1 hover:border-white/25"
                style={{ animationDelay: `${80 + index * 70}ms` }}
              >
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-cyan-300">
                    <feature.icon className="h-5 w-5" />
                  </span>
                  <h3 className="text-base font-semibold">{feature.title}</h3>
                </div>
                <p className="mt-3 text-sm leading-6 text-white/70">{feature.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="bg-[#f4f6fb] py-20">
        <div className="mx-auto max-w-4xl px-6">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
              {copy.faqTitle}
            </p>
            <h2 className="mt-4 text-3xl font-semibold text-slate-900 sm:text-4xl">
              Common implementation questions
            </h2>
            <p className="mt-4 text-sm text-slate-600">{copy.faqSubtitle}</p>
          </div>
          <div className="mt-8 space-y-3">
            {copy.faqs.map((item, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <button
                  key={item.question}
                  type="button"
                  onClick={() => setOpenFaqIndex(isOpen ? -1 : index)}
                  className="w-full rounded-2xl border border-slate-200 bg-white px-5 py-4 text-left shadow-[0_10px_25px_rgba(15,23,42,0.05)]"
                >
                  <span className="flex items-center justify-between gap-4">
                    <span className="text-sm font-semibold text-slate-900">{item.question}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-slate-500 transition-transform ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </span>
                  <span
                    className={`block overflow-hidden text-sm leading-6 text-slate-600 transition-all ${
                      isOpen ? "mt-3 max-h-24 opacity-100" : "max-h-0 opacity-0"
                    }`}
                  >
                    {item.answer}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section id="contact" className="bg-[#f4f6fb] pb-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid gap-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-[0_28px_60px_rgba(15,23,42,0.08)] lg:grid-cols-[0.54fr_0.46fr]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-500">
                Contact
              </p>
              <h2 className="mt-4 text-3xl font-semibold text-slate-900 sm:text-4xl">
                {copy.contactTitle}
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-7 text-slate-600">{copy.contactBody}</p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href="mailto:info@clever.com"
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-[#f8faff] px-4 py-2 text-xs font-medium text-slate-700"
                >
                  <Mail className="h-4 w-4 text-[#2447e6]" />
                  info@clever.com
                </a>
                <a
                  href="tel:+972503822282"
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-[#f8faff] px-4 py-2 text-xs font-medium text-slate-700"
                >
                  <Phone className="h-4 w-4 text-[#2447e6]" />
                  +972 50-382-2282
                </a>
              </div>
            </div>

            <form
              className="rounded-2xl border border-slate-200 bg-[#f8faff] p-5"
              onSubmit={(event) => {
                event.preventDefault();
                setSubmitted(true);
              }}
            >
              <div className="grid gap-4">
                <label className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                  Full name
                  <input
                    required
                    type="text"
                    value={formState.fullName}
                    onChange={(event) =>
                      setFormState((prev) => ({ ...prev, fullName: event.target.value }))
                    }
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                  />
                </label>
                <label className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                  Email
                  <input
                    required
                    type="email"
                    value={formState.email}
                    onChange={(event) =>
                      setFormState((prev) => ({ ...prev, email: event.target.value }))
                    }
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                  />
                </label>
                <label className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                  Phone
                  <input
                    required
                    type="tel"
                    value={formState.phone}
                    onChange={(event) =>
                      setFormState((prev) => ({ ...prev, phone: event.target.value }))
                    }
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                  />
                </label>
                <label className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                  Message
                  <textarea
                    required
                    rows={4}
                    value={formState.message}
                    onChange={(event) =>
                      setFormState((prev) => ({ ...prev, message: event.target.value }))
                    }
                    className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                  />
                </label>
                <button
                  type="submit"
                  className="h-11 rounded-xl bg-[#2146f5] text-sm font-semibold text-white shadow-[0_16px_34px_rgba(33,70,245,0.3)]"
                >
                  Send request
                </button>
                {submitted ? (
                  <p className="text-xs font-medium text-[#0f8f7d]">
                    Thanks. We received your request and will contact you shortly.
                  </p>
                ) : null}
              </div>
            </form>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white py-7">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-6 text-xs text-slate-500">
          <p>© 2026 Clever. Frontend prototype.</p>
          <div className="flex items-center gap-4">
            <Link href="#" className="transition hover:text-slate-700">
              Terms
            </Link>
            <Link href="#" className="transition hover:text-slate-700">
              Privacy
            </Link>
            <Link href="#" className="transition hover:text-slate-700">
              Accessibility
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
