"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import {
  Check,
  Facebook,
  ChevronDown,
  Instagram,
  Music2,
  Youtube,
  ArrowDown,
  Search
} from "lucide-react";

type LandingVariant = "candidate" | "employer";

type LandingPageProps = {
  variant: LandingVariant;
  onSignIn: () => void;
  onSignUp: () => void;
};

type FaqItem = {
  question: string;
  answer: string;
};

const footerLinkClass =
  "footer-link-thin block h-[14px] min-w-[105px] w-max whitespace-nowrap flex-none self-stretch text-right text-[14px] leading-[14px] text-[#DFE1EC] transition-colors hover:text-white";

const faqs: FaqItem[] = [
  {
    question: "האם השימוש ב Clever עולה כסף?",
    answer:
      "לורם איפסום דולור סיט אמט, קונסקטורר אדיפיסינג אלית גולר מונפרר סוברט לורם שבצק יהול,  לכנוץ בעריר גק ליץ, ושבעגט ליבם סולגק. ",
  },
  {
    question: "האם השימוש ב Clever עןלה כסף?",
    answer:
      "לאחר השלמת כל שדות החובה ואישור התשלום, המשרה עולה לאוויר באופן מיידי.",
  },
  {
    question: "האם השימוש ב Clever עןלה כסף?",
    answer:
      "כן. ניתן לעדכן את פרטי המשרה גם לאחר הפרסום, בכפוף לכללי החבילה הפעילה.",
  },
  {
    question: "האם השימוש ב Clever עןלה כסף?",
    answer:
      "השלמת הקריטריונים החובה בצורה מדויקת משפרת את איכות ההתאמות כבר מהיום הראשון.",
  },
  {
    question: "האם השימוש ב Clever עןלה כסף?",
    answer:
      "כן. אפשר להוסיף משתמשים נוספים ולנהל תהליך גיוס משותף מתוך אותו חשבון חברה.",
  },
  {
    question: "האם השימוש ב Clever עןלה כסף?",
    answer:
      "המשרות הקיימות נשארות זמינות לצפייה לפי הגדרות המערכת, ופרסום חדש ידרוש חידוש חבילה.",
  },
  {
    question: "האם השימוש ב Clever עןלה כסף?",
    answer:
      "המשרות הקיימות נשארות זמינות לצפייה לפי הגדרות המערכת, ופרסום חדש ידרוש חידוש חבילה.",
  }
];

const compareHeaders = ["אוולובוס", "לינקדאין", "פייסבוק"] as const;

const compareRows = [
  { label: "עלות", cells: ["לורם איפסום לורם", "לורם איפסום לורם", "לורם איפסום לורם"] },
  { label: "איכות", cells: ["לורם איפסום לורם", "לורם איפסום לורם", "לורם איפסום לורם"] },
  { label: "תמורה", cells: ["לורם איפסום לורם", "לורם איפסום לורם", "לורם איפסום לורם"] },
  { label: "איכות", cells: ["לורם איפסום לורם", "לורם איפסום לורם", "לורם איפסום לורם"] },
];

