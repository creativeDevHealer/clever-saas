"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, X } from "lucide-react";

type Chip = {
  id: string;
  label: string;
  selected?: boolean;
};

const agentTypeOptions = [
  "סוכן טלפוני",
  "סוכן פרונטלי",
  "סוכן שטח",
  "מנהל",
  "סוכן דיגיטל מדיה",
  "סוכן טלפוני משולב מדיה",
];

const availabilityOptions = [
  "התחלה מיידית",
  "זמינות תוך שבוע",
  "זמינות תוך שבועיים",
  "זמינות תוך חודש",
  "זמינות מעל חודש",
];

const initialChips: Chip[] = [
  { id: "all-leads", label: "כל סוגי הלידים" },
  { id: "hot-leads", label: "לידים חמים" },
  { id: "cold-leads", label: "לידים קרים" },
  { id: "self-source", label: "לידים מאגר עצמי" },
  { id: "retention", label: "לידים ריטנשן" },
  { id: "student-shift", label: "משמרת לסטודנט" },
  { id: "hybrid", label: "משרה היברידית" },
  { id: "boutique", label: "עבודה בוטיק" },
  { id: "gym", label: "חדר כושר" },
  { id: "cibus", label: "סיבוס" },
  { id: "study-fund", label: "קרן השתלמות" },
  { id: "relocation", label: "רילוקיישן" },
  { id: "corporation", label: "תאגיד" },
  { id: "boutique-company", label: "חברת בוטיק" },
  { id: "small-company", label: "חברה קטנה" },
  { id: "large-company", label: "חברה גדולה" },
];

