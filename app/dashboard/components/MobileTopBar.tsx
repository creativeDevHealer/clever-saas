"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HambergerMenu } from "@/lib/iconsax";
import { useTranslations } from "next-intl";

import { useMobileNav } from "./MobileNavContext";
import HelpTourButton from "./tour/HelpTourButton";

/**
 * Sticky top app-bar shown on mobile (`< md`) only. Provides the
 * hamburger that opens the dashboard sidebar drawer plus the brand
 * logo. The desktop layout already shows the sidebar inline so this
 * bar stays hidden there.
 */
export default function MobileTopBar() {
  const t = useTranslations("common");
  const { openNav } = useMobileNav();
  const pathname = usePathname() ?? "";

  // Logo always sends the user "home" for their role. Candidates land on
  // job search, employers on their job postings list. We infer the role
  // from the current path since the top bar is rendered inside each
  // dashboard shell — no extra session lookup needed.
  const homeHref = pathname.startsWith("/dashboard/candidate")
    ? "/dashboard/candidate"
    : "/dashboard/employer";

  return (
    <div
      className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-3 md:hidden"
      dir="rtl"
    >
      <button
        type="button"
        onClick={openNav}
        aria-label={t("openMenu")}
        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 active:bg-slate-200 cursor-pointer"
      >
        <HambergerMenu className="h-5 w-5" aria-hidden />
      </button>
      <Link
        href={homeHref}
        aria-label={t("goHome")}
        className="inline-flex h-10 items-center justify-center rounded-lg px-2 transition hover:bg-slate-100 active:bg-slate-200 cursor-pointer"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/logo-black.svg"
          alt="clever."
          width={102}
          height={24}
          className="h-6 w-auto"
        />
      </Link>
      {/* Also acts as the spacer that balances the hamburger so the logo stays
          visually centered — the span keeps its width even when the help
          button renders nothing (no tour outside the candidate/employer shells). */}
      <span className="flex h-10 w-10 items-center justify-center">
        <HelpTourButton
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 active:bg-slate-200 cursor-pointer"
          iconClassName="h-5 w-5"
        />
      </span>
    </div>
  );
}
