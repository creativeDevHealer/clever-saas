"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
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
  const [openFaqIndex, setopenFaqIndex] = useState(0);
  const cards = ["/images/card1.svg", "/images/card2.svg", "/images/card3.svg", "/images/card4.svg", "/images/card5.svg"] as const;
  const [selectedRole, setSelectedRole] = useState<"agent" | "business">(variant === "employer" ? "business" : "agent");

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
        className="relative overflow-hidden bg-[linear-gradient(110deg,#0D123F_0%,#070C3A_40%,#030A34_100%)] pb-36 pt-24 text-white sm:pb-96 sm:pt-56"
        dir="rtl"
      >
        <div className="pointer-events-none absolute left-0 top-0 bottom-0 z-10 hidden w-[560px] lg:block xl:w-[630px]">
          <Image
            src="/images/shine.svg"
            alt=""
            fill
            className="opacity-70 object-cover object-top"
            aria-hidden="true"
          />
        </div>
        {selectedRole === "agent" ? (
          <Image
            src="/images/image2.svg"
            alt=""
            width={613}
            height={575}
            className="pointer-events-none absolute left-0 top-40 z-20 hidden h-auto w-[690px] max-w-none lg:block"
            aria-hidden="true"
          />
        ) : (
          <Image
            src="/images/hero-image-employ.svg"
            alt=""
            width={613}
            height={575}
            className="pointer-events-none absolute left-0 top-40 z-20 hidden h-auto w-[690px] max-w-none lg:block"
            aria-hidden="true"
          />
        )}

        <div className="relative z-20 mx-auto w-full pr-20">
          <div
            className="flex justify-between"
            dir="ltr"
          >
            <div className="relative flex justify-start overflow-visible">
              {selectedRole === "agent" ? (
                <Image
                  src="/images/image2.svg"
                  alt="לוח משרות ותוצאות התאמה"
                  width={613}
                  height={575}
                  className="h-auto w-full max-w-[613px] lg:hidden"
                  priority
                />
              ) : (
                <Image
                  src="/images/hero-image-employ.svg"
                  alt="לוח משרות ותוצאות התאמה"
                  width={613}
                  height={575}
                  className="h-auto w-full max-w-[613px] lg:hidden"
                  priority
                />
              )}
            </div>

            <div className="w-full max-w-[640px] justify-self-end text-right" dir="rtl">
              <div className="footer-title-regular mb-5 flex items-center justify-start gap-3 text-[29px] leading-[29px]">
                <span className={selectedRole === "business" ? "text-white" : "text-[#828194]"}>בעל עסק</span>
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
                  className="relative h-10 w-[74px] rounded-full border border-[#BAC0DD] bg-transparent transition-all cursor-pointer"
                  aria-label="החלפת מצב"
                >
                  <span
                    className={`absolute top-[6px] h-7 w-7 rounded-full bg-white shadow-sm transition-all ${selectedRole === "agent" ? "left-[6px]" : "left-[41px]"
                      }`}
                  />
                </button>
                <span className={selectedRole === "agent" ? "text-white" : "text-[#828194]"}>סוכן</span>
              </div>

              <p className="w-full max-w-[655px] text-[58px] font-light">
                גם לחפש וגם לגייס
              </p>

              <p className="text-[58px] font-bold">
                אנשי מכירות במקום אחד
              </p>
              <p className="landing-top-subtitle mt-3 w-full max-w-[645px]">
                ברוכים הבאים לפלטפורמה שמביאה אותך ישר אל המועמדים המתאימים ביותר לעסק שלך.
                כאן תוכל לראות בדיוק מי מתאים לכל משרה, עם אחוזי התאמה ברורים, לחסוך זמן על
                מועמדים לא רלוונטיים ולהשיג תוצאות אמיתיות שמקדמות את העסק שלך.
              </p>

              <button
                type="button"
                className="landing-top-button mt-10 max-w-full text-[24px] leading-[24px] text-white sm:text-[26px] sm:leading-[26px]"
              >
                {selectedRole === "agent" ? "חפש משרה" : "פרסם מודעה"}
              </button>

              <p className="mt-14 text-[18px] font-light leading-[26px] text-white">
                הדרך למשרה הבאה מתחילה עכשיו
              </p>

              <div className="mt-4 w-full max-w-[640px] overflow-x-auto sm:overflow-visible" dir="ltr">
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
          </div>

          <div className="mt-8 sm:mt-48 ml-32 mr-12">
            <Image
              src="/images/clever-hr.svg"
              alt="לוגואים"
              width={1280}
              height={99}
              className="h-auto w-full"
            />
          </div>
        </div>

        <div className="pointer-events-none absolute -bottom-[250px] left-1/2 z-10 h-[500px] w-[180%] min-w-[1500px] -translate-x-1/2 rounded-t-[100%] bg-[#ECEEF3]" />

        <div className="pointer-events-none absolute bottom-42 left-1/2 z-30 -translate-x-1/2">
          <Image
            src="/images/arrow-down.svg"
            alt=""
            width={96}
            height={96}
            className="h-[160px] w-[160px]"
          />
        </div>
      </section>

      <section className="relative bg-[#ECEEF3] pb-20 pt-24 sm:pb-24 sm:pt-28" dir="rtl">
        <div className="relative mx-auto w-full max-w-[1440px] px-4 sm:px-6">
          <div className="text-center">
            <p className="footer-title-regular text-[56px] leading-[62px] text-[#272B44]">
              הכירו את Sales Snipers
            </p>
            <h2 className="faq-title-semibold mt-2 text-[62px] leading-[68px] text-[#12162F]">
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
                className="mx-auto h-auto w-full max-w-[278px]"
              />
            ))}
          </div>
        </div>
      </section>

      <section
        className="relative overflow-hidden bg-[linear-gradient(110deg,#0D123F_0%,#070C3A_35%,#030A34_100%)] pb-10 pt-14 text-white sm:pb-14 sm:pt-16"
        dir="rtl"
      >
        <div className="mx-auto w-full max-w-[100rem] px-4 sm:px-6">
          <div className="ml-auto w-full max-w-[100rem] text-right margin-right-7">
            <h1 className="landing-top-title max-w-full">
              מצא את המשרות שלך בקלות
              <br />
              לפי אחוזי התאמה למשרה
            </h1>
            <p className="landing-top-subtitle mt-4 max-w-full sm:mt-5">
              לורם איפסום דולור סיט אמט, קונסקטטור אדיפיסינג אלית. סד נונומי ניב אהנה קונסקטטור סד סוליסי טודר. דולור לקטוס פוסיליס סוספנדיס ויטיי מאוריס, נון ויבררה דיאם סאפיאן אט לקטוס.
            </p>
            <button
              type="button"
              className="landing-top-button footer-title-regular mt-7 max-w-full text-[24px] leading-[24px] text-white sm:text-[26px] sm:leading-[26px]"
            >
              הצטרפו עכשיו
            </button>
          </div>

          <div className="relative mt-10 pb-12 sm:mt-12 sm:pb-16 pt-20">
            <div className="relative mx-auto w-full max-w-[100rem]">
              <Image
                src="/images/line1.svg"
                alt=""
                width={360}
                height={149}
                className="pointer-events-none absolute right-[0.3rem] top-[-2.5rem] hidden h-auto w-[360px] lg:block"
                aria-hidden="true"
              />

              <Image
                src="/images/line2.svg"
                alt=""
                width={269}
                height={269}
                className="pointer-events-none absolute left-[27rem] top-[45rem] hidden h-auto w-[269px] lg:block"
                aria-hidden="true"
              />

              <Image
                src="/images/avatar.svg"
                alt=""
                width={209}
                height={301}
                className="pointer-events-none absolute left-[-10rem] top-[-9rem] z-20 hidden h-auto w-[209px] lg:block"
                aria-hidden="true"
              />

              <Image
                src="/images/image1.svg"
                alt="לוח משרות והתאמה"
                width={1241}
                height={887}
                className="relative z-10 mx-auto h-auto w-full max-w-[100rem]"
                priority
              />
            </div>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden bg-[#F2F4F8] py-16 sm:min-h-[844px] sm:py-20" dir="rtl">
        <div className="relative z-10 mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <div className="mx-auto max-w-[980px] text-center">
            <p className="footer-title-regular text-[42px] font-light leading-[52px] text-[#20253B] sm:text-[56px] sm:leading-[64px]">
              אבחון מועמדים
            </p>
            <h1 className="faq-title-semibold mt-3 text-[52px] font-semibold leading-[60px] text-[#0A0C23] sm:text-[68px] sm:leading-[74px]">
              לורם איפסום לורם איפסום
            </h1>
          </div>
        </div>
        <div className="mt-12 sm:mt-14 px-10">
          <Image
            src="/images/candidate-assessment.svg"
            alt="מדדות מכירה"
            width={1314}
            height={387}
            className="h-auto w-full"
          />
        </div>
      </section>

      <section className="bg-[#040a35] pb-28 pt-16 text-white sm:pb-36 sm:pt-20" dir="rtl">
        <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <div className="ml-auto max-w-[560px] text-right">
            <h2 className="faq-title-semibold text-[48px] leading-[52px] text-white sm:text-[72px] sm:leading-[76px]">
              למה דווקא אצלנו?
            </h2>
            <p className="footer-link-light mt-4 text-[18px] font-light leading-[30px] text-[#D3D7EF]">
              גלו מועמדים שמתאימים בדיוק למשרה שלכם, עם אחוזי התאמה שמאפשרים סינון מהיר
              ובחירה חכמה של הסוכן הנכון – הכל במקום אחד, ברור וממוקד.
            </p>
          </div>

          <div className="relative mt-12 hidden lg:block" dir="ltr">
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

            <div className="absolute top-[8px] right-[110px] flex h-[500px] w-[320px] flex-col rounded-[20px] border border-white/10 bg-[linear-gradient(180deg,rgba(69,76,115,0.75)_0%,rgba(35,40,73,0.9)_100%)] p-6 shadow-[0_25px_80px_rgba(2,6,40,0.6)]">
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
                className="mt-auto h-[50px] w-full rounded-[12px] bg-[#2B5AFA] footer-title-regular text-[24px] leading-[26px] text-white shadow-[0_14px_34px_rgba(43,90,250,0.45)]"
              >
                הצטרפו אלינו עכשיו
              </button>
            </div>
          </div>

          <div className="mt-10 rounded-2xl border border-white/20 bg-white/5 p-5 lg:hidden">
            <p className="faq-title-semibold text-center text-2xl text-white">השוואה מהירה</p>
            <div className="mt-5 space-y-4">
              {compareRows.map((row, idx) => (
                <div key={`mobile-row-${idx}`} className="rounded-xl border border-white/15 bg-white/5 p-4">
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
          className="pointer-events-none absolute left-0 top-10 z-0 h-auto w-[120px] opacity-10 sm:w-[156px]"
          aria-hidden="true"
        />
        <Image
          src="/images/chart-particle2.svg"
          alt=""
          width={87}
          height={150}
          className="pointer-events-none absolute right-0 top-20 z-0 h-auto w-[70px] sm:w-[87px]"
          aria-hidden="true"
        />
        <Image
          src="/images/chart-particle3.svg"
          alt=""
          width={190}
          height={183}
          className="pointer-events-none absolute bottom-0 right-0 z-0 h-auto w-[150px] opacity-10 sm:w-[190px]"
          aria-hidden="true"
        />

        <div className="relative z-10 mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <div className="mx-auto max-w-[980px] text-center">
            <p className="footer-title-regular text-[42px] font-light leading-[52px] text-[#20253B] sm:text-[56px] sm:leading-[64px]">
              אבחון מועמדים
            </p>
            <h1 className="faq-title-semibold mt-3 text-[52px] font-semibold leading-[60px] text-[#0A0C23] sm:text-[68px] sm:leading-[74px]">
              לורם איפסום לורם איפסום
            </h1>
            <p className="footer-link-light order-1 mx-auto mt-6 h-16 w-full max-w-[981px] self-stretch text-center text-[26px] font-light leading-[34px] capitalize text-[#535768]">
              לורם איפסום דולור סיט אמט, קונסקטורר אדיפיסינג אלית. סד קמצעטור אדיפיסינג איילום וסטיבולום. פרינציפלוס פוסיליס קוויסק אליט לקטוס פלטה פטנטה, ולופטה קראסוס קונסקטורר קוויס.
            </p>
          </div>

          <div className="mt-12 sm:mt-14">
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

      <section className="bg-[#040a35] pb-14 pt-16 text-white sm:pt-20" dir="rtl">
        <div className="mx-auto w-full max-w-[987px] px-4 sm:px-0">
          <h2 className="faq-title-semibold mx-auto w-full max-w-[987px] text-center text-[42px] leading-[50px] text-white sm:text-[60px] sm:leading-[70px]">
            שאלות נפוצות
          </h2>

          <div className="mt-10 space-y-3.5 sm:mt-12">
            {faqs.map((item, index) => {
              const isOpen = openFaqIndex === index;
              return (
                <button
                  key={`${item.question}-${index}`}
                  type="button"
                  onClick={() => setopenFaqIndex(isOpen ? -1 : index)}
                  className="w-full rounded-2xl border border-[#9EA5CB] bg-[#1B1F45] px-5 py-4 text-right shadow-[0_12px_30px_rgba(2,6,30,0.25)] sm:px-7 sm:py-5"
                >
                  <span className="flex items-center justify-between gap-4">
                    <span className="employer-faq-question">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`h-[18px] w-[18px] flex-none text-[#FAFDFF] transition-transform ${isOpen ? "rotate-180" : ""
                        }`}
                    />
                  </span>

                  <span
                    className={`employer-faq-answer block overflow-hidden transition-all ${isOpen ? "mt-3 max-h-8 opacity-100" : "max-h-0 opacity-0"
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

      <footer className="bg-[#040a35] text-white" dir="rtl">
        <div
          className={`mx-auto w-full py-12 max-w-[100rem] px-4 sm:px-0"
          }`}
        >
          <div className="grid gap-10 lg:grid-cols-[1.3fr_2fr]">
            <div className="text-right">
              <Image
                src="/images/logo-white.svg"
                alt="Clever"
                width={127}
                height={30}
                className="mr-0 h-8 w-auto"
              />
              <p className="footer-title-regular order-1 mt-5 h-[110px] w-[401px] max-w-full self-stretch text-right text-[16px] font-normal leading-[22px] text-[#FAFDFF]">
                לורם איפסום דולור סיט אמט, קונסקטורר אדיפיסינג אלית קונסקטורר אדיפיסינג
                אלית. סת אלמנקום ניסי נון ניבאה. דס איאקוליס וולופטה דיאם. וסטיבולום
                אט דולור, קראס אגת לקטוס וואל אאוגו וסטיבולום סוליסי טידום בעליק.
                קונדימנטום קורוס בליקרה, נונסטי קלובר בריקנה סטום, לפריקך תצטריק לרטי.
              </p>
            </div>

            <div className="grid gap-8 sm:grid-cols-3">
              <div className="text-right">
                <p className="footer-title-regular text-base font-normal leading-[18px] text-white">קישורים</p>
                <div className="mt-4 flex flex-col gap-3">
                  <Link href="#" className={footerLinkClass}>
                    כל סוכני המכירות
                  </Link>
                  <Link href="#" className={footerLinkClass}>
                    המודעות שלי
                  </Link>
                  <Link href="#" className={footerLinkClass}>
                    הצטרפות ל-Clever
                  </Link>
                  <Link href="#" className={footerLinkClass}>
                    כל המועמדים
                  </Link>
                </div>
              </div>

              <div className="text-right">
                <p className="footer-title-regular text-base font-normal leading-[18px] text-white">סוגי סוכני מכירות</p>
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
                <p className="footer-title-regular text-base font-normal leading-[18px] text-white">עוד</p>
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

          <div className="mt-10 h-px w-full bg-white/25" />

          <div className="mt-8 flex w-full flex-wrap items-center justify-between gap-5" dir="ltr">
            <div className="flex items-center gap-2.5">
              <a
                href="#"
                aria-label="YouTube"
                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#DFE1EC] text-[#050b2b] transition-opacity hover:opacity-85"
              >
                <Youtube className="h-3.5 w-3.5" />
              </a>
              <a
                href="#"
                aria-label="Instagram"
                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#DFE1EC] text-[#050b2b] transition-opacity hover:opacity-85"
              >
                <Instagram className="h-3.5 w-3.5" />
              </a>
              <a
                href="#"
                aria-label="TikTok"
                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#DFE1EC] text-[#050b2b] transition-opacity hover:opacity-85"
              >
                <Music2 className="h-3.5 w-3.5" />
              </a>
              <a
                href="#"
                aria-label="Facebook"
                className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#DFE1EC] text-[#050b2b] transition-opacity hover:opacity-85"
              >
                <Facebook className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-5 text-md text-[#DFE1EC]" dir="rtl">
              <span className="footer-link-light whitespace-nowrap" dir="ltr">
                © 2026 Clever
              </span>
              <Link href="#" className="footer-link-light transition-colors hover:text-white">
                תנאי שימוש
              </Link>
              <Link href="#" className="footer-link-light transition-colors hover:text-white">
                פרטיות
              </Link>
              <Link href="#" className="footer-link-light transition-colors hover:text-white">
                נגישות
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </main>
  );
}