export default function LandingPage({
  variant,
  onSignIn,
  onSignUp,
}: LandingPageProps) {
  const router = useRouter();
  const [openFaqIndexes, setOpenFaqIndexes] = useState<number[]>([0]);
  const cards = ["/images/card1.svg", "/images/card2.svg", "/images/card3.svg", "/images/card4.svg", "/images/card5.svg"] as const;
  const [selectedRole, setSelectedRole] = useState<"agent" | "business">(variant === "employer" ? "business" : "agent");

  useEffect(() => {
    const observerOptions = {
      threshold: 0.1,
      rootMargin: "0px 0px -50px 0px",
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const element = entry.target as HTMLElement;
          let animationType = element.dataset.animation || "fade-up";

          // Check for custom opacity from data attribute
          const finalOpacity = element.dataset.finalOpacity;
          if (finalOpacity === "0.2" && animationType === "fade-in") {
            animationType = "fade-in-opacity-20";
          } else if (finalOpacity === "0.1" && animationType === "fade-in") {
            animationType = "fade-in-opacity-10";
          }

          element.classList.add(`animate-${animationType}`);
          observer.unobserve(entry.target);
        }
      });
    }, observerOptions);

    const elements = document.querySelectorAll(".scroll-animate");
    elements.forEach((el) => observer.observe(el));

    return () => {
      elements.forEach((el) => observer.unobserve(el));
    };
  }, []);

  return (
    <main className="text-slate-900" style={{ background: 'radial-gradient(circle, #0A0C23 0%, #0A0C23 100%)' }}>
      <header className="fixed top-0 left-0 right-0 z-50 w-full bg-white shadow-sm">
        <div className="mx-auto flex items-center justify-between px-18 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onSignIn}
              className="rounded-lg bg-[#2146f5] px-8 py-2 text-sm font-medium text-white cursor-pointer"
            >
              התחברות
            </button>
            <button
              type="button"
              onClick={onSignUp}
              className="rounded-lg border border-[#2146f5] bg-white px-9 py-2 text-sm font-semibold text-[#2146f5] cursor-pointer"
            >
              הרשמה
            </button>
          </div>

          <div className="flex items-center gap-10">
            <span className="text-lg text-[#323338] font-light">יצירת קשר</span>
            <Image
              src="/images/logo-black.svg"
              alt="clever."
              width={120}
              height={40}
              className="h-6 w-auto"
            />
          </div>
        </div>
      </header>

      <section
        className="relative overflow-hidden pt-32 pb-92 xl:pt-56 xl:pb-96"
        dir="rtl"
      >
        <div className="pointer-events-none absolute left-0 top-0 z-30 hidden 2xl:block">
          <Image src="/images/left-corner-ellipse.svg" alt="left-corner-ellipse.svg" width={630} height={965} />
        </div>
        <div className="pointer-events-none absolute left-0 top-0 z-20 hidden 2xl:block">
          <Image src="/images/left-corner-rectangle.svg" alt="left-corner-rectangle" width={812} height={812} />
        </div>
        <div className="pointer-events-none absolute left-0 top-0 z-10 hidden 2xl:block">
          <Image src="/images/shine.svg" alt="shine" width={630} height={965} />
        </div>
        <div className="pointer-events-none absolute right-0 top-0 scroll-animate hidden 2xl:block" data-animation="slide-in-right" style={{ animationDelay: "200ms" }}>
          <Image src="/images/right-corner-ellipse.svg" alt="right-corner-ellipse" width={812} height={812} />
        </div>
        <div className="pointer-events-none absolute left-35 top-30 z-40 scroll-animate hidden 2xl:block" data-animation="fade-in" style={{ animationDelay: "300ms" }}>
          {selectedRole === "agent" ? (
            <Image src="/images/candidate-hero.svg" alt="candidate-hero" width={779} height={779} />
          ) : (
            <Image src="/images/employer-hero.svg" alt="employer-hero" width={779} height={779} />
          )}
        </div>
        <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
          <div className="flex flex-col px-10 sm:px-30">
            <div className="flex flex-row items-center gap-5 scroll-animate" data-animation="fade-up" style={{ animationDelay: "100ms" }}>
              <span className={`${selectedRole === "business" ? "text-white" : "text-[#828194]"} text-[24px]`}>בעל עסק</span>
              <button
                type="button"
                onClick={() => {
                  const newRole = selectedRole === "agent" ? "business" : "agent";
                  setSelectedRole(newRole);
                  if (newRole === "business") {
                    router.push("/employer");
                  } else {
                    router.push("/");
                  }
                }}
                className="relative h-10 w-[94px] rounded-full border border-[#BAC0DD] bg-transparent transition-all cursor-pointer"
                aria-label="החלפת מצב"
              >
                <span
                  className={`absolute top-[6px] h-7 w-7 rounded-full bg-white shadow-sm transition-all ${selectedRole === "agent" ? "left-[6px]" : "left-[56px]"
                    }`}
                />
              </button>
              <span className={`${selectedRole === "agent" ? "text-white" : "text-[#828194]"} text-[24px]`}>סוכן</span>
            </div>
            <p className="text-[58px] mt-8 text-white font-light scroll-animate" style={{ animationDelay: "200ms" }}>
              גם לחפש וגם לגייס
            </p>
            <p className="text-[58px] text-white font-bold scroll-animate" style={{ animationDelay: "300ms" }}>
              אנשי מכירות במקום אחד
            </p>
            <p className="mt-8 text-[#D9D9D9] font-medium scroll-animate" style={{ animationDelay: "400ms" }}>
              הפלטפורמה שמחברת אותך ישר לאנשי המכירות<br />
              שמתאימים לעסק שלך, עם אחוזי התאמה ברורים שחוסכים<br />
              לך זמן וכסף על מועמדים לא רלוונטיים.
            </p>
            <button className="mt-8 text-white w-[295px] h-[48px] rounded-xl bg-[#1F4CEF] scroll-animate hover:opacity-90 transition-opacity" style={{ animationDelay: "500ms" }}>
              {selectedRole === "agent" ? "חפש משרה" : "פרסם מודעה"}
            </button>
            <p className="mt-10 font-medium leading-[26px] text-white scroll-animate" style={{ animationDelay: "600ms" }}>
              הדרך למשרה הבאה מתחילה עכשיו
            </p>
            <div className="mt-4 w-full max-w-[720px] overflow-x-auto sm:overflow-visible scroll-animate" dir="ltr" style={{ animationDelay: "700ms" }}>
              <div className="flex w-full items-center gap-2 rounded-full border border-[#4E557A] bg-[#1e1f34] p-3.5">
                <button
                  type="button"
                  className="inline-flex h-[54px] w-[54px] flex-none items-center justify-center rounded-full border border-[#AEB4D6] bg-[#323760] text-white"
                  aria-label="חיפוש"
                >
                  <Search className="h-7 w-7" />
                </button>

                <button
                  type="button"
                  className="flex-1 inline-flex h-[46px] min-w-0 items-center justify-center rounded-full bg-[#4A4E73] px-5 text-[16px] leading-[22px] text-[#EEF1FF]"
                >
                  <span dir="rtl">שכר בסיס החל מ...</span>
                </button>

                <button
                  type="button"
                  className="flex-1 inline-flex h-[46px] min-w-0 items-center justify-between gap-3 rounded-full bg-[#4A4E73] px-5 text-[16px] leading-[22px] text-[#EEF1FF]"
                >
                  <ChevronDown className="h-4 w-4 text-[#EEF1FF]" />
                  <span dir="rtl">כמות ניסיון</span>
                </button>

                <button
                  type="button"
                  className="flex-1 inline-flex h-[46px] min-w-0 items-center justify-between gap-3 rounded-full bg-[#4A4E73] px-5 text-[16px] leading-[22px] text-[#EEF1FF]"
                >
                  <ChevronDown className="h-4 w-4 text-[#EEF1FF]" />
                  <span dir="rtl">סוג ילדים</span>
                </button>
              </div>
            </div>
          </div>
          <div className="hidden 2xl:block">

          </div>
        </div>
        <div className="relative z-40 mt-20 px-10 xl:px-30 w-full overflow-hidden scroll-animate" style={{ animationDelay: "800ms" }}>
          <Image
            src="/images/clever-hr.svg"
            alt="לוגואים"
            width={1280}
            height={90}
            className="h-auto w-full"
          />
        </div>
        <div className="pointer-events-none absolute -bottom-[250px] left-1/2 z-10 h-[500px] w-[180%] min-w-[1500px] -translate-x-1/2 rounded-t-[100%] bg-[#ECEEF3]" />
        <div className="pointer-events-none absolute bottom-44 left-1/2 z-30 -translate-x-1/2">
          <Image
            src="/images/arrow-down.svg"
            alt=""
            width={96}
            height={96}
            className="h-[120px] w-[120px] sm:h-[160px] sm:w-[160px]"
          />
        </div>
      </section>

      <section className="relative bg-[#ECEEF3] pb-20 sm:pb-24" dir="rtl">
        <div className="relative mx-auto w-full max-w-[1440px] px-4 sm:px-6">
          <div className="text-center">
            <p className="footer-title-regular text-[56px] leading-[62px] text-[#272B44] scroll-animate" data-animation="fade-up" style={{ animationDelay: "100ms" }}>
              הכירו את Clever!
            </p>
            <h2 className="faq-title-semibold mt-2 text-[62px] leading-[68px] text-[#12162F] scroll-animate" data-animation="fade-up" style={{ animationDelay: "200ms" }}>
              פתרונות גיוס חכמים ומדויקים
            </h2>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:mt-12 lg:grid-cols-5">
            {cards.map((card, index) => (
              <Image
                key={card}
                src={card}
                alt={`כרטיס יתרון ${index + 1}`}
                width={278}
                height={335}
                className="mx-auto h-auto w-full max-w-[278px] scroll-animate"
                data-animation="fade-up"
                style={{ animationDelay: `${300 + index * 100}ms` }}
              />
            ))}
          </div>
        </div>
      </section>

      <section
        className="relative overflow-hidden bg-[linear-gradient(110deg,#0D123F_0%,#070C3A_35%,#030A34_100%)] flex items-center h-screen text-white"
        dir="rtl"
      >
        <div className="relative w-full grid 2xl:grid-cols-2">
          <div className="w-full flex flex-col px-10 sm:px-30">
            <h1 className="landing-top-title max-w-full scroll-animate" data-animation="fade-up" style={{ animationDelay: "100ms" }}>
              מצא את המועמדים
              <br />
              שלך בקלות לפי אחוזי
              <br />
              התאמה למשרה
            </h1>
            <p className="landing-top-subtitle mt-4 max-w-full sm:mt-5 scroll-animate" data-animation="fade-up" style={{ animationDelay: "200ms" }}>
              גלו מועמדים שמתאימים בדיוק למשרה שלכם, עם אחוזי
              <br />
              התאמה שמאפשרים סינון מהיר ובחירה חכמה של הסוכן הנכון
              <br />
              – הכל במקום אחד, ברור וממוקד.
            </p>
            <button
              type="button"
              className="landing-top-button footer-title-regular mt-7 max-w-full text-[24px] leading-[24px] text-white sm:text-[26px] sm:leading-[26px] scroll-animate hover:opacity-90 transition-opacity"
              data-animation="fade-up"
              style={{ animationDelay: "300ms" }}
            >
              הצטרפו עכשיו
            </button>
          </div>
        </div>
        <div className="absolute top-0 left-0 hidden xl:block scroll-animate" data-animation="fade-in" style={{ animationDelay: "400ms" }}>
          <Image src="/images/third-left.svg" alt="מועמדים" width={1241} height={887} className="h-auto w-full" />
        </div>
      </section>

      <section className="relative overflow-hidden bg-[#F2F4F8] py-16 sm:min-h-[844px] sm:py-20" dir="rtl">
        <div className="relative z-10 mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <div className="mx-auto max-w-[980px] text-center">
            <p className="footer-title-regular text-[42px] font-light leading-[52px] text-[#20253B] sm:text-[56px] sm:leading-[64px] scroll-animate" data-animation="fade-up" style={{ animationDelay: "100ms" }}>
              אבחון מועמדים
            </p>
            <h1 className="faq-title-semibold mt-3 text-[52px] font-semibold leading-[60px] text-[#0A0C23] sm:text-[68px] sm:leading-[74px] scroll-animate" data-animation="fade-up" style={{ animationDelay: "200ms" }}>
              לורם איפסום לורם איפסום
            </h1>
          </div>
        </div>
        <div className="mt-12 sm:mt-14 px-10 flex flex-col gap-10">
          <Image
            src="/images/process1.svg"
            alt="מדדות מכירה"
            width={1314}
            height={387}
            className="h-auto w-full scroll-animate"
            data-animation="fade-up"
            style={{ animationDelay: "300ms" }}
          />
          <Image
            src="/images/process2.svg"
            alt="מדדות מכירה"
            width={1314}
            height={387}
            className="h-auto w-full scroll-animate"
            data-animation="fade-up"
            style={{ animationDelay: "400ms" }}
          />
          <Image
            src="/images/process3.svg"
            alt="מדדות מכירה"
            width={1314}
            height={387}
            className="h-auto w-full scroll-animate"
            data-animation="fade-up"
            style={{ animationDelay: "500ms" }}
          />
        </div>
      </section>

      <section className="bg-[#040a35] pb-28 pt-16 text-white sm:pb-36 sm:pt-20" dir="rtl">
        <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <div className="ml-auto max-w-[560px] text-right">
            <h2 className="faq-title-semibold text-[48px] leading-[52px] text-white sm:text-[72px] sm:leading-[76px] scroll-animate" data-animation="fade-up" style={{ animationDelay: "100ms" }}>
              למה דווקא אצלנו?
            </h2>
            <p className="footer-link-light mt-4 text-[18px] font-light leading-[30px] text-[#D3D7EF] scroll-animate" data-animation="fade-up" style={{ animationDelay: "200ms" }}>
              גלו מועמדים שמתאימים בדיוק למשרה שלכם, עם אחוזי התאמה שמאפשרים סינון מהיר
              ובחירה חכמה של הסוכן הנכון – הכל במקום אחד, ברור וממוקד.
            </p>
          </div>

          <div className="relative mt-12 hidden lg:block scroll-animate" data-animation="fade-up" dir="ltr" style={{ animationDelay: "300ms" }}>
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_320px_110px] items-center gap-x-4 pb-5">
              {compareHeaders.map((header) => (
                <p key={header} className="faq-title-semibold text-center text-[22px] leading-[58px] text-white">
                  {header}
                </p>
              ))}
              <div />
              <p className="faq-title-semibold text-right text-[20px] leading-[58px] text-white">איכות</p>
            </div>

            <div>
              {compareRows.map((row, rowIndex) => (
                <div
                  key={`compare-row-${rowIndex}`}
                  className="grid h-[92px] grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_320px_110px] items-center gap-x-4 border-t border-white/40"
                >
                  {row.cells.map((cell, cellIndex) => (
                    <p
                      key={`compare-cell-${rowIndex}-${cellIndex}`}
                      className="footer-title-regular whitespace-nowrap font-light text-center text-[20px] leading-[24px] text-[#E4E7F7]"
                    >
                      {cell}
                    </p>
                  ))}
                  <div />
                  <p className="faq-title-semibold whitespace-nowrap text-right text-[20px] leading-[58px] text-white">
                    {row.label}
                  </p>
                </div>
              ))}
            </div>

            <div className="absolute top-[8px] right-[110px] flex h-[500px] w-[320px] flex-col rounded-[20px] border border-white/10 bg-[linear-gradient(180deg,rgba(69,76,115,0.75)_0%,rgba(35,40,73,0.9)_100%)] p-6 shadow-[0_25px_80px_rgba(2,6,40,0.6)] scroll-animate" data-animation="fade-up" style={{ animationDelay: "400ms" }}>
              <div className="mt-[74px] space-y-9">
                {compareRows.map((_, idx) => (
                  <div key={`highlight-row-${idx}`} className="flex items-center justify-between">
                    <span className="footer-title-regular whitespace-nowrap text-[24px] leading-[26px] text-white">
                      לורם איפסום לורם
                    </span>
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#75DBE1] bg-[#10A397] text-white">
                      <Check className="h-5 w-5" strokeWidth={3} />
                    </span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="mt-auto h-[50px] w-full rounded-[12px] bg-[#2B5AFA] footer-title-regular text-[24px] leading-[26px] text-white shadow-[0_14px_34px_rgba(43,90,250,0.45)] hover:opacity-90 transition-opacity"
              >
                הצטרפו אלינו עכשיו
              </button>
            </div>
          </div>

          <div className="mt-10 rounded-2xl border border-white/20 bg-white/5 p-5 lg:hidden scroll-animate" data-animation="fade-up" style={{ animationDelay: "300ms" }}>
            <p className="faq-title-semibold text-center text-2xl text-white">השוואה מהירה</p>
            <div className="mt-5 space-y-4">
              {compareRows.map((row, idx) => (
                <div key={`mobile-row-${idx}`} className="rounded-xl border border-white/15 bg-white/5 p-4 scroll-animate" data-animation="fade-up" style={{ animationDelay: `${400 + idx * 100}ms` }}>
                  <p className="faq-title-semibold text-right text-lg text-[#E8EBFA]">{row.label}</p>
                  <div className="mt-2 flex items-center justify-between">
                    <p className="footer-title-regular text-base text-[#D8DCF2]">לורם איפסום לורם</p>
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#10A397] text-white">
                      <Check className="h-4 w-4" strokeWidth={3} />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-[#F2F4F8] py-16 sm:min-h-[844px] sm:py-20" dir="rtl">
        <Image
          src="/images/chart-particle1.svg"
          alt=""
          width={156}
          height={36}
          className="pointer-events-none absolute left-0 top-10 z-0 h-auto w-[120px] sm:w-[156px] scroll-animate"
          data-animation="fade-in"
          data-final-opacity="0.1"
          style={{ animationDelay: "100ms" }}
          aria-hidden="true"
        />
        <Image
          src="/images/chart-particle2.svg"
          alt=""
          width={87}
          height={150}
          className="pointer-events-none absolute right-0 top-20 z-0 h-auto w-[70px] sm:w-[87px] scroll-animate"
          data-animation="fade-in"
          style={{ animationDelay: "200ms" }}
          aria-hidden="true"
        />
        <Image
          src="/images/chart-particle3.svg"
          alt=""
          width={190}
          height={183}
          className="pointer-events-none absolute bottom-0 right-0 z-0 h-auto w-[150px] sm:w-[190px] scroll-animate"
          data-animation="fade-in"
          data-final-opacity="0.2"
          style={{ animationDelay: "300ms" }}
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <div className="mx-auto max-w-[980px] text-center">
            <p className="footer-title-regular text-[42px] font-light leading-[52px] text-[#20253B] sm:text-[56px] sm:leading-[64px] scroll-animate" data-animation="fade-up" style={{ animationDelay: "100ms" }}>
              אבחון מועמדים
            </p>
            <h1 className="faq-title-semibold mt-3 text-[52px] font-semibold leading-[60px] text-[#0A0C23] sm:text-[68px] sm:leading-[74px] scroll-animate" data-animation="fade-up" style={{ animationDelay: "200ms" }}>
              לורם איפסום לורם איפסום
            </h1>
            <p className="footer-link-light order-1 mx-auto mt-6 h-16 w-full max-w-[981px] self-stretch text-center text-[26px] font-light leading-[34px] capitalize text-[#535768] scroll-animate" data-animation="fade-up" style={{ animationDelay: "300ms" }}>
              לורם איפסום דולור סיט אמט, קונסקטורר אדיפיסינג אלית. סד קמצעטור אדיפיסינג איילום וסטיבולום. פרינציפלוס פוסיליס קוויסק אליט לקטוס פלטה פטנטה, ולופטה קראסוס קונסקטורר קוויס.
            </p>
          </div>

          <div className="mt-12 sm:mt-14 scroll-animate" data-animation="fade-up" style={{ animationDelay: "400ms" }}>
            <Image
              src="/images/chart.svg"
              alt="מדדות מכירה"
              width={1314}
              height={387}
              className="h-auto w-full"
            />
          </div>
        </div>
      </section>

      <section className="bg-[#040a35] pb-12 pt-12 text-white sm:pb-14 sm:pt-16 lg:pt-20" dir="rtl">
        <div className="mx-auto w-full max-w-[987px] px-4 sm:px-6 lg:px-0">
          <h2 className="faq-title-semibold mx-auto w-full max-w-[987px] text-center text-[34px] leading-[42px] text-white sm:text-[48px] sm:leading-[58px] lg:text-[60px] lg:leading-[70px] scroll-animate" data-animation="fade-up" style={{ animationDelay: "100ms" }}>
            שאלות נפוצות
          </h2>

          <div className="mt-8 space-y-3 sm:mt-10 sm:space-y-3.5 lg:mt-12">
            {faqs.map((item, index) => {
              const isOpen = openFaqIndexes.includes(index);
              return (
                <button
                  key={`${item.question}-${index}`}
                  type="button"
                  onClick={() =>
                    setOpenFaqIndexes((prev) =>
                      prev.includes(index)
                        ? prev.filter((itemIndex) => itemIndex !== index)
                        : [...prev, index],
                    )
                  }
                  className="w-full rounded-xl border border-[#9EA5CB] bg-[#1B1F45] px-4 py-3 text-right shadow-[0_12px_30px_rgba(2,6,30,0.25)] sm:rounded-2xl sm:px-6 sm:py-4 lg:px-7 lg:py-5 scroll-animate"
                  data-animation="fade-up"
                  style={{ animationDelay: `${200 + index * 100}ms` }}
                >
                  <span className="flex items-center justify-between gap-4">
                    <span className="employer-faq-question">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 flex-none text-[#FAFDFF] transition-transform sm:h-[18px] sm:w-[18px] ${isOpen ? "rotate-180" : ""
                        }`}
                    />
                  </span>

                  <span
                    className={`employer-faq-answer block overflow-hidden transition-all duration-300 ${isOpen ? "mt-2 max-h-48 opacity-100 sm:mt-3" : "max-h-0 opacity-0"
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

      <section className="bg-[#040a35] pb-12 pt-3 text-white sm:pb-14 sm:pt-5 lg:pb-16" dir="rtl">
        <div className="mx-auto w-full max-w-[1240px] px-4 sm:px-6">
          <div className="relative aspect-[1200/467] overflow-hidden rounded-[20px] border border-white/10 scroll-animate" data-animation="fade-up" style={{ animationDelay: "100ms" }}>
            <Image
              src="/images/card-back.svg"
              alt=""
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1280px) 92vw, 1200px"
              className="object-cover object-center"
              aria-hidden="true"
            />

            <div className="absolute inset-0 z-10 flex items-center justify-center px-3 py-4 sm:px-6 sm:py-5 md:px-8">
              <div className="mx-auto w-full max-w-[760px] text-center">
                <h3 className="faq-title-semibold text-[18px] leading-[23px] text-white max-[420px]:text-[16px] max-[420px]:leading-[20px] sm:text-[28px] sm:leading-[36px] md:text-[42px] md:leading-[52px] lg:text-[58px] lg:leading-[66px] scroll-animate" data-animation="fade-up" style={{ animationDelay: "200ms" }}>
                  איש המכירות הבא שלך
                  <br />
                  במרחק מודעה אחת
                </h3>
                <p className="footer-link-light mx-auto mt-1.5 max-w-[580px] text-[11px] leading-[15px] text-[#E9EDFF] max-[420px]:text-[10px] max-[420px]:leading-[13px] sm:mt-3 sm:text-[14px] sm:leading-[20px] md:text-[16px] md:leading-[24px] lg:mt-4 lg:text-[18px] lg:leading-[28px] scroll-animate" data-animation="fade-up" style={{ animationDelay: "300ms" }}>
                  לא עוד מעבר בין אינספור קורות חיים, קבלו רק מועמדים
                  <br className="hidden sm:block" />
                  מסוננים עם התאמה גבוהה בדיוק לצרכים של העסק שלך.
                </p>
                <button
                  type="button"
                  className="mx-auto mt-3 inline-flex h-8 w-full max-w-[180px] items-center justify-center rounded-[11px] bg-[#2B5AFA] px-4 text-[12px] leading-[14px] text-white shadow-[0_12px_28px_rgba(43,90,250,0.35)] max-[420px]:mt-2.5 max-[420px]:h-7 max-[420px]:max-w-[160px] max-[420px]:text-[11px] sm:mt-5 sm:h-10 sm:max-w-[250px] sm:rounded-[14px] sm:px-5 sm:text-[16px] sm:leading-[18px] md:mt-6 md:h-11 md:max-w-[310px] md:rounded-[16px] md:px-6 md:text-[20px] md:leading-[22px] lg:mt-7 lg:h-12 lg:max-w-[355px] lg:text-[24px] lg:leading-[26px] scroll-animate hover:opacity-90 transition-opacity"
                  data-animation="fade-up"
                  style={{ animationDelay: "400ms" }}
                >
                  פרסם מודעה עכשיו
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="bg-[#040a35] text-white" dir="rtl">
        <div className="mx-auto w-full max-w-[1440px] px-2 pb-0 pt-14 sm:px-4 lg:px-6">
          <div className="grid gap-10 2xl:grid-cols-[minmax(0,1.2fr)_minmax(0,2.8fr)] 2xl:items-start">
            <div className="text-right">
              <Image
                src="/images/logo-white.svg"
                alt="Clever"
                width={127}
                height={30}
                className="mr-0 h-8 w-auto"
              />
              <p className="footer-title-regular mt-4 max-w-[395px] text-right text-[15px] leading-[22px] text-[#FAFDFF]">
                לורם איפסום דולור סיט אמט, קונסקטורר אדיפיסינג אלית קונסקטורר אדיפיסינג אלית.
                סת אלמנקום ניסי נון ניבאה. דס איאקוליס וולופטה דיאם. וסטיבולום אט דולור, קראס
                אגת לקטוס וואל אאוגו וסטיבולום סוליסי טידום בעליק.
              </p>
              <div className="mt-5 flex items-center justify-end gap-2.5" dir="ltr">
                <a
                  href="#"
                  aria-label="YouTube"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#DFE1EC] text-[#040a35] transition-opacity hover:opacity-85"
                >
                  <Youtube className="h-5 w-5" strokeWidth={2.2} />
                </a>
                <a
                  href="#"
                  aria-label="Instagram"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#DFE1EC] text-[#040a35] transition-opacity hover:opacity-85"
                >
                  <Instagram className="h-5 w-5" strokeWidth={2.2} />
                </a>
                <a
                  href="#"
                  aria-label="TikTok"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#DFE1EC] text-[#040a35] transition-opacity hover:opacity-85"
                >
                  <Music2 className="h-5 w-5" strokeWidth={2.2} />
                </a>
                <a
                  href="#"
                  aria-label="Facebook"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#DFE1EC] text-[#040a35] transition-opacity hover:opacity-85"
                >
                  <Facebook className="h-5 w-5" strokeWidth={2.2} />
                </a>
              </div>
            </div>

            <div className="grid w-full grid-cols-1 gap-x-4 gap-y-8 min-[560px]:grid-cols-2 min-[900px]:grid-cols-4 min-[900px]:gap-x-5">
              <div className="text-right">
                <p className="footer-title-regular text-[15px] leading-[20px] text-white">קישורים</p>
                <div className="mt-4 flex flex-col gap-3">
                  <Link href="#" className={footerLinkClass}>
                    כל סוכני המכירות
                  </Link>
                  <Link href="#" className={footerLinkClass}>
                    המשרות שלי
                  </Link>
                  <Link href="#" className={footerLinkClass}>
                    Clever- המערכת
                  </Link>
                  <Link href="#" className={footerLinkClass}>
                    כל המועמדים
                  </Link>
                </div>
              </div>

              <div className="text-right">
                <p className="footer-title-regular text-[15px] leading-[20px] text-white">סוגי סוכני מכירות</p>
                <div className="mt-4 flex flex-col gap-3">
                  <Link href="#" className={footerLinkClass}>
                    סוכן מכירות טלפוני
                  </Link>
                  <Link href="#" className={footerLinkClass}>
                    סוכן מכירות שטח
                  </Link>
                  <Link href="#" className={footerLinkClass}>
                    סוכן מכירות פרונטלי
                  </Link>
                  <Link href="#" className={footerLinkClass}>
                    סוכן מכירות אונליין
                  </Link>
                </div>
              </div>

              <div className="text-right">
                <p className="footer-title-regular text-[15px] leading-[20px] text-white">מדיניות</p>
                <div className="mt-4 flex flex-col gap-3">
                  <Link href="#" className={footerLinkClass}>
                    נגישות
                  </Link>
                  <Link href="#" className={footerLinkClass}>
                    פרטיות
                  </Link>
                  <Link href="#" className={footerLinkClass}>
                    תנאי שימוש
                  </Link>
                </div>
              </div>

              <div className="text-right">
                <p className="footer-title-regular text-[15px] leading-[20px] text-white">עוד</p>
                <div className="mt-4 flex flex-col gap-3">
                  <Link href="#" className={footerLinkClass}>
                    שאלות נפוצות
                  </Link>
                  <Link href="#" className={footerLinkClass}>
                    יצירת קשר
                  </Link>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-10 h-px w-full bg-white/30" />
          <p className="footer-link-light mt-3 text-center text-[16px] leading-[18px] text-[#DFE1EC]" dir="ltr">
            © 2025 Clever
          </p>
          <Image
            src="/images/footer.svg"
            alt=""
            width={1380}
            height={216}
            className="mt-2 h-auto w-full"
            aria-hidden="true"
          />
        </div>
      </footer>
    </main >
  );
}
