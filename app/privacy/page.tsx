import type { Metadata } from "next";

import LegalPage, {
  LEGAL_CONTACT_EMAIL,
  LEGAL_EFFECTIVE_DATE,
  LEGAL_OPERATOR_NAME,
} from "@/app/components/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy | Clever",
  description: "How Clever collects, uses, shares and protects personal information, including data received through Google Sign-In.",
};

const en = {
  title: "Privacy Policy",
  effectiveLabel: "Effective date",
  effectiveDate: LEGAL_EFFECTIVE_DATE.en,
  intro: `${LEGAL_OPERATOR_NAME} ("Clever", "we", "us") operates an online recruitment platform that connects sales professionals ("candidates") with employers and recruiters ("employers"), including match percentages between candidate profiles and job postings. This policy explains what personal information we collect, how we use and share it, and the choices and rights you have. It applies to our website, web application and related services (the "Service").`,
  sections: [
    {
      title: "Information we collect",
      paragraphs: ["We collect only the information needed to operate the Service:"],
      bullets: [
        "Account information: full name, email address, phone number, your role (candidate or employer) and your password if you register with email.",
        "Information from Google Sign-In: if you choose to sign in with Google, we receive your name, email address and profile picture from your Google account (the basic \"openid\", \"email\" and \"profile\" scopes). We do not request or access your Gmail, contacts, calendar, Drive or any other Google data.",
        "Candidate profile information you provide: profile photo, preferred work regions, sales role types, employment scope and type, availability, lead and customer types, salary expectations, languages, workplace preferences, an \"about\" text, achievements, CV, cover letter, introduction video, sales call recording and other files you upload, education, certifications and employment history (job titles, companies, what you sold, average deal size and dates).",
        "Sales assessment: your answers to the professional sales assessment and the resulting scores.",
        "Employer information you provide: company name, website, industry, company size and description, business ID, contact name, billing email and address, company logo, company registration document and job postings.",
        "Activity on the Service: applications, invitations, messages between candidates and employers, support conversations, saved jobs and candidates, profile views, notification preferences and the time of your last activity.",
        "Payment information: payments are processed by Stripe. We receive and store payment records (amounts, products purchased, status) and a Stripe customer ID; we never receive or store your full card number.",
        "Technical information: cookies that keep you signed in, and server logs that may include your IP address, browser type and the pages requested.",
      ],
    },
    {
      title: "How we use information",
      bullets: [
        "To create and manage your account and let you sign in, including with Google.",
        "To operate the Service: building profiles and job postings, calculating match percentages, showing relevant jobs to candidates and relevant candidates to employers, and handling applications, invitations and messages.",
        "To send service notifications by email and in the app, and by WhatsApp only if you have given consent. You can change notification preferences at any time in your account settings.",
        "To process payments for job postings, ad packages and subscriptions.",
        "To provide customer support and respond to your requests.",
        "To keep the Service secure, prevent fraud and abuse, and enforce our Terms of Service.",
        "To comply with legal obligations.",
      ],
      note: ["We do not sell personal information and we do not use it for third-party advertising."],
    },
    {
      title: "How we use Google user data",
      paragraphs: [
        "Data we receive from Google Sign-In (name, email address and profile picture) is used only to create your Clever account, sign you in, and fill in your name and email address in your account. Your Google profile picture is stored by our authentication provider as part of your sign-in record but is not shown on your Clever profile. It is not used for advertising, not sold, and not shared with third parties except the infrastructure providers listed below that host the Service on our behalf.",
        "Clever's use and transfer of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements. You can disconnect Clever from your Google account at any time at https://myaccount.google.com/permissions.",
      ],
    },
    {
      title: "How information is shared",
      bullets: [
        "Between candidates and employers, as part of the Service: candidates stay anonymous until they apply. Before applying, employers see a candidate's first name and professional profile, without phone number or email. When a candidate applies to a job, the employer of that job can see the candidate's full details. Candidates can hide the name of their current employer.",
        "Job postings, including the company name and logo, are visible to candidates, unless the employer publishes the posting as confidential. Employers can also hide salary details from candidates.",
        "Service providers that process data on our behalf under contract: Supabase (database, authentication and file storage), Vercel (hosting), Upstash (caching and rate limiting), Resend (email delivery), Gupshup and Meta (WhatsApp messages, only with your consent), Stripe (payments) and OpenAI (helps employers draft job posting text from the job details they enter; candidate data is not sent).",
        "When required by law, or to protect the rights, safety and property of Clever, our users or others.",
        "In connection with a merger, acquisition or sale of assets, in which case this policy will continue to apply to your information.",
      ],
    },
    {
      title: "Data retention",
      paragraphs: [
        "We keep your information for as long as your account is active. When you delete your account, we delete or anonymize your personal information within a reasonable period, except records we must keep by law, such as payment and tax records.",
      ],
    },
    {
      title: "Your rights and choices",
      bullets: [
        "Access and correct your information directly in your profile.",
        "Change your profile visibility and notification preferences (email and WhatsApp) at any time.",
        "Request a copy or deletion of your information, or delete your account.",
        "Withdraw consent to WhatsApp messages at any time.",
      ],
      note: [
        `To exercise these rights, contact us at ${LEGAL_CONTACT_EMAIL}. We handle requests in accordance with the Israeli Protection of Privacy Law, 5741-1981 and other applicable law.`,
      ],
    },
    {
      title: "Security",
      paragraphs: [
        "We protect information with encryption in transit (HTTPS), access controls and authentication, and by limiting access to personal information to people and providers who need it to operate the Service. No method of transmission or storage is completely secure, but we work to protect your information.",
      ],
    },
    {
      title: "International transfers",
      paragraphs: [
        "Our service providers may store and process information on servers outside Israel, including in Australia, the European Union and the United States. We use providers that maintain appropriate safeguards for personal information.",
      ],
    },
    {
      title: "Cookies and local storage",
      paragraphs: [
        "We use essential cookies to keep you signed in and secure your session, and your browser's local storage to remember preferences such as language. We do not use advertising or cross-site tracking cookies.",
      ],
    },
    {
      title: "Children",
      paragraphs: ["The Service is intended for users aged 18 and over. We do not knowingly collect information from children."],
    },
    {
      title: "Changes to this policy",
      paragraphs: [
        "We may update this policy from time to time. We will post the updated version on this page with a new effective date, and notify you of material changes through the Service or by email.",
      ],
    },
    {
      title: "Contact us",
      paragraphs: [`For any questions or requests about this policy or your information, contact ${LEGAL_OPERATOR_NAME} at ${LEGAL_CONTACT_EMAIL}.`],
    },
  ],
};

