"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { ArrowDown2, Instagram, SearchNormal, TickSquare, Youtube } from "@/lib/iconsax";

type LandingVariant = "candidate" | "employer";

type LandingPageProps = {
  variant: LandingVariant;
  onSignIn: () => void;
  /** Receives the role currently selected on the landing toggle. */
  onSignUp: (role: "agent" | "business") => void;
};

type FaqItem = {
  question: string;
  answer: string;
};

const footerLinkClass =
  "footer-link-thin block h-[18px] min-w-[105px] w-max whitespace-nowrap flex-none self-stretch text-right text-[16px] leading-[18px] text-[#DFE1EC] transition-colors hover:text-white";

const faqsEmployer: FaqItem[] = [
  {
    question: "האם השימוש ב-Clever עולה כסף?",
    answer:
      "כן. תמחור Clever מבוסס על פרסום מודעות: אפשר לרכוש מודעה אחת, חבילת מודעות או לבחור מנוי חודשי מתחדש עבור מודעות - כדי שתוכלו להתאים את ההוצאה לצורך ולנפח הגיוס שלכם.",
  },
  {
    question: "כמה זמן לוקח לפרסם מודעה?",
    answer:
      "לאחר השלמת כל שדות החובה ואישור התשלום, המשרה עולה לאוויר באופן מיידי ותוכלו להתחיל לקבל מועמדים מותאמים למשרה שלכם.",
  },
  {
    question: "האם אפשר לערוך את המודעה לאחר פרסום?",
    answer:
      "כן. אפשר לערוך משרה גם אחרי שהיא באוויר, והמערכת תעדכן בהתאם את ההמלצות והמועמדים המוצעים למשרה.",
  },
  {
    question: "מה ההבדל בין סוכן מכירות מאובחן לסוכן מכירות לא מאובחן?",
    answer:
      "סוכן מכירות שעבר אבחון מכירות מקצועי מציג פרופיל מקצועי מעמיק יותר - כולל סגנון מכירה וחוזקות. זה נותן לכם יותר מידע לפני קבלת החלטה, אבל גם סוכנים לא מאובחנים עדיין מופיעים במערכת עם אחוזי התאמה למשרה שלכם.",
  },
  {
    question: "האם כל הסוכנים מעלים הקלטות/סרטון הכרות?",
    answer:
      "לא. זה אופציונלי ותלוי בבחירת המועמד. אנחנו כן מעודדים השלמת פרופיל כדי שתוכלו לקבל תמונה עשירה יותר עוד לפני השיחה הראשונה.",
  },
  {
    question: "האם אפשר לנהל את הגיוס עם עוד אנשים?",
    answer:
      "כן. אפשר לעבוד בצוות באמצעות אותו חשבון ולנהל יחד מודעות, מועמדים ותהליך גיוס - בצורה פשוטה ומרוכזת.",
  },
  {
    question: "מה קורה למודעות כשהמנוי/החבילה מסתיימת?",
    answer:
      "בסיום תקופת הפרסום (מודעה/חבילה/מנוי), המודעות מפסיקות להיות פעילות ולא יוצגו למועמדים. הן לא נמחקות - נשמרות אצלכם בארכיון, ותוכלו להפעיל אותן מחדש באמצעות רכישת מודעה/חבילה או דרך המנוי, לפי הצורך.",
  },
  {
    question: "האם אפשר לגייס בדיסקרטיות?",
    answer:
      "כן. ניתן לפרסם משרה חסויה ולקבל מועמדים רלוונטיים בלי לחשוף את שם החברה והלוגו. כך אפשר להתקדם בתהליך בצורה שקטה ומבוקרת, עד שמחליטים לחשוף פרטים.",
  },
];

const faqsAgent: FaqItem[] = [
  {
    question: "האם השימוש ב-Clever עולה כסף?",
    answer:
      "לא. השימוש ב-Clever חינמי לחלוטין לסוכני מכירות. אתם בונים פרופיל, מקבלים אחוזי התאמה למשרות ומגישים מועמדות - בלי לשלם.",
  },
  {
    question: "כמה זמן לוקח להקים פרופיל ולהתחיל?",
    answer:
      "לאחר מילוי הפרטים הבסיסיים, הפרופיל מוכן והמשרות המתאימות מוצגות לכם מיד עם אחוזי התאמה - כדי שתוכלו להתחיל להגיש מועמדות בלי לחכות.",
  },
  {
    question: "מי רואה את הפרטים שלי לפני שאני מגיש מועמדות?",
    answer:
      "עד להגשת מועמדות, מעסיקים רואים רק שם פרטי - בלי טלפון ובלי מייל. הפרטים המלאים נחשפים אך ורק לאחר שאתם בוחרים להגיש מועמדות למשרה.",
  },
  {
    question: "מה זה אבחון המכירות וכמה הוא חשוב?",
    answer:
      "אבחון מכירות מקצועי וקצר שממפה את סגנון המכירה והחוזקות שלכם. אין בו \"עבר/נכשל\" - הוא רק מוסיף עומק לפרופיל ועוזר לכם לבלוט מול מעסיקים.",
  },
  {
    question: "האם חובה להעלות הקלטות/סרטון הכרות?",
    answer:
      "לא. זה אופציונלי לחלוטין ותלוי בבחירה שלכם. פרופיל מלא יותר נותן למעסיק תמונה עשירה יותר עוד לפני השיחה - אבל ההחלטה בידיים שלכם.",
  },
  {
    question: "אילו סוגי משרות אמצא ב-Clever?",
    answer:
      "רק תפקידי מכירות. בלי רעש מסביב ובלי מודעות לא רלוונטיות - כדי שתגיעו מהר להזדמנויות שבאמת מתאימות לכם וליכולות שלכם.",
  },
  {
    question: "איך עובדים אחוזי ההתאמה למשרה?",
    answer:
      "לפי הפרופיל והאבחון שלכם, המערכת מציגה לכל משרה אחוז התאמה ברור. כך אתם מתמקדים במה ששווה להגיש אליו מועמדות - פחות ניחושים, יותר דיוק.",
  },
  {
    question: "האם אפשר לחפש עבודה בדיסקרטיות, גם אם אני כבר מועסק?",
    answer:
      "כן. נשארים אנונימיים עד הרגע שבו מחליטים להגיש מועמדות, כך שאפשר לבדוק הזדמנויות בשקט - בלי לחשוף את עצמכם למעסיק הנוכחי.",
  },
];

const compareHeaders = ["אתרי דרושים כלליים", "לינקדאין", "פייסבוק"] as const;

type CompareTableRow = {
  label: string;
  cells: [string, string, string];
  clever: string;
};

const compareRowsEmployer: CompareTableRow[] = [
  {
    label: "איכות",
    cells: ["כל סוגי הדרושים", "ללא סינון מועמדים", "ללא סינון מועמדים"],
    clever: "סוכני מכירות בלבד, מסוננים ומוצגים באחוזי התאמה למשרה",
  },
  {
    label: "עלות",
    cells: ["תשלום גם על קהל לא רלוונטי", "עלות חשיפה משתנה", "עלות חשיפה משתנה" ],
    clever: "תשלום פר-מודעה או מנוי מודעות חודשי - ברור ומדויק",
  },
  {
    label: "תמורה",
    cells: ["קורות חיים בלבד", "חשיפה בלבד", "חשיפה בלבד"],
    clever: "אחוזי התאמה למשרה + פרופיל מועמד מלא + מידע חיוני נוסף",
  },
  {
    label: "שקיפות",
    cells: ["רושם ראשוני רק בראיון", "רושם ראשוני רק בראיון", "רושם ראשוני רק בראיון"],
    clever: "התרשמות ראשונה עוד לפני הראיון",
  },
];

const compareRowsAgent: CompareTableRow[] = [
  {
    label: "איכות",
    cells: ["כל סוגי המשרות", "משרות ללא סינון", "משרות ללא סינון"],
    clever: "משרות מכירות בלבד, מותאמות לך ומוצגות באחוזי התאמה",
  },
  {
    label: "עלות",
    cells: ["חינמי אך לא ממוקד", "פרימיום בתשלום ליתרון", "חינמי אך לא ממוקד"],
    clever: "חינמי לחלוטין לסוכני מכירות",
  },
  {
    label: "תמורה",
    cells: ["שליחת קורות חיים בלבד", "חשיפה בלבד", "חשיפה בלבד"],
    clever: "פרופיל מלא + אחוזי התאמה למשרה + כלים לבלוט",
  },
  {
    label: "שקיפות",
    cells: ["נחשפים כבר בשלב הקו\"ח", "פרופיל גלוי למעסיק הנוכחי", "פרופיל גלוי"],
    clever: "אנונימי עד שמחליטים להגיש מועמדות",
  },
];

type MobileCompareRow = { label: string; value: string };

const mobileCompareEmployer: MobileCompareRow[] = [
  { label: "עלות", value: "תשלום ישיר, ללא הפתעות" },
  { label: "איכות", value: "אנשי מכירות בלבד" },
  { label: "תמורה", value: "פרופיל + אחוזי התאמה" },
  { label: "שקיפות", value: "מידע מלא לפני שמחליטים" },
];

