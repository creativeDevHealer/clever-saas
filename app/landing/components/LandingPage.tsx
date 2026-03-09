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

const featureCards = [
  {
    title: "הגשת מועמדות אנונימית",
    description: "לורם איפסום דולור סיט אמט, קונסקטורר אדיפיסינג אלית גולר מונפרר סוברט לורם שבצק יהול, לכנוץ בעריר גק ליץ, ושבעגט ליבם סולגק.",
    icon: "percentage"
  },
  {
    title: "סוכני מכירות בלבד",
    description: "לורם איפסום דולור סיט אמט, קונסקטורר אדיפיסינג אלית גולר מונפרר סוברט לורם שבצק יהול, לכנוץ בעריר גק ליץ, ושבעגט ליבם סולגק.",
    icon: "chat"
  },
  {
    title: "התרשמות ישירה",
    description: "לורם איפסום דולור סיט אמט, קונסקטורר אדיפיסינג אלית גולר מונפרר סוברט לורם שבצק יהול, לכנוץ בעריר גק ליץ, ושבעגט ליבם סולגק.",
    icon: "document"
  },
  {
    title: "אבחון מועמד",
    description: "לורם איפסום דולור סיט אמט, קונסקטורר אדיפיסינג אלית גולר מונפרר סוברט לורם שבצק יהול, לכנוץ בעריר גק ליץ, ושבעגט ליבם סולגק.",
    icon: "checkmark"
  },
  {
    title: "הצגת אחוזי התאמה למשרה",
    description: "לורם איפסום דולור סיט אמט, קונסקטורר אדיפיסינג אלית גולר מונפרר סוברט לורם שבצק יהול, לכנוץ בעריר גק ליץ, ושבעגט ליבם סולגק.",
    icon: "percentage"
  }
];