const he = {
  title: "מדיניות פרטיות",
  effectiveLabel: "תאריך תחילה",
  effectiveDate: LEGAL_EFFECTIVE_DATE.he,
  intro: `${LEGAL_OPERATOR_NAME} ("Clever", "אנחנו") מפעילה פלטפורמת גיוס מקוונת שמחברת בין אנשי מכירות ("מועמדים") לבין מעסיקים ומגייסים ("מעסיקים"), כולל אחוזי התאמה בין פרופילי מועמדים למשרות. מדיניות זו מסבירה איזה מידע אישי אנו אוספים, כיצד אנו משתמשים בו ומשתפים אותו, ואילו בחירות וזכויות עומדות לכם. היא חלה על האתר, האפליקציה והשירותים הנלווים ("השירות").`,
  sections: [
    {
      title: "המידע שאנו אוספים",
      paragraphs: ["אנו אוספים רק את המידע הדרוש להפעלת השירות:"],
      bullets: [
        "פרטי חשבון: שם מלא, כתובת אימייל, מספר טלפון, התפקיד שלכם (מועמד או מעסיק) וסיסמה אם נרשמתם באמצעות אימייל.",
        "מידע מהתחברות עם Google: אם בחרתם להתחבר עם Google, אנו מקבלים את שמכם, כתובת האימייל ותמונת הפרופיל מחשבון ה-Google שלכם (ההרשאות הבסיסיות openid, email ו-profile). איננו מבקשים ואיננו ניגשים ל-Gmail, לאנשי הקשר, ליומן, ל-Drive או לכל מידע אחר ב-Google.",
        "פרופיל מועמד שאתם מוסרים: תמונת פרופיל, אזורי עבודה מועדפים, סוגי תפקידי מכירה, היקף ותצורת העסקה, זמינות, סוגי לידים ולקוחות, ציפיות שכר, שפות, העדפות למקום העבודה, טקסט \"אודות\", הישגים, קורות חיים, מכתב מקדים, סרטון היכרות, הקלטת שיחת מכירה וקבצים נוספים שתעלו, השכלה, הסמכות והיסטוריית תעסוקה (תפקידים, חברות, מה מכרתם, גודל עסקה ממוצע ותאריכים).",
        "אבחון מכירות: התשובות שלכם לאבחון המכירות המקצועי והציונים שהתקבלו.",
        "פרטי מעסיק שאתם מוסרים: שם החברה, אתר, תחום, גודל ותיאור החברה, מספר עוסק/ח.פ., איש קשר, אימייל וכתובת לחיוב, לוגו, מסמך רישום חברה ומודעות דרושים.",
        "פעילות בשירות: מועמדויות, הזמנות, הודעות בין מועמדים למעסיקים, שיחות תמיכה, משרות ומועמדים שמורים, צפיות בפרופיל, העדפות התראות ומועד הפעילות האחרונה.",
        "פרטי תשלום: התשלומים מעובדים על ידי Stripe. אנו מקבלים ושומרים רשומות תשלום (סכומים, מוצרים שנרכשו, סטטוס) ומזהה לקוח ב-Stripe. איננו מקבלים ואיננו שומרים את מספר כרטיס האשראי המלא.",
        "מידע טכני: עוגיות ששומרות על החיבור שלכם, ויומני שרת שעשויים לכלול כתובת IP, סוג דפדפן והדפים שנטענו.",
      ],
    },
    {
      title: "כיצד אנו משתמשים במידע",
      bullets: [
        "יצירה וניהול של החשבון והתחברות, כולל באמצעות Google.",
        "הפעלת השירות: בניית פרופילים ומודעות, חישוב אחוזי התאמה, הצגת משרות רלוונטיות למועמדים ומועמדים רלוונטיים למעסיקים, וטיפול במועמדויות, הזמנות והודעות.",
        "שליחת התראות שירות באימייל ובאפליקציה, ובוואטסאפ רק אם נתתם הסכמה. ניתן לשנות את העדפות ההתראות בכל עת בהגדרות החשבון.",
        "עיבוד תשלומים עבור מודעות, חבילות מודעות ומנויים.",
        "מתן תמיכה ומענה לפניות.",
        "שמירה על אבטחת השירות, מניעת הונאות ושימוש לרעה, ואכיפת תנאי השימוש.",
        "עמידה בחובות על פי דין.",
      ],
      note: ["איננו מוכרים מידע אישי ואיננו משתמשים בו לפרסום של צדדים שלישיים."],
    },
    {
      title: "שימוש במידע מ-Google",
      paragraphs: [
        "המידע שאנו מקבלים מהתחברות עם Google (שם, אימייל ותמונת פרופיל) משמש רק ליצירת חשבון Clever, להתחברות ולמילוי השם והאימייל בחשבון שלכם. תמונת הפרופיל מ-Google נשמרת אצל ספק האימות כחלק מרשומת ההתחברות, אך אינה מוצגת בפרופיל ה-Clever שלכם. הוא אינו משמש לפרסום, אינו נמכר ואינו משותף עם צדדים שלישיים, למעט ספקי התשתית המפורטים להלן שמארחים את השירות עבורנו.",
        "השימוש וההעברה של מידע שמתקבל מממשקי Google עומדים במדיניות נתוני המשתמשים של Google API Services, כולל דרישות ה-Limited Use. ניתן לנתק את Clever מחשבון ה-Google בכל עת בכתובת https://myaccount.google.com/permissions.",
      ],
    },
    {
      title: "שיתוף מידע",
      bullets: [
        "בין מועמדים למעסיקים, כחלק מהשירות: מועמדים נשארים אנונימיים עד להגשת מועמדות. לפני ההגשה מעסיקים רואים שם פרטי ופרופיל מקצועי, ללא טלפון ואימייל. כאשר מועמד מגיש מועמדות למשרה, המעסיק של אותה משרה יכול לראות את הפרטים המלאים. מועמדים יכולים להסתיר את שם המעסיק הנוכחי.",
        "מודעות דרושים, כולל שם החברה והלוגו, גלויות למועמדים, אלא אם המעסיק פרסם מודעה חסויה. מעסיקים יכולים גם להסתיר את פרטי השכר מהמועמדים.",
        "ספקי שירות שמעבדים מידע עבורנו במסגרת הסכם: Supabase (מסד נתונים, אימות ואחסון קבצים), Vercel (אחסון האתר), Upstash (מטמון והגבלת קצב), Resend (שליחת אימיילים), Gupshup ו-Meta (הודעות וואטסאפ, רק בהסכמתכם), Stripe (תשלומים) ו-OpenAI (מסייעת למעסיקים לנסח את טקסט המודעה מפרטי המשרה שהזינו; מידע של מועמדים אינו נשלח).",
        "כאשר הדבר נדרש על פי דין, או כדי להגן על הזכויות, הבטיחות והרכוש של Clever, המשתמשים או אחרים.",
        "במסגרת מיזוג, רכישה או מכירת נכסים, ובמקרה כזה מדיניות זו תמשיך לחול על המידע שלכם.",
      ],
    },
    {
      title: "שמירת מידע",
      paragraphs: [
        "אנו שומרים את המידע כל עוד החשבון שלכם פעיל. כאשר אתם מוחקים את החשבון, אנו מוחקים או הופכים לאנונימי את המידע האישי תוך פרק זמן סביר, למעט רשומות שעלינו לשמור על פי דין, כגון רשומות תשלום ומס.",
      ],
    },
    {
      title: "הזכויות והבחירות שלכם",
      bullets: [
        "צפייה ותיקון של המידע ישירות בפרופיל.",
        "שינוי נראות הפרופיל והעדפות ההתראות (אימייל ווואטסאפ) בכל עת.",
        "בקשה לקבלת עותק של המידע או למחיקתו, או מחיקת החשבון.",
        "ביטול ההסכמה לקבלת הודעות וואטסאפ בכל עת.",
      ],
      note: [
        `למימוש הזכויות פנו אלינו בכתובת ${LEGAL_CONTACT_EMAIL}. אנו מטפלים בבקשות בהתאם לחוק הגנת הפרטיות, התשמ"א-1981, ולכל דין רלוונטי.`,
      ],
    },
    {
      title: "אבטחת מידע",
      paragraphs: [
        "אנו מגינים על המידע באמצעות הצפנה בתעבורה (HTTPS), בקרות גישה ואימות, ומגבילים את הגישה למידע אישי לגורמים ולספקים שזקוקים לו להפעלת השירות. אין שיטת העברה או אחסון מאובטחת לחלוטין, אך אנו פועלים להגן על המידע שלכם.",
      ],
    },
    {
      title: "העברת מידע מחוץ לישראל",
      paragraphs: [
        "ספקי השירות שלנו עשויים לאחסן ולעבד מידע בשרתים מחוץ לישראל, כולל באוסטרליה, באיחוד האירופי ובארצות הברית. אנו עובדים עם ספקים שמקיימים אמצעי הגנה מתאימים למידע אישי.",
      ],
    },
    {
      title: "עוגיות ואחסון מקומי",
      paragraphs: [
        "אנו משתמשים בעוגיות חיוניות כדי לשמור על החיבור ולאבטח את ההתחברות, ובאחסון המקומי של הדפדפן כדי לזכור העדפות כמו שפה. איננו משתמשים בעוגיות פרסום או מעקב בין אתרים.",
      ],
    },
    {
      title: "קטינים",
      paragraphs: ["השירות מיועד למשתמשים מגיל 18 ומעלה. איננו אוספים ביודעין מידע מקטינים."],
    },
    {
      title: "שינויים במדיניות",
      paragraphs: [
        "אנו עשויים לעדכן מדיניות זו מעת לעת. הגרסה המעודכנת תפורסם בעמוד זה עם תאריך תחילה חדש, ועל שינויים מהותיים נודיע דרך השירות או באימייל.",
      ],
    },
    {
      title: "יצירת קשר",
      paragraphs: [`לכל שאלה או בקשה בנוגע למדיניות זו או למידע שלכם, פנו אל ${LEGAL_OPERATOR_NAME} בכתובת ${LEGAL_CONTACT_EMAIL}.`],
    },
  ],
};

export default function PrivacyPage() {
  return <LegalPage en={en} he={he} />;
}