export default function CandidateOnboardingStepTwo() {
  const router = useRouter();
  const [agentType, setAgentType] = useState(agentTypeOptions[0]);
  const [agentTypeOpen, setAgentTypeOpen] = useState(false);
  const [availability, setAvailability] = useState(availabilityOptions[0]);
  const [availabilityOpen, setAvailabilityOpen] = useState(false);
  const [chips, setChips] = useState(
    initialChips.map((chip) => ({
      ...chip,
      selected: chip.selected ?? false,
    })),
  );
  const agentTypeRef = useRef<HTMLDivElement>(null);
  const availabilityRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        agentTypeOpen &&
        agentTypeRef.current &&
        !agentTypeRef.current.contains(event.target as Node)
      ) {
        setAgentTypeOpen(false);
      }
      if (
        availabilityOpen &&
        availabilityRef.current &&
        !availabilityRef.current.contains(event.target as Node)
      ) {
        setAvailabilityOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [agentTypeOpen]);

  const toggleChip = (id: string) => {
    setChips((prev) =>
      prev.map((chip) =>
        chip.id === id ? { ...chip, selected: !chip.selected } : chip,
      ),
    );
  };

  return (
    <div className="min-h-screen bg-[#F7F8FB] font-sans text-slate-900">
      <div className="flex min-h-screen flex-col lg:flex-row">
        <section className="flex flex-1 flex-col px-10 py-12 sm:px-14 lg:px-16">
          <div className="flex items-center justify-start">
            <span
              className="text-[28px] font-semibold tracking-tight text-[#0b133a]"
              dir="ltr"
            >
              clever<span className="text-[#2146f5]">.</span>
            </span>
          </div>

          <div className="mx-auto mt-20 w-full max-w-[560px] text-center" dir="rtl">
            <p className="text-[32px] font-semibold text-slate-900 sm:text-[36px]">
              פרטים אישיים
            </p>
          </div>

          <form className="mx-auto mt-10 w-full max-w-[560px] space-y-5" dir="rtl">
            <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
              <span>שם פרטי</span>
              <input
                type="text"
                className="h-12 rounded-2xl bg-[#EFF3F8] px-4 text-right text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              />
            </label>

            <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
              <span>שם משפחה</span>
              <input
                type="text"
                className="h-12 rounded-2xl bg-[#EFF3F8] px-4 text-right text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              />
            </label>

            <label className="flex flex-col gap-2 text-right text-sm font-medium text-slate-700">
              <span>מספר נייד</span>
              <input
                type="tel"
                defaultValue="0"
                className="h-12 rounded-2xl bg-[#EFF3F8] px-4 text-right text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              />
              <span className="text-[11px] font-medium text-red-500">
                מספר נייד לא תקין
              </span>
            </label>

            <div className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
              <span>סוג סוכן</span>
              <div className="relative" ref={agentTypeRef}>
                <button
                  type="button"
                  className="flex h-12 w-full items-center justify-between rounded-2xl bg-[#EFF3F8] px-4 text-sm text-slate-600"
                  dir="rtl"
                  onClick={() => setAgentTypeOpen((prev) => !prev)}
                >
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-500 transition ${
                      agentTypeOpen ? "rotate-180" : ""
                    }`}
                  />
                  <span className="flex-1 text-right text-slate-600">
                    {agentType}
                  </span>
                </button>
                {agentTypeOpen && (
                  <div
                    className="absolute right-0 top-[54px] z-10 w-full overflow-hidden rounded-2xl border border-slate-200 bg-white text-right shadow-[0_18px_45px_rgba(15,23,42,0.12)]"
                    dir="rtl"
                  >
                    {agentTypeOptions.map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => {
                          setAgentType(option);
                          setAgentTypeOpen(false);
                        }}
                        className={`flex w-full items-center justify-start px-4 py-2 text-right text-sm transition ${
                          option === agentType
                            ? "bg-[#4C8DFF] text-white"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
              <span>זמינות לתחילת עבודה</span>
              <div className="relative" ref={availabilityRef}>
                <button
                  type="button"
                  className="flex h-12 w-full items-center justify-between rounded-2xl bg-[#EFF3F8] px-4 text-sm text-slate-600"
                  dir="rtl"
                  onClick={() => setAvailabilityOpen((prev) => !prev)}
                >
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-500 transition ${
                      availabilityOpen ? "rotate-180" : ""
                    }`}
                  />
                  <span className="flex-1 text-right text-slate-600">
                    {availability}
                  </span>
                </button>
                {availabilityOpen && (
                  <div
                    className="absolute right-0 top-[54px] z-10 w-full overflow-hidden rounded-2xl border border-slate-200 bg-white text-right shadow-[0_18px_45px_rgba(15,23,42,0.12)]"
                    dir="rtl"
                  >
                    {availabilityOptions.map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => {
                          setAvailability(option);
                          setAvailabilityOpen(false);
                        }}
                        className={`flex w-full items-center justify-start px-4 py-2 text-right text-sm transition ${
                          option === availability
                            ? "bg-[#4C8DFF] text-white"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
              <span>ציפיות שכר בסיס החל מ -</span>
              <input
                type="text"
                className="h-12 rounded-2xl bg-[#EFF3F8] px-4 text-right text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              />
            </label>

            <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
              <span>שכר כולל החל מ -</span>
              <input
                type="text"
                className="h-12 rounded-2xl bg-[#EFF3F8] px-4 text-right text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              />
            </label>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
                <span>עיר מגורים</span>
                <input
                  type="text"
                  placeholder="מיקום העיר"
                  className="h-12 rounded-2xl bg-[#EFF3F8] px-4 text-right text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
                />
              </label>
              <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
                <span>אזור בארץ</span>
                <input
                  type="text"
                  placeholder="אזור בארץ"
                  className="h-12 rounded-2xl bg-[#EFF3F8] px-4 text-right text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
                <span>היקף משרה</span>
                <input
                  type="text"
                  placeholder="היקף משרה"
                  className="h-12 rounded-2xl bg-[#EFF3F8] px-4 text-right text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
                />
              </label>
              <label className="flex flex-col gap-3 text-right text-sm font-medium text-slate-700">
                <span>צורת העסקה</span>
                <input
                  type="text"
                  placeholder="צורת העסקה"
                  className="h-12 rounded-2xl bg-[#EFF3F8] px-4 text-right text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
                />
              </label>
            </div>
          </form>

          <div className="mx-auto mt-10 w-full max-w-[560px] text-center" dir="rtl">
            <h3 className="text-xl font-semibold text-slate-900">ציפיות סוכן</h3>
            <p className="mt-2 text-xs leading-6 text-slate-500">
              ניתן לבחור יותר מתנאי אחד. דולור סיט אמט, קונסקטורר אדיפיסינג אלית,
              סד אלקון קומציץ.
            </p>
          </div>

          <div className="mx-auto mt-6 w-full max-w-[560px]" dir="rtl">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {chips.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => toggleChip(chip.id)}
                  className={`flex items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition ${
                    chip.selected
                      ? "border border-[#2146f5] text-[#2146f5] bg-white"
                      : "bg-[#E9EEFF] text-[#2E4BD8]"
                  }`}
                >
                  {chip.selected && <X className="h-3.5 w-3.5" />}
                  <span>{chip.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="mx-auto mt-12 flex w-full max-w-[560px] items-center gap-4" dir="ltr">
            <button
              className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-10 text-sm font-semibold text-white"
              type="button"
              onClick={() => router.push("/onboarding/candidate/step-3")}
            >
              <span dir="rtl">המשך</span>
            </button>
            <button
              className="inline-flex h-11 items-center justify-center rounded-full border border-[#2146f5] px-10 text-sm font-semibold text-[#2146f5]"
              type="button"
              onClick={() => router.push("/onboarding")}
            >
              <span dir="rtl">חזור</span>
            </button>
          </div>
        </section>

        <aside className="relative flex min-h-[320px] flex-[0_0_38%] items-start justify-end overflow-hidden bg-gradient-to-b from-[#171a3f] to-[#0c1030] px-10 py-12 text-white lg:min-h-screen">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(96,106,194,0.45),transparent_55%)]" />
          <div className="pointer-events-none absolute inset-0 opacity-30 bg-[repeating-conic-gradient(from_210deg_at_0%_0%,rgba(255,255,255,0.12)_0deg,rgba(255,255,255,0.12)_6deg,transparent_6deg,transparent_16deg)]" />

          <div className="relative z-10 ml-auto flex w-full max-w-sm flex-col items-end gap-6 text-right" dir="rtl">
            <div className="mt-6 w-full">
              <div className="h-[6px] w-full rounded-full bg-white/80">
                <div className="ml-auto h-[6px] w-[50%] rounded-full bg-[#12C7B1]" />
              </div>
            </div>
            <p className="text-sm font-medium text-white/80">שלב 2 מתוך 4</p>
            <div className="w-full space-y-2">
              <p className="text-[26px] font-semibold">צעד שני</p>
              <p className="text-[26px] font-semibold">לורם איפסום לורם</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
