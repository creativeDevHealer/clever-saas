import type { Metadata } from "next";

import LegalPage, {
  LEGAL_CONTACT_EMAIL,
  LEGAL_EFFECTIVE_DATE,
  LEGAL_OPERATOR_NAME,
} from "@/app/components/LegalPage";

export const metadata: Metadata = {
  title: "Terms of Service | Clever",
  description: "The terms that govern use of the Clever sales recruitment platform by candidates and employers.",
};

const en = {
  title: "Terms of Service",
  effectiveLabel: "Effective date",
  effectiveDate: LEGAL_EFFECTIVE_DATE.en,
  intro: `These Terms of Service ("Terms") govern your use of the Clever platform, website and related services (the "Service"), operated by ${LEGAL_OPERATOR_NAME} ("Clever", "we", "us"). By creating an account or using the Service you agree to these Terms and to our Privacy Policy. If you do not agree, do not use the Service.`,
  sections: [
    {
      title: "The Service",
      paragraphs: [
        "Clever is a recruitment platform for sales roles. Candidates create professional profiles and can take a sales assessment; employers and recruiters publish job postings and search for candidates; the Service shows match percentages based on the criteria both sides provide. Clever is a platform only: we are not an employer or an employment agency, we are not a party to any employment relationship, and we do not guarantee that any candidate will be hired or that any position will be filled.",
      ],
    },
    {
      title: "Eligibility and accounts",
      bullets: [
        "You must be at least 18 years old to use the Service.",
        "You must provide accurate, current information and keep it up to date.",
        "You are responsible for keeping your login credentials secure and for all activity under your account. Notify us promptly of any unauthorized use.",
        "Employers must be authorized to act on behalf of the company they represent.",
      ],
    },
    {
      title: "Candidate responsibilities",
      bullets: [
        "Your profile, CV, employment history, files and assessment answers must be truthful and must not infringe anyone's rights.",
        "You decide when to apply to a job. Your full contact details are shared with an employer when you apply to that employer's job.",
      ],
    },
    {
      title: "Employer responsibilities",
      bullets: [
        "Job postings must describe real, currently open positions, with accurate information, and must comply with applicable law, including equal-opportunity and anti-discrimination laws.",
        "Candidate information obtained through the Service may be used only to evaluate and contact candidates for genuine employment opportunities. You may not copy, resell or share candidate data, and you must handle it in accordance with privacy law.",
        "Reminders and messages sent to candidates through the Service must relate to your job postings and must not be used as spam.",
      ],
    },
    {
      title: "Paid services",
      bullets: [
        "Some features are paid, including job postings (per-ad or ad packages, for two-week or one-month durations) and subscriptions such as access to the candidate database. Prices are shown in the Service before purchase and include VAT where applicable.",
        "New employers may receive free introductory job postings, as described in the Service.",
        "Payments are processed by Stripe. Purchased ads are valid for the period stated at the time of purchase. Except where required by law, payments are non-refundable; cancellation of a subscription stops future renewals.",
        "We may change prices for future purchases. Changes do not affect purchases already made.",
      ],
    },
    {
      title: "Acceptable use",
      paragraphs: ["You may not:"],
      bullets: [
        "post false, misleading, discriminatory, offensive or unlawful content;",
        "harass other users or contact them for purposes unrelated to recruitment;",
        "scrape, harvest or bulk-download data from the Service, or access it by automated means without our permission;",
        "attempt to bypass security, access other users' accounts, or interfere with the operation of the Service;",
        "use the Service to advertise unrelated products or services.",
      ],
    },
    {
      title: "Your content",
      paragraphs: [
        "You keep ownership of the content you upload (such as your profile, files and job postings). You grant Clever a non-exclusive, worldwide, royalty-free license to host, store, display and process that content solely to operate and provide the Service, including showing it to other users according to your visibility settings. You can delete your content or your account at any time.",
      ],
    },
    {
      title: "Match percentages, assessments and AI-assisted features",
      paragraphs: [
        "Match percentages and sales assessment results are automated estimates based on the information provided by users. They are tools to support your decisions, not guarantees of suitability, performance or hiring outcomes. AI-assisted features, such as help drafting job posting text, may produce inaccurate content; you are responsible for reviewing anything you publish.",
      ],
    },
    {
      title: "Suspension and termination",
      paragraphs: [
        "You may stop using the Service and delete your account at any time. We may suspend or terminate accounts that violate these Terms, harm other users, or create legal risk, and may remove content that violates these Terms.",
      ],
    },
    {
      title: "Disclaimers and limitation of liability",
      paragraphs: [
        "The Service is provided \"as is\" and \"as available\". We do not verify every statement made by users and are not responsible for the content of profiles or job postings, or for decisions made by candidates or employers. To the maximum extent permitted by law, Clever will not be liable for indirect, incidental or consequential damages, or for loss of profits, data or business opportunities, and our total liability for any claim relating to the Service is limited to the amount you paid us in the 12 months before the claim.",
      ],
    },
    {
      title: "Changes to the Service and these Terms",
      paragraphs: [
        "We may change or discontinue features of the Service. We may update these Terms from time to time; we will post the updated version on this page with a new effective date and notify you of material changes. Continued use of the Service after changes take effect means you accept the updated Terms.",
      ],
    },
    {
      title: "Governing law",
      paragraphs: [
        "These Terms are governed by the laws of the State of Israel. The competent courts in Israel will have exclusive jurisdiction over any dispute relating to these Terms or the Service.",
      ],
    },
    {
      title: "Contact us",
      paragraphs: [`Questions about these Terms can be sent to ${LEGAL_OPERATOR_NAME} at ${LEGAL_CONTACT_EMAIL}.`],
    },
  ],
};

