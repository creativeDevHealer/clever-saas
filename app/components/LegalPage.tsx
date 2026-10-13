import Image from "next/image";
import Link from "next/link";

export const LEGAL_OPERATOR_NAME = "Clever";
export const LEGAL_CONTACT_EMAIL = "support@clvr.co.il";
export const LEGAL_EFFECTIVE_DATE = { en: "October 13, 2026", he: "13 באוקטובר 2026" };

export type LegalSection = {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  /** Paragraphs shown after the bullet list. */
  note?: string[];
};

type LegalDocument = {
  title: string;
  intro: string;
  effectiveLabel: string;
  effectiveDate: string;
  sections: LegalSection[];
};

type Props = {
  en: LegalDocument;
  he: LegalDocument;
};

function DocumentBody({ doc, lang }: { doc: LegalDocument; lang: "en" | "he" }) {
  const dir = lang === "he" ? "rtl" : "ltr";
  return (
    <article id={lang} lang={lang} dir={dir} className="scroll-mt-24">
      <h1 className="text-[30px] font-semibold leading-tight text-[#0A0C23] sm:text-[38px]">{doc.title}</h1>
      <p className="mt-2 text-[15px] text-[#535768]">
        {doc.effectiveLabel}: {doc.effectiveDate}
      </p>
      <p className="mt-6 text-[17px] leading-[1.75] text-[#272B44]">{doc.intro}</p>
      {doc.sections.map((section, index) => (
        <section key={section.title} className="mt-9">
          <h2 className="text-[21px] font-semibold text-[#12162F]">
            {index + 1}. {section.title}
          </h2>
          {section.paragraphs?.map((paragraph) => (
            <p key={paragraph} className="mt-3 text-[16px] leading-[1.75] text-[#3F4358]">
              {paragraph}
            </p>
          ))}
          {section.bullets ? (
            <ul className="mt-3 list-disc space-y-2 ps-6 text-[16px] leading-[1.7] text-[#3F4358]">
              {section.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
          ) : null}
          {section.note?.map((paragraph) => (
            <p key={paragraph} className="mt-3 text-[16px] leading-[1.75] text-[#3F4358]">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
    </article>
  );
}

/** Public, bilingual legal page (English first for international reviewers, Hebrew below). */
export default function LegalPage({ en, he }: Props) {
  return (
    <main className="min-h-screen bg-[#F2F4F8]">
      <header className="bg-[#040a35]">
        <div className="mx-auto flex max-w-[880px] items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" aria-label="Clever home">
            <Image src="/images/logo-white.svg" alt="Clever" width={127} height={30} className="h-8 w-auto" priority />
          </Link>
          <nav className="flex items-center gap-4 text-[15px] text-[#DFE1EC]">
            <a href="#en" className="hover:text-white">English</a>
            <a href="#he" className="hover:text-white">עברית</a>
          </nav>
        </div>
      </header>
      <div className="mx-auto max-w-[880px] px-4 py-10 sm:px-6 sm:py-14">
        <div className="rounded-2xl bg-white px-5 py-8 shadow-sm sm:px-10 sm:py-12">
          <DocumentBody doc={en} lang="en" />
          <hr className="my-14 border-[#DFE2EF]" />
          <DocumentBody doc={he} lang="he" />
        </div>
        <p className="mt-8 text-center text-[14px] text-[#535768]">
          <Link href="/privacy" className="underline hover:text-[#12162F]">Privacy Policy</Link>
          {" · "}
          <Link href="/terms" className="underline hover:text-[#12162F]">Terms of Service</Link>
          {" · "}
          <Link href="/" className="underline hover:text-[#12162F]">Clever</Link>
        </p>
      </div>
    </main>
  );
}