const mobileCompareAgent: MobileCompareRow[] = [
  { label: "עלות", value: "חינמי לסוכנים לחלוטין" },
  { label: "איכות", value: "משרות מכירות בלבד" },
  { label: "תמורה", value: "פרופיל + אחוזי התאמה + כלים לבלוט" },
  { label: "שקיפות", value: "אנונימי עד שמגישים מועמדות" },
];

const heroAgentTypeOptions = [
  "סוכן מכירות טלפוני",
  "סוכן מכירות פרונטלי",
  "סוכן מכירות היברידי",
  "סוכן מכירות שטח",
  "מנהל מכירות",
] as const;

const heroExperienceOptions = [
  "ללא ניסיון",
  "עד שנה של ניסיון",
  "עד שנתיים של ניסיון",
  "עד 3 שנות ניסיון",
  "מעל 3 שנות ניסיון"
] as const;

const heroLeadTypeOptions = [
  "לידים חמים",
  "לידים קרים",
  "איתור לידים עצמאי",
  "ריטנשן",
] as const;

const heroAudienceTypeOptions = [
  "B2B",
  "B2C",
  "B2E",
  "B2G",
  "B2T"
] as const;

const heroGoodAtOptions = [
  "מכירות טלפוניות",
  "מכירות פרונטליות",
  "מכירות שטח",
  "מכירות קמעונאיות",
  "ניהול מכירות",
] as const;

const heroAreaOfResidenceOptions = [
  "מרכז",
  "צפון",
  "דרום",
  "ירושלים והסביבה",
  "כל הארץ",
] as const;

const featureCardsEmployer = [
  {
    title: "הגשת מועמדות אנונימית",
    description: "ב-Clever מנגישים לך מועמדים איכותיים שכבר מועסקים - בלי שיחששו להיחשף. יותר היענות, יותר מועמדים רלוונטיים, ופחות \"נעלמים באמצע\" בגלל חוסר דיסקרטיות.",
    icon: "percentage"
  },
  {
    title: "סוכני מכירות בלבד",
    description: "ב-Clever דואגים למאגר ממוקד לתפקידי מכירות בלבד. המאגר וההתאמות הם רק לעולם המכירות - סינון מהיר יותר ותהליך גיוס קצר יותר.",
    icon: "chat"
  },
  {
    title: "התרשמות ישירה",
    description: "ב-Clever לא מסתמכים רק על קו\"ח. אתה מקבל תמונה אמיתית: אודות, הישגים וקבצים נלווים מאפשרים להבין התאמה לפני שיחה - ולחסוך זמן וראיונות מיותרים.",
    icon: "document"
  },
  {
    title: "אבחון מועמד",
    description: "אבחון מכירות קצר שממפה סגנון וכישורים מרכזיים. ב-Clever מוסיפים לך שכבת מידע מקצועית על יכולות המכירה וסגנון העבודה של הסוכן.",
    icon: "checkmark"
  },
  {
    title: "הצגת אחוזי התאמה למשרה",
    description: "אתה מקבל רשימה מדורגת של המועמדים המתאימים - בלי לנחש. Clever מצמצמת מיסמאצ'ים וחוסכת שעות סינון, כדי שתגיע מהר למועמד הנכון.",
    icon: "percentage"
  }
] as const;

const featureCardsAgent = [
  {
    title: "הגשת מועמדות אנונימית",
    description: "נשארים אנונימיים עד להגשת מועמדות. מעסיקים רואים רק שם פרטי, והפרטים המלאים נחשפים רק לאחר ההגשה.",
    icon: "percentage"
  },
  {
    title: "דרושים במכירות בלבד",
    description: "כאן תמצאו תפקידי מכירות בלי מודעות לא רלוונטיות, כדי להגיע מהר להזדמנויות שמתאימות לך וליכולות שלך.",
    icon: "chat"
  },
  {
    title: "פרופיל שבאמת מציג אותך",
    description: "מוסיפים אודות, הישגים וקבצים רלוונטיים כדי להציג את הערך שלך כבר בפרופיל ולקבל יותר פניות איכותיות.",
    icon: "document"
  },
  {
    title: "אבחון מכירות מקצועי",
    description: "אבחון שממפה סגנון מכירה וחוזקות, מעמיק את הפרופיל ועוזר לבלוט מול מעסיקים.",
    icon: "checkmark"
  },
  {
    title: "הצגת אחוזי התאמה למשרה",
    description: "רואים אילו משרות מתאימות לפי אחוז התאמה ברור, פחות ניחושים ויותר דיוק בבחירת המשרות שכדאי להגיש אליהן.",
    icon: "percentage"
  }
] as const;