const he = {
  title: "תנאי שימוש",
  effectiveLabel: "תאריך תחילה",
  effectiveDate: LEGAL_EFFECTIVE_DATE.he,
  intro: `תנאי שימוש אלה ("התנאים") חלים על השימוש בפלטפורמת Clever, באתר ובשירותים הנלווים ("השירות"), המופעלים על ידי ${LEGAL_OPERATOR_NAME} ("Clever", "אנחנו"). ביצירת חשבון או בשימוש בשירות אתם מסכימים לתנאים אלה ולמדיניות הפרטיות שלנו. אם אינכם מסכימים, אל תשתמשו בשירות.`,
  sections: [
    {
      title: "השירות",
      paragraphs: [
        "Clever היא פלטפורמת גיוס לתפקידי מכירות. מועמדים יוצרים פרופיל מקצועי ויכולים לבצע אבחון מכירות; מעסיקים ומגייסים מפרסמים מודעות דרושים ומחפשים מועמדים; והשירות מציג אחוזי התאמה על סמך הקריטריונים ששני הצדדים מזינים. Clever היא פלטפורמה בלבד: איננו מעסיקים ואיננו לשכת תעסוקה, איננו צד ליחסי עבודה כלשהם, ואיננו מתחייבים שמועמד כלשהו יתקבל לעבודה או שמשרה כלשהי תאויש.",
      ],
    },
    {
      title: "כשירות וחשבונות",
      bullets: [
        "השימוש בשירות מותר מגיל 18 ומעלה.",
        "עליכם למסור מידע נכון ועדכני ולעדכן אותו לפי הצורך.",
        "אתם אחראים לשמירה על פרטי ההתחברות ולכל פעילות בחשבון שלכם. יש להודיע לנו מיד על כל שימוש לא מורשה.",
        "מעסיקים חייבים להיות מורשים לפעול בשם החברה שהם מייצגים.",
      ],
    },
    {
      title: "אחריות המועמד",
      bullets: [
        "הפרופיל, קורות החיים, היסטוריית התעסוקה, הקבצים ותשובות האבחון חייבים להיות נכונים ואסור שיפגעו בזכויות של אחרים.",
        "אתם מחליטים מתי להגיש מועמדות. פרטי הקשר המלאים שלכם נחשפים למעסיק כאשר אתם מגישים מועמדות למשרה שלו.",
      ],
    },
    {
      title: "אחריות המעסיק",
      bullets: [
        "מודעות דרושים חייבות לתאר משרות אמיתיות ופתוחות, עם מידע מדויק, ולעמוד בכל דין, כולל חוקי שוויון הזדמנויות ואיסור אפליה.",
        "מידע על מועמדים שהתקבל דרך השירות ישמש רק לבחינת מועמדים ולפנייה אליהם בקשר להזדמנויות תעסוקה אמיתיות. אסור להעתיק, למכור או לשתף מידע על מועמדים, ויש לטפל בו בהתאם לדיני הגנת הפרטיות.",
        "תזכורות והודעות שנשלחות למועמדים דרך השירות חייבות להיות קשורות למודעות שלכם ואסור שישמשו כדואר זבל.",
      ],
    },
    {
      title: "שירותים בתשלום",
      bullets: [
        "חלק מהשירותים כרוכים בתשלום, כולל פרסום מודעות (מודעה בודדת או חבילת מודעות, לשבועיים או לחודש) ומנויים כגון גישה למאגר המועמדים. המחירים מוצגים בשירות לפני הרכישה וכוללים מע\"מ כנדרש.",
        "מעסיקים חדשים עשויים לקבל מודעות היכרות בחינם, כמתואר בשירות.",
        "התשלומים מעובדים על ידי Stripe. מודעות שנרכשו תקפות לתקופה שצוינה בעת הרכישה. למעט כנדרש בדין, תשלומים אינם ניתנים להחזר; ביטול מנוי מפסיק את החידושים העתידיים.",
        "אנו רשאים לשנות מחירים לרכישות עתידיות. שינויים אינם חלים על רכישות שכבר בוצעו.",
      ],
    },
    {
      title: "שימוש מותר",
      paragraphs: ["אסור:"],
      bullets: [
        "לפרסם תוכן כוזב, מטעה, מפלה, פוגעני או בלתי חוקי;",
        "להטריד משתמשים אחרים או לפנות אליהם למטרות שאינן קשורות לגיוס;",
        "לגרוף, לאסוף או להוריד נתונים בכמויות מהשירות, או לגשת אליו באמצעים אוטומטיים ללא אישורנו;",
        "לנסות לעקוף אמצעי אבטחה, לגשת לחשבונות של אחרים או לשבש את פעולת השירות;",
        "להשתמש בשירות לפרסום מוצרים או שירותים שאינם קשורים.",
      ],
    },
    {
      title: "התוכן שלכם",
      paragraphs: [
        "התוכן שאתם מעלים (כגון הפרופיל, הקבצים והמודעות) נשאר בבעלותכם. אתם מעניקים ל-Clever רישיון לא בלעדי, עולמי וללא תמלוגים לאחסן, להציג ולעבד את התוכן אך ורק לצורך הפעלת השירות, כולל הצגתו למשתמשים אחרים בהתאם להגדרות הנראות שלכם. ניתן למחוק את התוכן או את החשבון בכל עת.",
      ],
    },
    {
      title: "אחוזי התאמה, אבחונים ותכונות מבוססות AI",
      paragraphs: [
        "אחוזי ההתאמה ותוצאות אבחון המכירות הם הערכות אוטומטיות המבוססות על המידע שהמשתמשים מסרו. הם כלים לתמיכה בהחלטות, ואינם מבטיחים התאמה, ביצועים או קבלה לעבודה. תכונות מבוססות AI, כגון סיוע בניסוח טקסט למודעה, עלולות לייצר תוכן לא מדויק; האחריות לבדוק כל תוכן לפני פרסומו היא שלכם.",
      ],
    },
    {
      title: "השעיה וסיום",
      paragraphs: [
        "ניתן להפסיק להשתמש בשירות ולמחוק את החשבון בכל עת. אנו רשאים להשעות או לסגור חשבונות שמפרים את התנאים, פוגעים במשתמשים אחרים או יוצרים סיכון משפטי, ולהסיר תוכן שמפר את התנאים.",
      ],
    },
    {
      title: "הגבלת אחריות",
      paragraphs: [
        "השירות ניתן \"כמות שהוא\" ו\"כפי שהוא זמין\". איננו מאמתים כל מידע שמשתמשים מוסרים ואיננו אחראים לתוכן הפרופילים או המודעות, או להחלטות של מועמדים ומעסיקים. במידה המרבית המותרת בדין, Clever לא תהיה אחראית לנזקים עקיפים, נלווים או תוצאתיים, או לאובדן רווחים, מידע או הזדמנויות עסקיות, והאחריות הכוללת שלנו לכל תביעה הקשורה לשירות מוגבלת לסכום ששילמתם לנו ב-12 החודשים שקדמו לתביעה.",
      ],
    },
    {
      title: "שינויים בשירות ובתנאים",
      paragraphs: [
        "אנו רשאים לשנות או להפסיק תכונות בשירות. אנו עשויים לעדכן תנאים אלה מעת לעת; הגרסה המעודכנת תפורסם בעמוד זה עם תאריך תחילה חדש, ועל שינויים מהותיים נודיע. המשך השימוש בשירות לאחר כניסת השינויים לתוקף מהווה הסכמה לתנאים המעודכנים.",
      ],
    },
    {
      title: "דין וסמכות שיפוט",
      paragraphs: [
        "על תנאים אלה חלים דיני מדינת ישראל. לבתי המשפט המוסמכים בישראל תהיה סמכות שיפוט ייחודית בכל מחלוקת הנוגעת לתנאים או לשירות.",
      ],
    },
    {
      title: "יצירת קשר",
      paragraphs: [`שאלות בנוגע לתנאים אלה ניתן לשלוח אל ${LEGAL_OPERATOR_NAME} בכתובת ${LEGAL_CONTACT_EMAIL}.`],
    },
  ],
};

export default function TermsPage() {
  return <LegalPage en={en} he={he} />;
}