export default function LandingPage({
  variant,
  onSignIn,
  onSignUp,
}: LandingPageProps) {
  const router = useRouter();
  const [openFaqIndexes, setOpenFaqIndexes] = useState<number[]>([0]);
  const [selectedRole, setSelectedRole] = useState<"agent" | "business">(variant === "employer" ? "business" : "agent");

  useEffect(() => {
    const triggerAnimation = (element: HTMLElement) => {
      let animationType = element.dataset.animation || "fade-up";

      // Check for custom opacity from data attribute
      const finalOpacity = element.dataset.finalOpacity;
      if (finalOpacity === "0.2" && animationType === "fade-in") {
        animationType = "fade-in-opacity-20";
      } else if (finalOpacity === "0.1" && animationType === "fade-in") {
        animationType = "fade-in-opacity-10";
      }

      element.classList.add(`animate-${animationType}`);
    };

    const observerOptions = {
      threshold: 0.1,
      rootMargin: "0px 0px -50px 0px",
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const element = entry.target as HTMLElement;
          triggerAnimation(element);
          observer.unobserve(entry.target);
        }
      });
    }, observerOptions);

    const elements = document.querySelectorAll(".scroll-animate");
    elements.forEach((el) => {
      // Check if element is already in viewport
      const rect = el.getBoundingClientRect();
      const isInViewport = rect.top < window.innerHeight && rect.bottom > 0 && rect.width > 0 && rect.height > 0;

      if (isInViewport) {
        // Trigger animation immediately for elements already in view
        setTimeout(() => {
          triggerAnimation(el as HTMLElement);
        }, 50);
      } else {
        // Observe elements not yet in view
        observer.observe(el);
      }
    });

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

      {/* Hero section */}
      <section
        className="relative overflow-hidden bg-[linear-gradient(110deg,#0B103D_0%,#080D38_52%,#050B33_100%)] pt-32 pb-92 xl:pt-56 xl:pb-96"
        dir="rtl"
      >
        <div
          className="pointer-events-none absolute left-0 inset-y-0 z-0 hidden min-w-[630px] w-[56vw] max-w-[920px] overflow-hidden 2xl:block"
          style={{
            maskImage:
              "linear-gradient(to right, black 0%, black 72%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to right, black 0%, black 72%, transparent 100%)",
          }}
        >
          <Image
            src="/images/left-corner-ellipse.svg"
            alt="left-corner-ellipse.svg"
            width={1054}
            height={1267}
            className="absolute inset-0 h-full w-full object-cover object-left-top opacity-85"
          />
          <Image
            src="/images/left-corner-rectangle.svg"
            alt="left-corner-rectangle"
            width={630}
            height={965}
            className="absolute inset-0 h-full w-full object-cover object-left-top"
          />
          <Image
            src="/images/shine.svg"
            alt="shine"
            width={704}
            height={965}
            className="absolute inset-0 h-full w-full object-cover object-left-top opacity-90"
          />
        </div>
        <div className="pointer-events-none absolute right-0 inset-y-0 z-0 scroll-animate hidden opacity-85 2xl:block" data-animation="slide-in-right" style={{ animationDelay: "200ms" }}>
          <Image
            src="/images/right-corner-ellipse.svg"
            alt="right-corner-ellipse"
            width={200}
            height={200}
            className="h-full w-full object-cover object-right-top"
          />
        </div>
        <div className="pointer-events-none absolute left-35 top-30 z-40 scroll-animate hidden 2xl:block" data-animation="fade-in" style={{ animationDelay: "100ms" }}>
          {selectedRole === "agent" ? (
            <Image src="/images/candidate-hero.svg" alt="candidate-hero" width={779} height={779} />
          ) : (
            <Image src="/images/employer-hero.svg" alt="employer-hero" width={779} height={779} />
          )}
        </div>
        <div className="grid grid-cols-1 2xl:grid-cols-2 gap-4">
          <div className="flex flex-col px-10 sm:px-30">
            <div className="flex flex-row items-center gap-5 scroll-animate" data-animation="fade-up" style={{ animationDelay: "1000ms" }}>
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
            <p className="text-[58px] mt-8 text-white font-light scroll-animate" style={{ animationDelay: "1100ms" }}>
              גם לחפש וגם לגייס
            </p>
            <p className="text-[58px] text-white font-bold scroll-animate" style={{ animationDelay: "1200ms" }}>
              אנשי מכירות במקום אחד
            </p>
            <p className="mt-8 text-[#D9D9D9] font-medium scroll-animate" style={{ animationDelay: "1300ms" }}>
              הפלטפורמה שמחברת אותך ישר לאנשי המכירות<br />
              שמתאימים לעסק שלך, עם אחוזי התאמה ברורים שחוסכים<br />
              לך זמן וכסף על מועמדים לא רלוונטיים.
            </p>
            <button className="mt-8 text-white w-[295px] h-[48px] rounded-xl bg-[#1F4CEF] scroll-animate hover:opacity-90 transition-opacity" style={{ animationDelay: "1400ms" }}>
              {selectedRole === "agent" ? "חפש משרה" : "פרסם מודעה"}
            </button>
            <p className="mt-10 font-medium leading-[26px] text-white scroll-animate" style={{ animationDelay: "1500ms" }}>
              הדרך למשרה הבאה מתחילה עכשיו
            </p>
            <div className="mt-4 w-full max-w-[720px] overflow-x-auto sm:overflow-visible scroll-animate" dir="ltr" style={{ animationDelay: "1600ms" }}>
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
        <div className="pointer-events-none absolute -bottom-[250px] left-1/2 z-20 h-[500px] w-[180%] min-w-[1500px] -translate-x-1/2 rounded-t-[100%] bg-[#ECEEF3]" />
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

      {/* Features Section */}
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

          <div className="mt-10 grid gap-4 sm:grid-cols-3 lg:mt-12 lg:grid-cols-4 xl:grid-cols-5" dir="ltr">
            {featureCards.map((card, index) => (
              <div
                key={index}
                className="mx-auto flex h-full w-full max-w-[250px] flex-col items-center rounded-2xl bg-white p-6 shadow-sm"
              >
                <div className="mb-5 flex justify-center">
                  <div className="scroll-animate flex h-[64px] w-[64px] items-center justify-center rounded-full border border-[#E0E0E0] bg-[#F5F3FF]" data-animation="fade-in" style={{ animationDelay: `${index * 150}ms` }}>
                    {card.icon === "percentage" && (
                      <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M20.0007 3.3335C10.8007 3.3335 3.33398 10.8002 3.33398 20.0002C3.33398 29.2002 10.8007 36.6668 20.0007 36.6668C29.2007 36.6668 36.6673 29.2002 36.6673 20.0002C36.6673 10.8002 29.2007 3.3335 20.0007 3.3335ZM14.5506 12.7668C15.9007 12.7668 17.0173 13.8668 17.0173 15.2335C17.0173 16.5835 15.9173 17.7002 14.5506 17.7002C13.2007 17.7002 12.084 16.6002 12.084 15.2335C12.084 13.8668 13.184 12.7668 14.5506 12.7668ZM14.7507 26.3335C14.5007 26.5835 14.184 26.7002 13.8673 26.7002C13.5507 26.7002 13.234 26.5835 12.984 26.3335C12.5007 25.8502 12.5007 25.0502 12.984 24.5668L23.9007 13.6502C24.384 13.1668 25.184 13.1668 25.6673 13.6502C26.1507 14.1335 26.1507 14.9335 25.6673 15.4168L14.7507 26.3335ZM25.4507 27.2335C24.1007 27.2335 22.984 26.1335 22.984 24.7668C22.984 23.4168 24.084 22.3002 25.4507 22.3002C26.8007 22.3002 27.9173 23.4002 27.9173 24.7668C27.9173 26.1335 26.8173 27.2335 25.4507 27.2335Z" fill="#818BFF" />
                      </svg>
                    )}
                    {card.icon === "chat" && (
                      <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M30 3.33337H10C7.23333 3.33337 5 5.55004 5 8.28337V26.4667C5 29.2 7.23333 31.4334 10 31.4334H11.2667C12.5833 31.4334 13.8667 31.95 14.8 32.8834L17.65 35.7C18.95 36.9834 21.05 36.9834 22.35 35.7L25.2 32.8834C26.1333 31.95 27.4167 31.4334 28.7333 31.4334H30C32.7667 31.4334 35 29.2 35 26.4667V8.28337C35 5.55004 32.7667 3.33337 30 3.33337ZM20 9.25004C21.8 9.25004 23.25 10.7167 23.25 12.5C23.25 14.2667 21.85 15.6834 20.1167 15.75C20.05 15.75 19.95 15.75 19.8667 15.75C18.1167 15.6834 16.7333 14.2667 16.7333 12.5C16.75 10.7167 18.2 9.25004 20 9.25004ZM24.5833 24.4834C22.0667 26.1667 17.9333 26.1667 15.4167 24.4834C13.2 23.0167 13.2 20.5834 15.4167 19.1C17.95 17.4167 22.0833 17.4167 24.5833 19.1C26.8 20.5834 26.8 23 24.5833 24.4834Z" fill="#818BFF" />
                      </svg>
                    )}
                    {card.icon === "document" && (
                      <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M23.9169 3.3335H16.0836C14.3503 3.3335 12.9336 4.7335 12.9336 6.46683V8.0335C12.9336 9.76683 14.3336 11.1668 16.0669 11.1668H23.9169C25.6503 11.1668 27.0503 9.76683 27.0503 8.0335V6.46683C27.0669 4.7335 25.6503 3.3335 23.9169 3.3335Z" fill="#818BFF" />
                        <path d="M28.7324 8.0333C28.7324 10.6833 26.5658 12.85 23.9158 12.85H16.0824C13.4324 12.85 11.2658 10.6833 11.2658 8.0333C11.2658 7.09997 10.2658 6.51663 9.43242 6.94997C7.08242 8.19997 5.48242 10.6833 5.48242 13.5333V29.2166C5.48242 33.3166 8.83242 36.6666 12.9324 36.6666H27.0658C31.1658 36.6666 34.5158 33.3166 34.5158 29.2166V13.5333C34.5158 10.6833 32.9158 8.19997 30.5658 6.94997C29.7324 6.51663 28.7324 7.09997 28.7324 8.0333ZM20.6324 28.25H13.3324C12.6491 28.25 12.0824 27.6833 12.0824 27C12.0824 26.3166 12.6491 25.75 13.3324 25.75H20.6324C21.3158 25.75 21.8824 26.3166 21.8824 27C21.8824 27.6833 21.3158 28.25 20.6324 28.25ZM24.9991 21.5833H13.3324C12.6491 21.5833 12.0824 21.0166 12.0824 20.3333C12.0824 19.65 12.6491 19.0833 13.3324 19.0833H24.9991C25.6824 19.0833 26.2491 19.65 26.2491 20.3333C26.2491 21.0166 25.6824 21.5833 24.9991 21.5833Z" fill="#818BFF" />
                      </svg>
                    )}
                    {card.icon === "checkmark" && (
                      <svg width="40" height="40" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M35.9333 17.9001L33.6667 15.2667C33.2333 14.7667 32.8833 13.8334 32.8833 13.1667V10.3334C32.8833 8.56672 31.4333 7.11672 29.6667 7.11672H26.8333C26.1833 7.11672 25.2333 6.76672 24.7333 6.33339L22.1 4.06672C20.95 3.08339 19.0667 3.08339 17.9 4.06672L15.2833 6.35006C14.7833 6.76672 13.8333 7.11672 13.1833 7.11672H10.3C8.53334 7.11672 7.08334 8.56672 7.08334 10.3334V13.1834C7.08334 13.8334 6.73334 14.7667 6.31667 15.2667L4.06667 17.9167C3.10001 19.0667 3.10001 20.9334 4.06667 22.0834L6.31667 24.7334C6.73334 25.2334 7.08334 26.1667 7.08334 26.8167V29.6667C7.08334 31.4334 8.53334 32.8834 10.3 32.8834H13.1833C13.8333 32.8834 14.7833 33.2334 15.2833 33.6667L17.9167 35.9334C19.0667 36.9167 20.95 36.9167 22.1167 35.9334L24.75 33.6667C25.25 33.2334 26.1833 32.8834 26.85 32.8834H29.6833C31.45 32.8834 32.9 31.4334 32.9 29.6667V26.8334C32.9 26.1834 33.25 25.2334 33.6833 24.7334L35.95 22.1001C36.9167 20.9501 36.9167 19.0501 35.9333 17.9001ZM26.9333 16.8501L18.8833 24.9001C18.65 25.1334 18.3333 25.2667 18 25.2667C17.6667 25.2667 17.35 25.1334 17.1167 24.9001L13.0833 20.8667C12.6 20.3834 12.6 19.5834 13.0833 19.1001C13.5667 18.6167 14.3667 18.6167 14.85 19.1001L18 22.2501L25.1667 15.0834C25.65 14.6001 26.45 14.6001 26.9333 15.0834C27.4167 15.5667 27.4167 16.3667 26.9333 16.8501Z" fill="#818BFF" />
                      </svg>
                    )}
                  </div>
                </div>

                <h3 className="mb-4 scroll-animate text-right text-lg font-semibold leading-[22px] text-[#12162F]" data-animation="fade-up" style={{ animationDelay: `${index * 150 + 200}ms` }}>
                  {card.title}
                </h3>

                <p className="flex-1 scroll-animate text-center text-sm leading-[20px] text-[#535768]" data-animation="fade-up" style={{ animationDelay: `${index * 150 + 400}ms` }}>
                  {card.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Find Section */}
      <section
        className="relative overflow-hidden flex items-center text-white py-100"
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
        <div className="absolute inset-0 z-10">
          <Image src="/images/star.svg" alt="star" width={100} height={100} className="h-full w-full" />
        </div>
        <div className="pointer-events-none absolute top-0 left-0 z-20">
          {selectedRole === 'agent' ? <Image src="/images/third-left-candidate.png"
            alt="third-left-card"
            width={1139}
            height={1157}
          /> : <Image src="/images/third-left-employer.png"
            alt="third-left-card"
            width={1139}
            height={1157}
          />}
        </div>
      </section>

      {/* Assessment Flow Section */}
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
        <div className="mt-12 sm:mt-14 px-10 flex flex-col">
          <div className="grid lg:grid-cols-2 bg-white border border-[#F2F2F2] shadow-[0px_4px_4px_rgba(0,0,0,0.25)] rounded-2xl px-40 py-20">
            <div className="flex flex-col gap-3">
              <div className="flex justify-center items-center bg-[#1F4CEF] border-4 border-[#BDCBFF] rounded-full w-[54px] h-[54px]">
                <span className="text-white font-semibold text-[24px]">1</span>
              </div>
              <div>
                <p className="text-black text-4xl font-medium">לורם איפסום לורם איפסום</p>
                <p className="text-black text-4xl font-medium">לורם איפסום</p>
              </div>
              <div>
                <p className="text-[#535768]">לורם איפסום דולור סיט אמט, קונסקטורר אדיפיסינג אלית. סד קמצעטור</p>
                <p className="text-[#535768]">אדיפיסינג איילום וסטיבולום. פרינציפלוס פוסיליס קוויסק אליט לקטוס</p>
                <p className="text-[#535768]">פלטה פטנטה, ולופטה קראסוס קונסקטורר קוויס.</p>
              </div>
            </div>
            <div>
              <Image src="/images/assessment1.svg" alt="assessment-flow-1" width={436} height={279} />
            </div>
          </div>
          <div className="flex justify-center">
            <svg width="6" height="63" viewBox="0 0 6 63" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M2.02656e-05 2.66662C2.033e-05 4.13938 1.19393 5.33329 2.66669 5.33329C4.13945 5.33329 5.33335 4.13938 5.33335 2.66662C5.33335 1.19386 4.13945 -4.44102e-05 2.66669 -4.43459e-05C1.19393 -4.42815e-05 2.02012e-05 1.19386 2.02656e-05 2.66662ZM2.27454e-05 59.3988C2.28098e-05 60.8715 1.19393 62.0654 2.66669 62.0654C4.13945 62.0654 5.33336 60.8715 5.33336 59.3988C5.33336 57.926 4.13945 56.7321 2.66669 56.7321C1.19393 56.7321 2.2681e-05 57.926 2.27454e-05 59.3988ZM2.66669 2.66662L2.16669 2.66662L2.16669 3.6797L2.66669 3.6797L3.16669 3.6797L3.16669 2.66662L2.66669 2.66662ZM2.66669 5.70584L2.16669 5.70584L2.16669 7.73199L2.66669 7.73199L3.16669 7.73199L3.16669 5.70584L2.66669 5.70584ZM2.66669 9.75814L2.16669 9.75814L2.16669 11.7843L2.66669 11.7843L3.16669 11.7843L3.16669 9.75814L2.66669 9.75814ZM2.66669 13.8104L2.16669 13.8104L2.16669 15.8366L2.66669 15.8366L3.16669 15.8366L3.16669 13.8104L2.66669 13.8104ZM2.66669 17.8627L2.16669 17.8627L2.16669 19.8889L2.66669 19.8889L3.16669 19.8889L3.16669 17.8627L2.66669 17.8627ZM2.66669 21.915L2.16669 21.915L2.16669 23.9412L2.66669 23.9412L3.16669 23.9412L3.16669 21.915L2.66669 21.915ZM2.66669 25.9673L2.16669 25.9673L2.16669 27.9935L2.66669 27.9935L3.16669 27.9935L3.16669 25.9673L2.66669 25.9673ZM2.66669 30.0196L2.16669 30.0196L2.16669 32.0458L2.66669 32.0458L3.16669 32.0458L3.16669 30.0196L2.66669 30.0196ZM2.66669 34.0719L2.16669 34.0719L2.16669 36.0981L2.66669 36.0981L3.16669 36.0981L3.16669 34.0719L2.66669 34.0719ZM2.66669 38.1242L2.16669 38.1242L2.16669 40.1504L2.66669 40.1504L3.16669 40.1504L3.16669 38.1242L2.66669 38.1242ZM2.66669 42.1765L2.16669 42.1765L2.16669 44.2027L2.66669 44.2027L3.16669 44.2027L3.16669 42.1765L2.66669 42.1765ZM2.66669 46.2288L2.16669 46.2288L2.16669 48.255L2.66669 48.255L3.16669 48.255L3.16669 46.2288L2.66669 46.2288ZM2.66669 50.2811L2.16669 50.2811L2.16669 52.3073L2.66669 52.3073L3.16669 52.3073L3.16669 50.2811L2.66669 50.2811ZM2.66669 54.3334L2.16669 54.3334L2.16669 56.3596L2.66669 56.3596L3.16669 56.3596L3.16669 54.3334L2.66669 54.3334ZM2.66669 58.3857L2.16669 58.3857L2.16669 59.3988L2.66669 59.3988L3.16669 59.3988L3.16669 58.3857L2.66669 58.3857Z" fill="#02A391" />
            </svg>
          </div>
          <div className="grid lg:grid-cols-2 bg-white border border-[#F2F2F2] shadow-[0px_4px_4px_rgba(0,0,0,0.25)] rounded-2xl px-40 py-20">
            <div>
              <Image src="/images/assessment2.svg" alt="assessment-flow-1" width={436} height={279} />
            </div>
            <div className="flex flex-col gap-3">
              <div className="flex justify-center items-center bg-[#1F4CEF] border-4 border-[#BDCBFF] rounded-full w-[54px] h-[54px]">
                <span className="text-white font-semibold text-[24px]">2</span>
              </div>
              <div>
                <p className="text-black text-4xl font-medium">לורם איפסום לורם איפסום</p>
                <p className="text-black text-4xl font-medium">לורם איפסום</p>
              </div>
              <div>
                <p className="text-[#535768]">לורם איפסום דולור סיט אמט, קונסקטורר אדיפיסינג אלית. סד קמצעטור</p>
                <p className="text-[#535768]">אדיפיסינג איילום וסטיבולום. פרינציפלוס פוסיליס קוויסק אליט לקטוס</p>
                <p className="text-[#535768]">פלטה פטנטה, ולופטה קראסוס קונסקטורר קוויס.</p>
              </div>
            </div>
          </div>
          <div className="flex justify-center">
            <svg width="6" height="63" viewBox="0 0 6 63" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M2.02656e-05 2.66662C2.033e-05 4.13938 1.19393 5.33329 2.66669 5.33329C4.13945 5.33329 5.33335 4.13938 5.33335 2.66662C5.33335 1.19386 4.13945 -4.44102e-05 2.66669 -4.43459e-05C1.19393 -4.42815e-05 2.02012e-05 1.19386 2.02656e-05 2.66662ZM2.27454e-05 59.3988C2.28098e-05 60.8715 1.19393 62.0654 2.66669 62.0654C4.13945 62.0654 5.33336 60.8715 5.33336 59.3988C5.33336 57.926 4.13945 56.7321 2.66669 56.7321C1.19393 56.7321 2.2681e-05 57.926 2.27454e-05 59.3988ZM2.66669 2.66662L2.16669 2.66662L2.16669 3.6797L2.66669 3.6797L3.16669 3.6797L3.16669 2.66662L2.66669 2.66662ZM2.66669 5.70584L2.16669 5.70584L2.16669 7.73199L2.66669 7.73199L3.16669 7.73199L3.16669 5.70584L2.66669 5.70584ZM2.66669 9.75814L2.16669 9.75814L2.16669 11.7843L2.66669 11.7843L3.16669 11.7843L3.16669 9.75814L2.66669 9.75814ZM2.66669 13.8104L2.16669 13.8104L2.16669 15.8366L2.66669 15.8366L3.16669 15.8366L3.16669 13.8104L2.66669 13.8104ZM2.66669 17.8627L2.16669 17.8627L2.16669 19.8889L2.66669 19.8889L3.16669 19.8889L3.16669 17.8627L2.66669 17.8627ZM2.66669 21.915L2.16669 21.915L2.16669 23.9412L2.66669 23.9412L3.16669 23.9412L3.16669 21.915L2.66669 21.915ZM2.66669 25.9673L2.16669 25.9673L2.16669 27.9935L2.66669 27.9935L3.16669 27.9935L3.16669 25.9673L2.66669 25.9673ZM2.66669 30.0196L2.16669 30.0196L2.16669 32.0458L2.66669 32.0458L3.16669 32.0458L3.16669 30.0196L2.66669 30.0196ZM2.66669 34.0719L2.16669 34.0719L2.16669 36.0981L2.66669 36.0981L3.16669 36.0981L3.16669 34.0719L2.66669 34.0719ZM2.66669 38.1242L2.16669 38.1242L2.16669 40.1504L2.66669 40.1504L3.16669 40.1504L3.16669 38.1242L2.66669 38.1242ZM2.66669 42.1765L2.16669 42.1765L2.16669 44.2027L2.66669 44.2027L3.16669 44.2027L3.16669 42.1765L2.66669 42.1765ZM2.66669 46.2288L2.16669 46.2288L2.16669 48.255L2.66669 48.255L3.16669 48.255L3.16669 46.2288L2.66669 46.2288ZM2.66669 50.2811L2.16669 50.2811L2.16669 52.3073L2.66669 52.3073L3.16669 52.3073L3.16669 50.2811L2.66669 50.2811ZM2.66669 54.3334L2.16669 54.3334L2.16669 56.3596L2.66669 56.3596L3.16669 56.3596L3.16669 54.3334L2.66669 54.3334ZM2.66669 58.3857L2.16669 58.3857L2.16669 59.3988L2.66669 59.3988L3.16669 59.3988L3.16669 58.3857L2.66669 58.3857Z" fill="#02A391" />
            </svg>
          </div>
          <div className="grid lg:grid-cols-2 bg-white border border-[#F2F2F2] shadow-[0px_4px_4px_rgba(0,0,0,0.25)] rounded-2xl px-40 py-20">
            <div className="flex flex-col gap-3">
              <div className="flex justify-center items-center bg-[#1F4CEF] border-4 border-[#BDCBFF] rounded-full w-[54px] h-[54px]">
                <span className="text-white font-semibold text-[24px]">3</span>
              </div>
              <div>
                <p className="text-black text-4xl font-medium">לורם איפסום לורם איפסום</p>
                <p className="text-black text-4xl font-medium">לורם איפסום</p>
              </div>
              <div>
                <p className="text-[#535768]">לורם איפסום דולור סיט אמט, קונסקטורר אדיפיסינג אלית. סד קמצעטור</p>
                <p className="text-[#535768]">אדיפיסינג איילום וסטיבולום. פרינציפלוס פוסיליס קוויסק אליט לקטוס</p>
                <p className="text-[#535768]">פלטה פטנטה, ולופטה קראסוס קונסקטורר קוויס.</p>
              </div>
            </div>
            <div className="flex flex-col items-center">
              <svg width="124" height="99" viewBox="0 0 124 99" fill="none" xmlns="http://www.w3.org/2000/svg">
                <circle cx="64.7059" cy="50.3579" r="48.4262" fill="#F1F3FF" />
                <circle cx="19.315" cy="17.66" r="3.03526" fill="#F1F3FF" />
                <circle cx="97.8182" cy="5.65662" r="5.65662" fill="#F1F3FF" />
                <circle cx="20.282" cy="81.5384" r="5.38069" fill="#F1F3FF" />
                <circle cx="116.582" cy="76.2957" r="5.38069" fill="#F1F3FF" />
                <circle cx="106.096" cy="82.366" r="2.62136" fill="#F1F3FF" />
                <path d="M72.4394 4.01144C72.2794 3.97742 72.2794 3.7491 72.4394 3.71508L74.8581 3.20073C74.9164 3.18833 74.962 3.1429 74.9746 3.08465L75.4954 0.682961C75.53 0.523777 75.757 0.523776 75.7915 0.682961L76.3123 3.08465C76.325 3.1429 76.3706 3.18833 76.4289 3.20073L78.8476 3.71508C79.0076 3.7491 79.0076 3.97742 78.8476 4.01144L76.4289 4.52579C76.3706 4.53819 76.325 4.58361 76.3123 4.64186L75.7915 7.04356C75.757 7.20274 75.53 7.20274 75.4954 7.04356L74.9746 4.64186C74.962 4.58361 74.9164 4.53819 74.8581 4.52579L72.4394 4.01144Z" fill="#C4CBF5" />
                <path d="M6.68396 57.5656C6.7457 57.2739 7.16211 57.2739 7.22386 57.5656L8.14625 61.9233C8.16873 62.0295 8.25139 62.1127 8.35747 62.1358L12.6702 63.0753C12.9598 63.1384 12.9598 63.5514 12.6702 63.6145L8.35747 64.554C8.25139 64.5771 8.16873 64.6603 8.14625 64.7665L7.22386 69.1242C7.16211 69.4159 6.7457 69.4159 6.68396 69.1242L5.76157 64.7665C5.73909 64.6603 5.65642 64.5771 5.55035 64.554L1.23765 63.6145C0.948056 63.5514 0.948058 63.1384 1.23766 63.0753L5.55035 62.1358C5.65642 62.1127 5.73909 62.0295 5.76157 61.9233L6.68396 57.5656Z" fill="#C4CBF5" />
                <path d="M107.985 18.935C108.047 18.6433 108.463 18.6433 108.525 18.935L109.063 21.4772C109.086 21.5834 109.168 21.6666 109.274 21.6897L111.798 22.2393C112.087 22.3024 112.087 22.7155 111.798 22.7785L109.274 23.3282C109.168 23.3513 109.086 23.4345 109.063 23.5407L108.525 26.0828C108.463 26.3746 108.047 26.3746 107.985 26.0828L107.447 23.5407C107.425 23.4345 107.342 23.3513 107.236 23.3282L104.713 22.7785C104.423 22.7155 104.423 22.3024 104.713 22.2393L107.236 21.6897C107.342 21.6666 107.425 21.5834 107.447 21.4772L107.985 18.935Z" fill="#C4CBF5" />
                <path d="M119.108 59.6929L119.953 63.6849L123.888 64.5421L119.953 65.3994L119.108 69.3914L118.263 65.3994L114.328 64.5421L118.263 63.6849L119.108 59.6929Z" fill="white" />
                <rect x="28.0234" y="13.2738" width="73.3268" height="73.3268" rx="36.6634" fill="url(#paint0_linear_30_2046)" />
                <rect x="28.0234" y="13.2738" width="73.3268" height="73.3268" rx="36.6634" stroke="#818BFF" strokeWidth="1.47486" />
                <path d="M77.051 38.0952C78.4427 36.7037 80.6994 36.7036 82.091 38.0952C83.4822 39.4867 83.4821 41.7426 82.091 43.1343L64.1467 61.0786C64.0509 61.1744 63.9475 61.2652 63.8381 61.3521L63.7717 61.4038L63.7189 61.4702C63.6312 61.5807 63.5413 61.684 63.4465 61.7788C62.0549 63.1703 59.7981 63.1702 58.4064 61.7788L47.2834 50.6558C45.8917 49.2641 45.8917 47.0074 47.2834 45.6157C48.6749 44.2244 50.9308 44.2245 52.3224 45.6157L60.4055 53.6978L60.9269 54.2192L61.4474 53.6978L77.051 38.0952Z" fill="#818BFF" stroke="white" strokeWidth="1.47486" />
                <defs>
                  <linearGradient id="paint0_linear_30_2046" x1="64.6868" y1="63.0504" x2="64.6868" y2="98.8158" gradientUnits="userSpaceOnUse">
                    <stop stopColor="white" />
                    <stop offset="1" stopColor="#C6CAFF" />
                  </linearGradient>
                </defs>
              </svg>
              <p className="text-black text-4xl font-medium mt-4">סיימת את האבחון בהצלחה!</p>
              <p className="text-[#828194] mt-3">לורם איפסום דולור סיט אמט, קונסקטורר אדיפיסינג אלית. סד</p>
              <p className="text-[#828194]">קמצעטור אדיפיסי נג איילום וסטיבולום. פרינציפלוס פוסיליס</p>
              <p className="text-[#828194]">קוויסק אליט לקטוס פלטה פטנטה, .</p>
              <button className="bg-[#1F4CEF] mt-8 text-white text-xl font-semibold rounded-2xl w-[324px] h-[48px]">
                אישור
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Why Section */}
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

      {/* Chart Section */}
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

          <div className="mt-12 sm:mt-14 scroll-animate grid grid-cols-1 lg:grid-cols-2 gap-4 bg-white border border-[#DFE2EF] px-10 py-6 rounded-lg" data-animation="fade-up" style={{ animationDelay: "400ms" }}>
            <div className="flex justify-center items-center border-l border-l-black/10">
              <Image src="/images/chart2.svg" alt="" width={660} height={334} />
            </div>
            <div className="flex justify-center items-center">
              <Image src="/images/chart1.svg" alt="" width={334} height={316} />
            </div>
          </div>
        </div>
      </section>

      {/* Faq Section */}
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

      {/* Salesperson Section */}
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