export default function LandingPage({
  variant,
  onSignIn,
  onSignUp: onSignUpWithRole,
}: LandingPageProps) {
  const router = useRouter();
  const [openFaqIndexes, setOpenFaqIndexes] = useState<number[]>([0]);
  const [selectedRole, setSelectedRole] = useState<"agent" | "business">(variant === "employer" ? "business" : "agent");
  // Sign-up CTAs pass the currently toggled role so onboarding preselects it.
  const onSignUp = () => onSignUpWithRole(selectedRole);

  const faqList = selectedRole === "business" ? faqsEmployer : faqsAgent;
  const compareRows =
    selectedRole === "business" ? compareRowsEmployer : compareRowsAgent;
  const mobileCompareRows =
    selectedRole === "business" ? mobileCompareEmployer : mobileCompareAgent;
  const featureCards =
    selectedRole === "business" ? featureCardsEmployer : featureCardsAgent;

  const [heroAudienceType, setHeroAudienceType] = useState("");
  const [heroLeadType, setHeroLeadType] = useState("");
  const [heroAgentType, setHeroAgentType] = useState("");

  const [heroGoodAt, setHeroGoodAt] = useState("");
  const [heroExperience, setHeroExperience] = useState("");
  const [heroAreaOfResidence, setHeroAreaOfResidence] = useState("");

  // The comparison table scrolls sideways on narrow screens; show a swipe hint until the visitor scrolls it.
  const whyTableScrollRef = useRef<HTMLDivElement>(null);
  const [whyTableScrollable, setWhyTableScrollable] = useState(false);
  const [whyTableScrolled, setWhyTableScrolled] = useState(false);

  useEffect(() => {
    const el = whyTableScrollRef.current;
    if (!el) return;
    const check = () => setWhyTableScrollable(el.scrollWidth - el.clientWidth > 8);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const heroAudienceTypeDropdownRef = useRef<HTMLDivElement>(null);
  const heroLeadTypeDropdownRef = useRef<HTMLDivElement>(null);
  const heroAgentTypeDropdownRef = useRef<HTMLDivElement>(null);
  const heroGoodAtDropdownRef = useRef<HTMLDivElement>(null);
  const heroExperienceDropdownRef = useRef<HTMLDivElement>(null);
  const heroAreaOfResidenceDropdownRef = useRef<HTMLDivElement>(null);

  const [openHeroDropdown, setOpenHeroDropdown] = useState<"audienceType" | "leadType" | "agentType" | "goodAt" | "experience" | "areaOfResidence" | null>(null);

  const handleHeroSearch = () => {
    setOpenHeroDropdown(null);

    const queryParams = new URLSearchParams();
    if (selectedRole === "agent") {
      if (heroAudienceType) queryParams.set("audienceType", heroAudienceType);
      if (heroLeadType) queryParams.set("leadType", heroLeadType);
      if (heroAgentType) queryParams.set("agentType", heroAgentType);
    } else {
      if (heroGoodAt) queryParams.set("goodAt", heroGoodAt);
      if (heroExperience) queryParams.set("experience", heroExperience);
      if (heroAreaOfResidence) queryParams.set("areaOfResidence", heroAreaOfResidence);
    }

    const destination = selectedRole === "business" ? "/employer" : "/";
    const query = queryParams.toString();
    router.push(query ? `${destination}?${query}` : destination);
  };

  useEffect(() => {
    if (!openHeroDropdown) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      const insideAudienceType = heroAudienceTypeDropdownRef.current?.contains(target);
      const insideLeadType = heroLeadTypeDropdownRef.current?.contains(target);
      const insideAgentType = heroAgentTypeDropdownRef.current?.contains(target);
      const insideGoodAt = heroGoodAtDropdownRef.current?.contains(target);
      const insideExperience = heroExperienceDropdownRef.current?.contains(target);
      const insideAreaOfResidence = heroAreaOfResidenceDropdownRef.current?.contains(target);

      if (!insideAudienceType && !insideLeadType && !insideAgentType && !insideGoodAt && !insideExperience && !insideAreaOfResidence) {
        setOpenHeroDropdown(null);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenHeroDropdown(null);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [openHeroDropdown]);

  useEffect(() => {
    const triggerAnimation = (element: HTMLElement) => {
      let animationType = element.dataset.animation || "fade-up";

      // TickSquare for custom opacity from data attribute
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
      const rect = el.getBoundingClientRect();
      const isInViewport = rect.top < window.innerHeight && rect.bottom > 0 && rect.width > 0 && rect.height > 0;

      if (isInViewport) {
        setTimeout(() => {
          triggerAnimation(el as HTMLElement);
        }, 50);
      } else {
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
        <div className="flex max-[580px]:gap-4 items-center justify-between px-4 sm:px-18 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onSignIn}
              className="rounded-lg border border-[#2146f5] bg-[#2146f5] px-8 py-2 text-sm font-medium text-white cursor-pointer transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-[#9CB0FF] hover:shadow-[0_0_0_1px_rgba(156,176,255,0.6),0_0_24px_rgba(76,112,245,0.38)] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/40"
            >
              התחברות
            </button>
            <button
              type="button"
              onClick={onSignUp}
              className="rounded-lg border border-[#2146f5] bg-white px-9 py-2 text-sm font-semibold text-[#2146f5] cursor-pointer transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-[#8EA6FF] hover:shadow-[0_0_0_1px_rgba(142,166,255,0.5),0_0_20px_rgba(33,70,245,0.22)] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2146f5]/35"
            >
              הרשמה
            </button>
          </div>
          <div className="flex items-center gap-10">
            <Link
              href="#contact"
              className="hidden min-[550px]:inline-flex relative text-lg text-[#323338] font-light transition-colors duration-300 hover:text-[#2146f5] after:absolute after:bottom-[-2px] after:right-0 after:h-[1.5px] after:w-0 after:bg-[#2146f5] after:transition-all after:duration-300 hover:after:w-full"
            >
              יצירת קשר
            </Link>
            <button
              type="button"
              onClick={() => {
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="cursor-pointer transition-opacity hover:opacity-80"
              aria-label="חזור למעלה"
            >
              <Image
                loading="eager"
                src="/images/logo-black.svg"
                alt="clever."
                width={120}
                height={40}
                className="h-6 w-auto"
              />
            </button>
          </div>
        </div>
      </header>

      {/* Hero section */}
      <section
        className="relative overflow-hidden bg-[linear-gradient(110deg,#0B103D_0%,#080D38_52%,#050B33_100%)] pt-28 pb-[212px] sm:pt-28 sm:pb-[264px] xl:pt-32 xl:pb-[340px]"
        dir="rtl"
      >
        <div
          className="pointer-events-none absolute left-0 inset-y-0 z-0 xl:hidden"
          style={{
            maskImage:
              "linear-gradient(to right, black 0%, black 70%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to right, black 0%, black 70%, transparent 100%)",
          }}
        >
          <Image
            src="/images/shine.svg"
            alt=""
            width={704}
            height={965}
            className="h-full w-[120%] max-w-none object-cover object-left-top opacity-35"
            aria-hidden="true"
          />
        </div>

        <div
          className="pointer-events-none absolute left-0 inset-y-0 z-0 hidden min-w-[530px] w-[52vw] max-w-[900px] overflow-hidden xl:block"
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
        {/* <div className="pointer-events-none absolute right-0 inset-y-0 z-0 hidden w-[38vw] min-w-[420px] max-w-[812px] opacity-85 xl:block">
          <Image
            src="/images/right-corner-ellipse.svg"
            alt="right-corner-ellipse"
            width={812}
            height={812}
            className="h-full w-full object-cover object-right-top"
          />
        </div> */}
        <div className="relative z-20 mx-auto grid w-full max-w-[1640px] grid-cols-1 gap-4 px-4 sm:px-6 lg:px-8 xl:grid-cols-[1.15fr_1fr] xl:px-10 xl:[direction:ltr] scroll-animate" data-animation="reveal-blur-up" style={{ animationDelay: "80ms" }}>
          <div className="order-1 flex flex-col xl:order-2 xl:[direction:rtl]">
            <div className="flex flex-row items-center justify-center gap-4 xl:justify-start" dir="rtl">
              <span className={`${selectedRole === "business" ? "text-white" : "text-[#828194]"} text-[18px] sm:text-[20px] lg:text-[24px]`}>בעל עסק</span>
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
                className="relative h-9 w-[84px] rounded-full border border-[#BAC0DD] bg-transparent transition-all cursor-pointer sm:h-10 sm:w-[94px]"
                aria-label="החלפת מצב"
              >
                <span
                  className={`absolute top-[5px] h-6 w-6 rounded-full bg-white shadow-sm transition-all sm:top-[6px] sm:h-7 sm:w-7 ${selectedRole === "agent" ? "left-[5px] sm:left-[6px]" : "left-[53px] sm:left-[56px]"
                    }`}
                />
              </button>
              <span className={`${selectedRole === "agent" ? "text-white" : "text-[#828194]"} text-[18px] sm:text-[20px] lg:text-[24px]`}>סוכן מכירות</span>
            </div>
            <p className="mt-6 text-center text-[36px] font-light leading-[44px] text-white sm:text-[44px] sm:leading-[52px] lg:text-[52px] lg:leading-[62px] xl:mt-8 xl:text-right xl:text-[58px] xl:leading-[66px]">
              {selectedRole === "business" ? "גם לחפש וגם לגייס" : "גם לחפש וגם לקבל פניות"}
            </p>
            <p className="text-center text-[36px] font-semibold leading-[44px] text-white sm:text-[44px] sm:leading-[52px] lg:text-[52px] lg:leading-[62px] xl:text-right xl:text-[58px] xl:leading-[66px]">
              {selectedRole === "business" ? "אנשי מכירות במקום אחד" : "משרות מכירה במקום אחד"}
            </p>
            <p className="mt-5 text-center text-[15px] font-medium leading-[24px] text-[#D9D9D9] sm:text-[17px] sm:leading-[26px] xl:mt-8 xl:max-w-[645px] xl:text-right xl:text-[18px] xl:leading-[28px]">
              {selectedRole === "business" ? (
                <>
                  הפלטפורמה היחידה בישראל שמחברת אותך ישר לאנשי המכירות<br />
                  שמתאימים לעסק שלך, עם אחוזי התאמה ברורים שחוסכים<br />
                  לך זמן וכסף על מועמדים לא רלוונטיים.
                </>
              ) : (
                <>
                  הפלטפורמה שמחברת אותך ישר למשרות מכירה<br />
                  שמתאימות לך עם אחוזי התאמה ברורים. פחות מודעות דרושים מעורפלות<br />
                  ופחות בזבוז זמן - יותר פניות רלוונטיות והחלטות מהירות ובטוחות.
                </>
              )}
            </p>
            <button
              type="button"
              onClick={onSignUp}
              className="footer-title-regular mx-auto mt-6 h-12 w-full max-w-[355px] rounded-2xl bg-[#1F4CEF] text-[18px] leading-[20px] text-white sm:text-[22px] sm:leading-[24px] xl:mx-0 xl:mt-8 xl:text-[26px] xl:leading-[26px] modern-cta cursor-pointer"
            >
              {selectedRole === "agent" ? "חפש משרה" : "פרסם מודעה"}
            </button>
            <p className="mt-8 text-center text-[15px] font-medium leading-[24px] text-white sm:text-[16px] sm:leading-[26px] xl:mt-10 xl:text-right">
              {selectedRole === "business"
                ? "הדרך למציאת סוכן המכירות הבא שלך מתחילה עכשיו"
                : "הדרך למשרה הבאה מתחילה עכשיו"}
            </p>
            <div className="mt-4 w-full max-w-[760px]" dir="ltr">
              <div className="grid grid-cols-1 gap-2 rounded-[24px] border border-[#4E557A] bg-[#1E1F34] p-2.5 sm:grid-cols-[auto_1fr_1fr_1fr] sm:items-center sm:gap-2 sm:rounded-full sm:p-3.5">
                <button
                  type="button"
                  onClick={onSignUp}
                  className="order-last inline-flex h-[46px] w-full items-center justify-center rounded-full border border-[#AEB4D6] bg-[#323760] text-white transition-colors hover:bg-[#3B4170] sm:order-first sm:h-[54px] sm:w-[54px] cursor-pointer"
                  aria-label="חיפוש"
                >
                  <SearchNormal className="h-5 w-5 sm:h-7 sm:w-7" />
                </button>

                {selectedRole === "business" ? (
                  <>
                    {/* Employer: Audience Type */}
                    <div ref={heroAudienceTypeDropdownRef} className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenHeroDropdown((prev) =>
                            prev === "audienceType" ? null : "audienceType",
                          )
                        }
                        className="inline-flex h-[44px] w-full min-w-0 items-center justify-between gap-3 rounded-full bg-[#4A4E73] px-4 text-[14px] leading-[20px] text-[#EEF1FF] transition-colors hover:bg-[#555B86] focus:outline-none focus:ring-2 focus:ring-[#8EA6FF]/45 sm:h-[46px] sm:px-5 sm:text-[16px] sm:leading-[22px]"
                      >
                        <ArrowDown2
                          className={`h-4 w-4 text-[#EEF1FF] transition-transform ${openHeroDropdown === "audienceType" ? "rotate-180" : ""
                            }`}
                        />
                        <span dir="rtl" className="truncate">
                          {heroAudienceType || "סוג קהל"}
                        </span>
                      </button>
                      {openHeroDropdown === "audienceType" && (
                        <div className="absolute inset-x-0 bottom-full z-50 mb-2 rounded-2xl border border-[#6772A8] bg-[#2B3158] p-1.5 shadow-[0_16px_34px_rgba(5,9,33,0.52)] backdrop-blur-xl sm:bottom-auto sm:top-full sm:mb-0 sm:mt-2">
                          <ul className="overflow-y-auto">
                            {heroAudienceTypeOptions.map((option) => (
                              <li key={option}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setHeroAudienceType(option);
                                    setOpenHeroDropdown(null);
                                  }}
                                  className={`w-full rounded-xl px-3 py-2 text-right text-[13px] transition-colors sm:text-[15px] ${heroAudienceType === option
                                    ? "bg-[#4252AA] text-white"
                                    : "text-[#E8EDFF] hover:bg-[#3A4272]"
                                    }`}
                                >
                                  {option}
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {/* Employer: Lead Type */}
                    <div ref={heroLeadTypeDropdownRef} className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenHeroDropdown((prev) =>
                            prev === "leadType" ? null : "leadType",
                          )
                        }
                        className="inline-flex h-[44px] w-full min-w-0 items-center justify-between gap-3 rounded-full bg-[#4A4E73] px-4 text-[14px] leading-[20px] text-[#EEF1FF] transition-colors hover:bg-[#555B86] focus:outline-none focus:ring-2 focus:ring-[#8EA6FF]/45 sm:h-[46px] sm:px-5 sm:text-[16px] sm:leading-[22px]"
                      >
                        <ArrowDown2
                          className={`h-4 w-4 text-[#EEF1FF] transition-transform ${openHeroDropdown === "leadType" ? "rotate-180" : ""
                            }`}
                        />
                        <span dir="rtl" className="truncate">
                          {heroLeadType || "סוג לידים"}
                        </span>
                      </button>
                      {openHeroDropdown === "leadType" && (
                        <div className="absolute inset-x-0 bottom-full z-50 mb-2 rounded-2xl border border-[#6772A8] bg-[#2B3158] p-1.5 shadow-[0_16px_34px_rgba(5,9,33,0.52)] backdrop-blur-xl sm:bottom-auto sm:top-full sm:mb-0 sm:mt-2">
                          <ul className="max-h-56 overflow-y-auto">
                            {heroLeadTypeOptions.map((option) => (
                              <li key={option}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setHeroLeadType(option);
                                    setOpenHeroDropdown(null);
                                  }}
                                  className={`w-full rounded-xl px-3 py-2 text-right text-[13px] transition-colors sm:text-[15px] ${heroLeadType === option
                                    ? "bg-[#4252AA] text-white"
                                    : "text-[#E8EDFF] hover:bg-[#3A4272]"
                                    }`}
                                >
                                  {option}
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {/* Employer: Agent Type */}
                    <div ref={heroAgentTypeDropdownRef} className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenHeroDropdown((prev) =>
                            prev === "agentType" ? null : "agentType",
                          )
                        }
                        className="inline-flex h-[44px] w-full min-w-0 items-center justify-between gap-3 rounded-full bg-[#4A4E73] px-4 text-[14px] leading-[20px] text-[#EEF1FF] transition-colors hover:bg-[#555B86] focus:outline-none focus:ring-2 focus:ring-[#8EA6FF]/45 sm:h-[46px] sm:px-5 sm:text-[16px] sm:leading-[22px]"
                      >
                        <ArrowDown2
                          className={`h-4 w-4 text-[#EEF1FF] transition-transform ${openHeroDropdown === "agentType" ? "rotate-180" : ""
                            }`}
                        />
                        <span dir="rtl" className="truncate">
                          {heroAgentType || "סוג סוכן המכירות"}
                        </span>
                      </button>
                      {openHeroDropdown === "agentType" && (
                        <div className="absolute inset-x-0 bottom-full z-50 mb-2 rounded-2xl border border-[#6772A8] bg-[#2B3158] p-1.5 shadow-[0_16px_34px_rgba(5,9,33,0.52)] backdrop-blur-xl sm:bottom-auto sm:top-full sm:mb-0 sm:mt-2">
                          <ul className="overflow-y-auto">
                            {heroAgentTypeOptions.map((option) => (
                              <li key={option}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setHeroAgentType(option);
                                    setOpenHeroDropdown(null);
                                  }}
                                  className={`w-full rounded-xl px-3 py-2 text-right text-[13px] transition-colors sm:text-[15px] ${heroAgentType === option
                                    ? "bg-[#4252AA] text-white"
                                    : "text-[#E8EDFF] hover:bg-[#3A4272]"
                                    }`}
                                >
                                  {option}
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    {/* Candidate: What are you good at? */}
                    <div ref={heroGoodAtDropdownRef} className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenHeroDropdown((prev) =>
                            prev === "goodAt" ? null : "goodAt",
                          )
                        }
                        className="inline-flex h-[44px] w-full min-w-0 items-center justify-between gap-3 rounded-full bg-[#4A4E73] px-4 text-[14px] leading-[20px] text-[#EEF1FF] transition-colors hover:bg-[#555B86] focus:outline-none focus:ring-2 focus:ring-[#8EA6FF]/45 sm:h-[46px] sm:px-5 sm:text-[16px] sm:leading-[22px]"
                      >
                        <ArrowDown2
                          className={`h-4 w-4 text-[#EEF1FF] transition-transform ${openHeroDropdown === "goodAt" ? "rotate-180" : ""
                            }`}
                        />
                        <span dir="rtl" className="truncate">
                          {heroGoodAt || "מה אתה טוב בו?"}
                        </span>
                      </button>
                      {openHeroDropdown === "goodAt" && (
                        <div className="absolute inset-x-0 bottom-full z-50 mb-2 rounded-2xl border border-[#6772A8] bg-[#2B3158] p-1.5 shadow-[0_16px_34px_rgba(5,9,33,0.52)] backdrop-blur-xl sm:bottom-auto sm:top-full sm:mb-0 sm:mt-2">
                          <ul className="overflow-y-auto">
                            {heroGoodAtOptions.map((option) => (
                              <li key={option}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setHeroGoodAt(option);
                                    setOpenHeroDropdown(null);
                                  }}
                                  className={`w-full rounded-xl px-3 py-2 text-right text-[13px] transition-colors sm:text-[15px] ${heroGoodAt === option
                                    ? "bg-[#4252AA] text-white"
                                    : "text-[#E8EDFF] hover:bg-[#3A4272]"
                                    }`}
                                >
                                  {option}
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {/* Candidate: How much experience do you have? */}
                    <div ref={heroExperienceDropdownRef} className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenHeroDropdown((prev) =>
                            prev === "experience" ? null : "experience",
                          )
                        }
                        className="inline-flex h-[44px] w-full min-w-0 items-center justify-between gap-3 rounded-full bg-[#4A4E73] px-4 text-[14px] leading-[20px] text-[#EEF1FF] transition-colors hover:bg-[#555B86] focus:outline-none focus:ring-2 focus:ring-[#8EA6FF]/45 sm:h-[46px] sm:px-5 sm:text-[16px] sm:leading-[22px]"
                      >
                        <ArrowDown2
                          className={`h-4 w-4 text-[#EEF1FF] transition-transform ${openHeroDropdown === "experience" ? "rotate-180" : ""
                            }`}
                        />
                        <span dir="rtl" className="truncate">
                          {heroExperience || "כמה ניסיון יש לך?"}
                        </span>
                      </button>
                      {openHeroDropdown === "experience" && (
                        <div className="absolute inset-x-0 bottom-full z-50 mb-2 rounded-2xl border border-[#6772A8] bg-[#2B3158] p-1.5 shadow-[0_16px_34px_rgba(5,9,33,0.52)] backdrop-blur-xl sm:bottom-auto sm:top-full sm:mb-0 sm:mt-2">
                          <ul className="max-h-56 overflow-y-auto">
                            {heroExperienceOptions.map((option) => (
                              <li key={option}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setHeroExperience(option);
                                    setOpenHeroDropdown(null);
                                  }}
                                  className={`w-full rounded-xl px-3 py-2 text-right text-[13px] transition-colors sm:text-[15px] ${heroExperience === option
                                    ? "bg-[#4252AA] text-white"
                                    : "text-[#E8EDFF] hover:bg-[#3A4272]"
                                    }`}
                                >
                                  {option}
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {/* Candidate: Area of residence */}
                    <div ref={heroAreaOfResidenceDropdownRef} className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenHeroDropdown((prev) =>
                            prev === "areaOfResidence" ? null : "areaOfResidence",
                          )
                        }
                        className="inline-flex h-[44px] w-full min-w-0 items-center justify-between gap-3 rounded-full bg-[#4A4E73] px-4 text-[14px] leading-[20px] text-[#EEF1FF] transition-colors hover:bg-[#555B86] focus:outline-none focus:ring-2 focus:ring-[#8EA6FF]/45 sm:h-[46px] sm:px-5 sm:text-[16px] sm:leading-[22px]"
                      >
                        <ArrowDown2
                          className={`h-4 w-4 text-[#EEF1FF] transition-transform ${openHeroDropdown === "areaOfResidence" ? "rotate-180" : ""
                            }`}
                        />
                        <span dir="rtl" className="truncate">
                          {heroAreaOfResidence || "אזור מגורים"}
                        </span>
                      </button>
                      {openHeroDropdown === "areaOfResidence" && (
                        <div className="absolute inset-x-0 bottom-full z-50 mb-2 rounded-2xl border border-[#6772A8] bg-[#2B3158] p-1.5 shadow-[0_16px_34px_rgba(5,9,33,0.52)] backdrop-blur-xl sm:bottom-auto sm:top-full sm:mb-0 sm:mt-2">
                          <ul className="max-h-56 overflow-y-auto">
                            {heroAreaOfResidenceOptions.map((option) => (
                              <li key={option}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setHeroAreaOfResidence(option);
                                    setOpenHeroDropdown(null);
                                  }}
                                  className={`w-full rounded-xl px-3 py-2 text-right text-[13px] transition-colors sm:text-[15px] ${heroAreaOfResidence === option
                                    ? "bg-[#4252AA] text-white"
                                    : "text-[#E8EDFF] hover:bg-[#3A4272]"
                                    }`}
                                >
                                  {option}
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="order-2 hidden sm:flex justify-center xl:order-1 xl:justify-start scroll-animate" data-animation="reveal-pop" style={{ animationDelay: "180ms" }}>
            <div className="w-full max-w-[530px] sm:max-w-[710px] lg:max-w-[840px] xl:max-w-[1030px] 2xl:max-w-[1120px]">
              {selectedRole === "agent" ? (
                <Image
                  src="/images/candidate-hero.svg"
                  alt="candidate-hero"
                  width={779}
                  height={779}
                  className="h-auto w-full"
                />
              ) : (
                <Image
                  src="/images/employer-hero.svg"
                  alt="employer-hero"
                  width={779}
                  height={779}
                  className="h-auto w-full"
                />
              )}
            </div>
          </div>
        </div>
        <div className="pointer-events-none absolute -bottom-[150px] left-1/2 z-20 h-[280px] w-[240%] min-w-[960px] -translate-x-1/2 rounded-t-[100%] bg-[#ECEEF3] sm:-bottom-[180px] sm:h-[340px] sm:w-[210%] sm:min-w-[1200px] xl:-bottom-[200px] xl:h-[400px] xl:w-[180%] xl:min-w-[1500px]" />
        <div className="pointer-events-none absolute left-1/2 z-30 -translate-x-1/2 bottom-[92px] sm:bottom-[112px] xl:bottom-[132px]">
          <Image
            src="/images/arrow-down.svg"
            alt=""
            width={96}
            height={96}
            className="h-[96px] w-[96px] sm:h-[120px] sm:w-[120px] xl:h-[160px] xl:w-[160px]"
          />
        </div>
      </section>

      {/* Features Section */}
      <section className="relative bg-[#ECEEF3] pb-12 sm:pb-16" dir="rtl">
        <div className="relative mx-auto mb-10 w-full max-w-[1440px] overflow-hidden px-4 sm:mb-12 sm:px-6 lg:px-8 xl:mb-16 xl:px-10 scroll-animate" data-animation="reveal-blur-up" style={{ animationDelay: "260ms" }}>
          <div className="bg-[#0A0C23] border border-[#5D668A] rounded-2xl p-6 sm:p-8 overflow-hidden" dir="ltr">
            <div className="relative overflow-hidden w-full">
              <div className="flex animate-ticker whitespace-nowrap will-change-transform" style={{ width: '200%' }}>
                {[...Array(6)].map((_, i) => (
                  <div key={`logo-1-${i}`} className="inline-flex items-center justify-center px-6 sm:px-10 lg:px-12 flex-shrink-0">
                    <Image
                      loading="eager"
                      src="/images/logo-white.svg"
                      alt="clever."
                      width={120}
                      height={40}
                      className="h-auto w-[100px] sm:w-[120px]"
                    />
                  </div>
                ))}
                {[...Array(6)].map((_, i) => (
                  <div key={`logo-2-${i}`} className="inline-flex items-center justify-center px-6 sm:px-10 lg:px-12 flex-shrink-0">
                    <Image
                      loading="eager"
                      src="/images/logo-white.svg"
                      alt="clever."
                      width={120}
                      height={40}
                      className="h-auto w-[100px] sm:w-[120px]"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="relative mx-auto w-full max-w-[1440px] px-4 sm:px-6">
          <div className="text-center">
            <p className="text-[34px] min-[510px]:text-[48px] min-[670px]:text-[52px] lg:text-[60px] leading-[1.2] font-bold text-[#272B44] scroll-animate" data-animation="fade-up" style={{ animationDelay: "100ms" }}>
              הכירו את Clever!
            </p>
            <h2 className="mt-1 text-[30px] min-[510px]:text-[40px] min-[670px]:text-[52px] lg:text-[62px] leading-[1.2] text-[#12162F] font-semibold scroll-animate" data-animation="fade-up" style={{ animationDelay: "200ms" }}>
              {selectedRole === "business"
                ? "פתרונות גיוס חכמים ומדויקים"
                : "הדרך החכמה למצוא עבודה במכירות"}
            </h2>
          </div>

          <div className="mt-10 grid gap-4 min-[550px]:grid-cols-2 min-[800px]:grid-cols-3 lg:mt-12 lg:grid-cols-4 xl:grid-cols-5" dir="ltr">
            {featureCards.map((card, index) => (
              <div
                key={index}
                className="mx-auto flex h-full w-full max-w-[250px] flex-col items-center rounded-2xl bg-white p-6 shadow-sm scroll-animate modern-surface-card"
                data-animation="reveal-pop"
                style={{ animationDelay: `${index * 120}ms` }}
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

                <h3 className="mb-4 scroll-animate text-center text-lg font-semibold leading-[22px] text-[#12162F]" data-animation="fade-up" style={{ animationDelay: `${index * 150 + 200}ms` }}>
                  {card.title}
                </h3>

                <p className="w-full flex-1 scroll-animate text-center text-base leading-[22px] text-[#535768]" dir="rtl" data-animation="fade-up" style={{ animationDelay: `${index * 150 + 400}ms` }}>
                  {card.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Find Section */}
      <section
        className="relative overflow-hidden text-white py-4 sm:py-6 lg:py-8"
        dir="rtl"
      >
        <div className="pointer-events-none absolute inset-0 z-0">
          <Image
            src="/images/star.svg"
            alt="star"
            width={1920}
            height={1080}
            className="h-full w-full object-cover object-left-top opacity-90"
          />
        </div>
        <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-8 xl:grid-cols-[1.15fr_1fr] xl:[direction:ltr]">
            <div className="order-1 w-full flex flex-col items-center xl:order-2 xl:items-start xl:[direction:rtl]">
              <h1 className="faq-title-semibold w-full max-w-[776px] text-center text-[34px] leading-[42px] sm:text-[44px] sm:leading-[52px] lg:text-[52px] lg:leading-[60px] xl:text-right xl:text-[60px] xl:leading-[70px] scroll-animate" data-animation="fade-up" style={{ animationDelay: "100ms" }}>
                {selectedRole === "business" ? (
                  <>
                    מצא את המועמדים
                    <br />
                    שלך בקלות לפי אחוזי
                    <br />
                    התאמה למשרה
                  </>
                ) : (
                  <>
                    מצא את המשרות
                    <br />
                    הכי מתאימות לך בקלות
                    <br />
                    לפי אחוזי התאמה
                  </>
                )}
              </h1>
              <p className="footer-link-light mt-4 w-full max-w-[685px] text-center text-[14px] leading-[22px] sm:mt-5 sm:text-[16px] sm:leading-[24px] xl:text-right xl:text-[18px] xl:leading-[26px] scroll-animate" data-animation="fade-up" style={{ animationDelay: "200ms" }}>
                {selectedRole === "business" ? (
                  <>
                    גלו מועמדים שמתאימים בדיוק למשרה שלכם, עם אחוזי
                    <br />
                    התאמה שמאפשרים סינון מהיר ובחירה חכמה של הסוכן מכירות הנכון
                    <br />
                    – הכל במקום אחד, ברור וממוקד.
                  </>
                ) : (
                  <>
                    גלה את המשרות שהכי מתאימות לך, עם אחוזי
                    <br />
                    התאמה ברורים שמאפשרים לך לבחור בחוכמה -
                    <br />
                    הכל במקום אחד, ברור וממוקד.
                  </>
                )}
              </p>
              <button
                type="button"
                onClick={onSignUp}
                className="footer-title-regular mt-6 h-12 w-full max-w-[355px] rounded-2xl bg-[#1F4CEF] text-[18px] leading-[20px] text-white sm:text-[22px] sm:leading-[24px] xl:mt-7 xl:text-[26px] xl:leading-[26px] scroll-animate modern-cta cursor-pointer"
                data-animation="fade-up"
                style={{ animationDelay: "300ms" }}
              >
                הצטרפו עכשיו
              </button>
            </div>
            <div className="order-2 flex justify-center xl:order-1 xl:justify-start scroll-animate" data-animation="reveal-pop" style={{ animationDelay: "360ms" }}>
              <div className="w-full max-w-[530px] sm:max-w-[720px] lg:max-w-[860px] xl:max-w-[1030px] 2xl:max-w-[1100px]">
                {selectedRole === 'agent' ? <Image src="/images/third-left-candidate.png"
                  alt="third-left-card"
                  width={1139}
                  height={1157}
                  className="h-auto w-full"
                /> : <Image src="/images/third-left-employer.png"
                  alt="third-left-card"
                  width={1139}
                  height={1157}
                  className="h-auto w-full"
                />}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Assessment Flow Section */}
      <section className="relative overflow-hidden bg-[#F2F4F8] py-12 sm:py-16" dir="rtl">
        <div className="relative z-10 mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <div className="mx-auto max-w-[980px] text-center">
            <p className="text-[22px] min-[580px]:text-[32px] min-[700px]:text-[42px] lg:text-[56px] font-light leading-[52px] text-[#20253B] scroll-animate" data-animation="fade-up" style={{ animationDelay: "100ms" }}>
              {selectedRole === "business" ? "אבחון מועמדים" : "אבחון מכירות מקצועי"}
            </p>
            <p className="min-[700px]:mt-2 lg:mt-5 text-[25px] min-[450px]:text-[32px] min-[580px]:text-[42px] min-[700px]:text-[52px] lg:text-[68px] font-semibold leading-[60px] text-[#0A0C23] scroll-animate" data-animation="fade-up" style={{ animationDelay: "200ms" }}>
              {selectedRole === "business" ? "שחוסך לך זמן, כסף ומאמץ." : "הדרך שלך לבלוט מול המעסיקים"}
            </p>
          </div>
        </div>
        <div className="mt-8 sm:mt-10 px-10 flex flex-col">
          <div className="grid min-[1100px]:grid-cols-2 gap-10 bg-white border border-[#F2F2F2] shadow-[0px_4px_4px_rgba(0,0,0,0.25)] rounded-2xl px-10 min-[690px]:px-20 min-[780px]:px-30 min-[1100px]:px-10 min-[1330px]:px-40 py-6 min-[780px]:py-8 min-[1040px]:py-10 scroll-animate modern-surface-card" data-animation="reveal-blur-up" style={{ animationDelay: "280ms" }}>
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="flex flex-none justify-center items-center bg-[#1F4CEF] border-4 border-[#BDCBFF] rounded-full w-[54px] h-[54px]">
                  <span className="text-white font-semibold text-[24px]">1</span>
                </div>
                <p className="text-black text-2xl min-[500px]:text-3xl min-[610px]:text-4xl font-medium">
                  {selectedRole === "business"
                    ? "סינון חכם ומהיר יותר"
                    : "סגנון המכירה האישי שלך, בולט"}
                </p>
              </div>
              <div>
                <p className="text-[24px] min-[610px]:text-[30px] leading-[1.6] text-[#535768]">
                  {selectedRole === "business"
                    ? "אבחון המכירות המקצועי שלנו ב-Clever מוסיף לך שכבת מידע מעבר לקו״ח - איך הסוכן מכירות חושב ומגיב בסיטואציות מכירה. כך תוכל לזהות התאמה לתפקיד מהר יותר ותקצר את זמן הסינון והראיונות."
                    : "אבחון המכירות של Clever מציג איך אתם חושבים ופועלים במכירה, ועוזר לבלוט ולמשוך פניות מתאימות יותר."}
                </p>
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
          <div className="grid min-[1100px]:grid-cols-2 gap-10 bg-white border border-[#F2F2F2] shadow-[0px_4px_4px_rgba(0,0,0,0.25)] rounded-2xl px-10 min-[690px]:px-20 min-[780px]:px-30 min-[1100px]:px-10 min-[1330px]:px-40 py-6 min-[780px]:py-8 min-[1040px]:py-10 scroll-animate modern-surface-card" data-animation="reveal-blur-up" style={{ animationDelay: "420ms" }}>
            <div>
              <Image src="/images/assessment2.svg" alt="assessment-flow-1" width={436} height={279} />
            </div>
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="flex flex-none justify-center items-center bg-[#1F4CEF] border-4 border-[#BDCBFF] rounded-full w-[54px] h-[54px]">
                  <span className="text-white font-semibold text-[24px]">2</span>
                </div>
                <p className="text-black text-2xl min-[500px]:text-3xl min-[610px]:text-4xl font-medium">
                  {selectedRole === "business" ? (
                    <>
                      התאמה מדויקת לתפקיד
                      <br />
                      ולסגנון מכירה
                    </>
                  ) : (
                    <>
                      התאמה מדויקת לסוג התפקיד
                      <br />
                      הנכון בשבילך
                    </>
                  )}
                </p>
              </div>
              <div>
                <p className="text-[24px] min-[610px]:text-[30px] leading-[1.6] text-[#535768]">
                  {selectedRole === "business"
                    ? "במקום \"נראה בראיון\", אתה מקבל אינדיקציה ברורה לכישורי מכירה מרכזיים ולסגנון עבודה של סוכן המכירות. זה עוזר לבחור מועמדים שמתאימים ספציפית לסוג סוכן המכירות שאתה מחפש ולתהליך המכירה אצלך."
                    : "במקום ניסיון כללי, האבחון מחדד את הכישורים והחוזקות שלך ועוזר לזהות תפקידי מכירות שמתאימים באמת."}
                </p>
              </div>
            </div>
          </div>
          <div className="flex justify-center">
            <svg width="6" height="63" viewBox="0 0 6 63" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M2.02656e-05 2.66662C2.033e-05 4.13938 1.19393 5.33329 2.66669 5.33329C4.13945 5.33329 5.33335 4.13938 5.33335 2.66662C5.33335 1.19386 4.13945 -4.44102e-05 2.66669 -4.43459e-05C1.19393 -4.42815e-05 2.02012e-05 1.19386 2.02656e-05 2.66662ZM2.27454e-05 59.3988C2.28098e-05 60.8715 1.19393 62.0654 2.66669 62.0654C4.13945 62.0654 5.33336 60.8715 5.33336 59.3988C5.33336 57.926 4.13945 56.7321 2.66669 56.7321C1.19393 56.7321 2.2681e-05 57.926 2.27454e-05 59.3988ZM2.66669 2.66662L2.16669 2.66662L2.16669 3.6797L2.66669 3.6797L3.16669 3.6797L3.16669 2.66662L2.66669 2.66662ZM2.66669 5.70584L2.16669 5.70584L2.16669 7.73199L2.66669 7.73199L3.16669 7.73199L3.16669 5.70584L2.66669 5.70584ZM2.66669 9.75814L2.16669 9.75814L2.16669 11.7843L2.66669 11.7843L3.16669 11.7843L3.16669 9.75814L2.66669 9.75814ZM2.66669 13.8104L2.16669 13.8104L2.16669 15.8366L2.66669 15.8366L3.16669 15.8366L3.16669 13.8104L2.66669 13.8104ZM2.66669 17.8627L2.16669 17.8627L2.16669 19.8889L2.66669 19.8889L3.16669 19.8889L3.16669 17.8627L2.66669 17.8627ZM2.66669 21.915L2.16669 21.915L2.16669 23.9412L2.66669 23.9412L3.16669 23.9412L3.16669 21.915L2.66669 21.915ZM2.66669 25.9673L2.16669 25.9673L2.16669 27.9935L2.66669 27.9935L3.16669 27.9935L3.16669 25.9673L2.66669 25.9673ZM2.66669 30.0196L2.16669 30.0196L2.16669 32.0458L2.66669 32.0458L3.16669 32.0458L3.16669 30.0196L2.66669 30.0196ZM2.66669 34.0719L2.16669 34.0719L2.16669 36.0981L2.66669 36.0981L3.16669 36.0981L3.16669 34.0719L2.66669 34.0719ZM2.66669 38.1242L2.16669 38.1242L2.16669 40.1504L2.66669 40.1504L3.16669 40.1504L3.16669 38.1242L2.66669 38.1242ZM2.66669 42.1765L2.16669 42.1765L2.16669 44.2027L2.66669 44.2027L3.16669 44.2027L3.16669 42.1765L2.66669 42.1765ZM2.66669 46.2288L2.16669 46.2288L2.16669 48.255L2.66669 48.255L3.16669 48.255L3.16669 46.2288L2.66669 46.2288ZM2.66669 50.2811L2.16669 50.2811L2.16669 52.3073L2.66669 52.3073L3.16669 52.3073L3.16669 50.2811L2.66669 50.2811ZM2.66669 54.3334L2.16669 54.3334L2.16669 56.3596L2.66669 56.3596L3.16669 56.3596L3.16669 54.3334L2.66669 54.3334ZM2.66669 58.3857L2.16669 58.3857L2.16669 59.3988L2.66669 59.3988L3.16669 59.3988L3.16669 58.3857L2.66669 58.3857Z" fill="#02A391" />
            </svg>
          </div>
          <div className="grid min-[1100px]:grid-cols-2 gap-10 bg-white border border-[#F2F2F2] shadow-[0px_4px_4px_rgba(0,0,0,0.25)] rounded-2xl px-10 min-[690px]:px-20 min-[780px]:px-30 min-[1100px]:px-10 min-[1330px]:px-40 py-6 min-[780px]:py-8 min-[1040px]:py-10 scroll-animate modern-surface-card" data-animation="reveal-blur-up" style={{ animationDelay: "560ms" }}>
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="flex flex-none justify-center items-center bg-[#1F4CEF] border-4 border-[#BDCBFF] rounded-full w-[54px] h-[54px]">
                  <span className="text-white font-semibold text-[24px]">3</span>
                </div>
                <p className="text-black text-2xl min-[500px]:text-3xl min-[610px]:text-4xl font-medium">
                  {selectedRole === "business" ? (
                    <>
                      יותר ביטחון בהחלטה -
                      <br />
                      פחות טעויות בגיוס
                    </>
                  ) : (
                    <>
                      יותר ביטחון בבחירה -
                      <br />
                      פחות החלטות שגויות
                    </>
                  )}
                </p>
              </div>
              <div>
                <p className="text-[24px] min-[610px]:text-[30px] leading-[1.6] text-[#535768]">
                  {selectedRole === "business" ? (
                    <>
                      כשיש לך תוצאות אבחון לצד פרופיל מועמד - ההחלטה לא נשענת על תחושת בטן.
                      <br />
                      אתה מגייס עם יותר ודאות, מפחית מיסמאצ׳ים יקרים,
                      <br />
                      ומעלה את איכות הגיוס לאורך זמן.
                    </>
                  ) : (
                    <>תוצאות האבחון והפרופיל המלא עוזרות לבחור משרות מדויקות יותר, לצמצם טעויות ולהגדיל סיכוי להגיע לראיון.</>
                  )}
                </p>
              </div>
            </div>
            <div>
              <Image src="/images/assessment3.svg" alt="assessment-flow-3" width={436} height={279} />
            </div>
          </div>
        </div>
      </section>

      {/* Why Section */}
      <section className="bg-[#040a35] pb-16 pt-12 text-white sm:pb-20 sm:pt-14" dir="rtl">
        <div className="mx-auto w-full max-w-[1320px] px-4 sm:px-6">
          <div className="ml-auto max-w-[560px] text-right">
            <h2 className="faq-title-semibold text-[25px] min-[450px]:text-[32px] min-[580px]:text-[42px] min-[700px]:text-[52px] lg:text-[68px] text-white scroll-animate" data-animation="fade-up" style={{ animationDelay: "100ms" }}>
              למה דווקא אצלנו?
            </h2>
            <p className="mt-4 text-[20px] min-[450px]:text-[24px] min-[670px]:text-[32px] lg:text-[38px] leading-[1.4] font-light text-[#D3D7EF] scroll-animate" data-animation="fade-up" style={{ animationDelay: "200ms" }}>
              {selectedRole === "agent" ? (
                <>פלטפורמה שבנויה בשביל אנשי מכירות - לא בשביל כולם.</>
              ) : (
                <>
                  כל הכלים שצריך כדי לגייס את איש המכירות הנכון עבורכם במקום אחד - בלי לבזבז זמן על מי שלא מתאים.
                </>
              )}
            </p>
          </div>

          <div className="relative mt-10 scroll-animate" data-animation="reveal-blur-up" style={{ animationDelay: "300ms" }}>
            <div
              className={`flex w-fit items-center gap-2 rounded-full border border-[#8EA6FF]/40 bg-[#1F4CEF]/25 px-4 py-2 text-[16px] font-medium text-white transition-opacity duration-300 ${whyTableScrollable && !whyTableScrolled ? "opacity-100" : "pointer-events-none opacity-0"}`}
              aria-hidden={!whyTableScrollable || whyTableScrolled}
            >
              <span>החליקו שמאלה להשוואה המלאה</span>
              <svg className="h-5 w-5 animate-nudge-left" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M19 12H5M11 6l-6 6 6 6" />
              </svg>
            </div>
            <div
              ref={whyTableScrollRef}
              onScroll={(e) => {
                if (Math.abs(e.currentTarget.scrollLeft) > 24) setWhyTableScrolled(true);
              }}
              className="why-table-scroll overflow-x-auto overflow-y-hidden pb-2 pt-20"
              dir="rtl"
            >
              {/* On mobile the label column + highlight card shrink to fit the viewport, since the table opens scrolled to its right edge. */}
              <div className="relative min-w-[980px] pb-[148px] lg:pb-[140px] [--label-w:80px] [--card-w:min(340px,calc(100vw_-_2rem_-_80px))] sm:[--label-w:110px] sm:[--card-w:340px]" dir="ltr">
                <div className="grid h-[60px] sm:h-[68px] lg:h-[78px] grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_calc(var(--card-w)_-_20px)_var(--label-w)] items-center gap-x-4 pb-5">
                  {compareHeaders.map((header) => (
                    <p key={header} className="faq-title-semibold text-center text-[18px] leading-[40px] text-white sm:text-[20px] sm:leading-[48px] lg:text-[22px] lg:leading-[58px]">
                      {header}
                    </p>
                  ))}
                  <div />
                  <p className="faq-title-semibold text-right text-[20px] leading-[40px] text-white sm:text-[22px] sm:leading-[48px] lg:leading-[58px]" aria-hidden="true">
                    &nbsp;
                  </p>
                </div>

                <div>
                  {compareRows.map((row, rowIndex) => (
                    <div
                      key={`compare-row-${rowIndex}`}
                      className="grid h-[108px] sm:h-[92px] grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_calc(var(--card-w)_-_20px)_var(--label-w)] items-center gap-x-4 border-t border-white/40"
                    >
                      {row.cells.map((cell, cellIndex) => (
                        <p
                          key={`compare-cell-${rowIndex}-${cellIndex}`}
                          className="footer-title-regular whitespace-normal font-light text-center text-[18px] leading-[24px] text-[#E4E7F7] sm:text-[20px]"
                        >
                          {cell}
                        </p>
                      ))}
                      <div />
                      <p className="faq-title-semibold whitespace-nowrap text-right text-[20px] leading-[40px] text-white sm:text-[22px] sm:leading-[48px] lg:leading-[58px]">
                        {row.label}
                      </p>
                    </div>
                  ))}
                </div>

                <div
                  className="absolute top-[-64px] right-[var(--label-w)] z-20 flex h-[684px] w-[var(--card-w)] flex-col rounded-[20px] border border-white/10 px-5 py-8 shadow-[0_25px_80px_rgba(2,6,40,0.6)] modern-surface-glass sm:h-[620px] sm:p-8 lg:top-[-52px]"
                  style={{
                    background:
                      "radial-gradient(145% 22% at 50% 20%, rgba(112,124,184,0.22) 0%, rgba(112,124,184,0) 72%), radial-gradient(145% 22% at 50% 36%, rgba(112,124,184,0.18) 0%, rgba(112,124,184,0) 72%), radial-gradient(145% 22% at 50% 52%, rgba(112,124,184,0.18) 0%, rgba(112,124,184,0) 72%), radial-gradient(145% 22% at 50% 68%, rgba(112,124,184,0.16) 0%, rgba(112,124,184,0) 72%), radial-gradient(145% 22% at 50% 84%, rgba(112,124,184,0.15) 0%, rgba(112,124,184,0) 72%), linear-gradient(125deg, #30385E 0%, #262C4C 55%, #1D2342 100%)",
                  }}
                >
                  <Image src="/images/logo-white.svg" alt="logo-white" width={127} height={30} className="mr-0 mt-6 h-10 w-auto" />
                  {/* Top margin keeps the rows aligned with the table rows: header height minus (card offset + padding + logo). */}
                  <div className="mt-[28px] sm:mt-[36px] lg:mt-[34px]">
                    {compareRows.map((row, idx) => (
                      <div key={`highlight-row-${idx}`} className="flex h-[108px] items-center justify-between gap-3 sm:h-[92px]">
                        <span dir="rtl" className="footer-title-regular flex-1 whitespace-normal text-right text-[19px] leading-[23px] text-white sm:text-[21px] sm:leading-[26px]">
                          {row.clever}
                        </span>
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-[#75DBE1] bg-[#10A397] text-white">
                          <TickSquare className="h-5 w-5" strokeWidth={3} />
                        </span>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={onSignUp}
                    className="mt-auto min-h-[52px] w-full rounded-2xl bg-[#1F4CEF] px-6 py-2.5 footer-title-regular text-[18px] leading-[22px] text-white sm:min-h-[54px] sm:px-7 sm:py-2.5 sm:text-[18px] sm:leading-[22px] lg:min-h-[58px] lg:px-8 lg:py-3 lg:text-[22px] lg:leading-[24px] modern-cta cursor-pointer"
                  >
                    הצטרפו אלינו עכשיו
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-10 block rounded-2xl border border-white/20 bg-white/5 p-5 lg:hidden scroll-animate" data-animation="fade-up" style={{ animationDelay: "300ms" }}>
            <p className="faq-title-semibold text-center text-2xl text-white">השוואה מהירה</p>
            <div className="mt-5 space-y-4">
              {mobileCompareRows.map((row, idx) => (
                <div key={`mobile-row-${idx}`} className="rounded-xl border border-white/15 bg-white/5 p-4 scroll-animate" data-animation="fade-up" style={{ animationDelay: `${400 + idx * 100}ms` }}>
                  <p className="faq-title-semibold text-right text-lg text-[#E8EBFA]">{row.label}</p>
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <p className="footer-title-regular text-right text-base text-[#D8DCF2]">{row.value}</p>
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#10A397] text-white">
                      <TickSquare className="h-4 w-4" strokeWidth={3} />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Chart Section */}
      <section className="relative overflow-hidden bg-[#F2F4F8] py-12 sm:py-16" dir="rtl">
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
            <p className="footer-title-regular text-[32px] min-[600px]:text-[40px] min-[700px]:text-[48px] lg:text-[56px] font-light text-[#20253B] scroll-animate" data-animation="fade-up" style={{ animationDelay: "100ms" }}>
              התאמה באחוזים
            </p>
            <h1 className="text-[32px] min-[450px]:text-[36px] min-[600px]:text-[44px] min-[700px]:text-[50px] lg:text-[58px] font-semibold text-[#0A0C23] scroll-animate" data-animation="fade-up" style={{ animationDelay: "200ms" }}>
              {selectedRole === "business"
                ? "תראו מיד מי באמת מתאים למשרה שלכם - בלי לנחש ובלי לבזבז זמן"
                : "תראו מיד אילו משרות באמת מתאימות לכם - בלי לנחש ובלי לבזבז זמן"}
            </h1>
            <p className="mx-auto mt-6 w-full max-w-[860px] self-stretch text-center text-[19px] min-[510px]:text-[22px] lg:text-[28px] leading-[1.5] text-[#3F4358] scroll-animate" data-animation="fade-up" style={{ animationDelay: "300ms" }}>
              {selectedRole === "business"
                ? "ב-Clever כל מעסיק/מגייס מקבל אחוז התאמה ברור לכל מועמד לפי הקריטריונים שאתם והמועמד הזנתם. התוצאה: אתם מקבלים רשימת מועמדים מדורגת מהכי מתאים למשרה להכי פחות. כך אתם מצמצמים מיסמאצ׳ים, חוסכים שעות סינון, ומגיעים מהר יותר למועמד הנכון עבורכם."
                : "ב-Clever תקבל אחוז התאמה לכל משרה ורשימה מדורגת, כדי להתמקד רק בהזדמנויות שבאמת מתאימות לך."}
            </p>
          </div>

          <div className="mt-10 sm:mt-12 scroll-animate modern-surface-card grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 lg:gap-14 bg-white border border-[#DFE2EF] rounded-lg px-4 py-4 sm:px-6 sm:py-5 lg:px-10 lg:py-6" data-animation="reveal-pop" style={{ animationDelay: "400ms" }}>
            <div className="flex justify-center items-center py-1 lg:border-l lg:border-l-black/10">
              <Image
                src="/images/chart2.svg"
                alt=""
                width={660}
                height={334}
                className="mx-auto h-auto w-[92%] max-w-[620px]"
              />
            </div>
            <div className="flex justify-center items-center">
              <Image
                src="/images/chart1.svg"
                alt=""
                width={334}
                height={316}
                className="h-auto w-full max-w-[250px] sm:max-w-[290px] lg:max-w-[334px]"
              />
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
            {faqList.map((item, index) => {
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
                  className="w-full rounded-xl border border-[#9EA5CB] bg-[#1B1F45] px-4 py-3 text-right shadow-[0_12px_30px_rgba(2,6,30,0.25)] sm:rounded-2xl sm:px-6 sm:py-4 lg:px-7 lg:py-5 scroll-animate modern-surface-card"
                  data-animation="reveal-blur-up"
                  style={{ animationDelay: `${200 + index * 100}ms` }}
                >
                  <span className="flex items-center justify-between gap-4">
                    <span className="employer-faq-question">
                      {item.question}
                    </span>
                    <ArrowDown2
                      className={`h-4 w-4 flex-none text-[#FAFDFF] transition-transform sm:h-[18px] sm:w-[18px] ${isOpen ? "rotate-180" : ""
                        }`}
                    />
                  </span>

                  <span
                    className={`employer-faq-answer block overflow-hidden transition-all duration-300 ${isOpen ? "mt-2 max-h-[480px] opacity-100 sm:mt-3" : "max-h-0 opacity-0"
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
          <div className="relative overflow-hidden rounded-[20px] border border-white/10 md:aspect-[1200/467] scroll-animate modern-surface-glass" data-animation="reveal-pop" style={{ animationDelay: "100ms" }}>
            <Image
              src="/images/card-back.svg"
              alt=""
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1280px) 92vw, 1200px"
              className="object-cover object-center"
              aria-hidden="true"
            />

            <div className="relative z-10 flex items-center justify-center px-5 py-10 sm:px-8 sm:py-12 md:absolute md:inset-0 md:px-8 md:py-5">
              <div className="mx-auto w-full max-w-[760px] text-center">
                <h3 className="faq-title-semibold text-[28px] leading-[36px] text-white sm:text-[34px] sm:leading-[42px] md:text-[42px] md:leading-[52px] lg:text-[58px] lg:leading-[66px] scroll-animate" data-animation="fade-up" style={{ animationDelay: "200ms" }}>
                  {selectedRole === "business" ? (
                    <>
                      איש המכירות הבא שלך
                      <br />
                      במרחק מודעה אחת
                    </>
                  ) : (
                    <>
                      המשרה הבאה שלך
                      <br />
                      במרחק לחיצה אחת
                    </>
                  )}
                </h3>
                <p className="footer-link-light mx-auto mt-4 max-w-[640px] text-[19px] leading-[29px] text-[#E9EDFF] sm:text-[21px] sm:leading-[32px] md:mt-3 md:text-[19px] md:leading-[28px] lg:mt-4 lg:text-[23px] lg:leading-[34px] scroll-animate" data-animation="fade-up" style={{ animationDelay: "300ms" }}>
                  {selectedRole === "business" ? (
                    <>
                      לא עוד מעבר בין אינספור קורות חיים, קבלו רק מועמדים{" "}
                      <br className="hidden sm:block" />
                      מסוננים עם התאמה גבוהה בדיוק לצרכים של העסק שלך.
                    </>
                  ) : (
                    <>
                      לא עוד מעבר בין אינספור משרות, ראה רק משרות{" "}
                      <br className="hidden sm:block" />
                      שמתאימות לך - וגלה את אחוז ההתאמה שלך לכל אחת מהן.
                    </>
                  )}
                </p>
                <button
                  type="button"
                  onClick={onSignUp}
                  className="mx-auto mt-7 inline-flex h-12 w-full max-w-[355px] items-center justify-center rounded-2xl bg-[#1F4CEF] px-4 footer-title-regular text-[18px] leading-[20px] text-white sm:text-[22px] sm:leading-[24px] md:mt-5 lg:mt-7 lg:text-[26px] lg:leading-[26px] scroll-animate modern-cta cursor-pointer"
                  data-animation="fade-up"
                  style={{ animationDelay: "400ms" }}
                >
                  {selectedRole === "business" ? "פרסם מודעה עכשיו" : "הירשם עכשיו"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer id="contact" className="bg-[#040a35] text-white" dir="rtl">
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
              <p className="footer-title-regular mt-4 max-w-[420px] text-right text-[17px] leading-[26px] text-[#FAFDFF]">
                ב-Clever אנחנו מאמינים בגיוס מכירות מדויק, שקוף ומהיר, עם התאמה באחוזים וכלים שמכבדים פרטיות. פחות ניחושים, יותר תוצאות ושוק הוגן לשני הצדדים.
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
                  data-social-icon="tiktok"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#DFE1EC] text-[#040a35] transition-opacity hover:opacity-85"
                >
                  <svg
                    viewBox="0 0 448 512"
                    className="h-5 w-5"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M448,209.9a210.1,210.1,0,0,1-122.8-39.2v178.7A162.6,162.6,0,1,1,185,188.3v86.9a74.6,74.6,0,1,0,52.2,71.2V0h88a121,121,0,0,0,1.9,22.2h0A122.2,122.2,0,0,0,381,93.1a121.4,121.4,0,0,0,67,20.1Z" />
                  </svg>
                </a>
                <a
                  href="#"
                  aria-label="Facebook"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#DFE1EC] text-[#040a35] transition-opacity hover:opacity-85"
                >
                  <svg
                    viewBox="0 0 320 512"
                    className="h-5 w-5"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M279.1 288l14.2-92.7h-88.9V135c0-25.4 12.5-50.1 52.4-50.1h40.6V6.3S260.5 0 225.4 0C152.2 0 104.3 44.4 104.3 124.7v70.6H22.9V288h81.4v224h100.2V288z" />
                  </svg>
                </a>
              </div>
            </div>

            <div className="grid w-full grid-cols-2 gap-x-4 gap-y-8 min-[900px]:grid-cols-4 min-[900px]:gap-x-5">
              <div className="text-right">
                <p className="footer-title-regular text-[18px] leading-[22px] text-white">קישורים</p>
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
                <p className="footer-title-regular text-[18px] leading-[22px] text-white">סוגי סוכני מכירות</p>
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
                <p className="footer-title-regular text-[18px] leading-[22px] text-white">מדיניות</p>
                <div className="mt-4 flex flex-col gap-3">
                  <Link href="#" className={footerLinkClass}>
                    נגישות
                  </Link>
                  <Link href="/privacy" className={footerLinkClass}>
                    פרטיות
                  </Link>
                  <Link href="/terms" className={footerLinkClass}>
                    תנאי שימוש
                  </Link>
                </div>
              </div>

              <div className="text-right">
                <p className="footer-title-regular text-[18px] leading-[22px] text-white">עוד</p>
                <div className="mt-4 flex flex-col gap-3">
                  <Link href="#" className={footerLinkClass}>
                    שאלות נפוצות
                  </Link>
                  <Link
                    href="#contact"
                    className={`${footerLinkClass} transition-all duration-300 hover:-translate-y-[1px] hover:text-white`}
                  >
                    יצירת קשר
                  </Link>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-10 h-px w-full bg-white/30" />
          <p className="footer-link-light mt-3 text-center text-[17px] leading-[20px] text-[#DFE1EC]" dir="ltr">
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

