"use client";

import Image from "next/image";
import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";

import { useMobileNav } from "./MobileNavContext";

/**
 * Sticky top app-bar shown on mobile (`< md`) only. Provides the
 * hamburger that opens the dashboard sidebar drawer plus the brand
 * logo. The desktop layout already shows the sidebar inline so this
 * bar stays hidden there.
 */
export default function MobileTopBar() {
  const t = useTranslations("common");
  const { openNav } = useMobileNav();

  return (
    <div
      className="flex items-center justify-between border-b border-slate-200 bg-white px-3 py-2.5 md:hidden"
      dir="rtl"
    >
      <button
        type="button"
        onClick={openNav}
        aria-label={t("openMenu")}
        className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-700 transition hover:bg-slate-100 active:bg-slate-200 cursor-pointer"
      >
        <Menu className="h-5 w-5" aria-hidden />
      </button>
      <Image
        src="/images/logo-black.svg"
        alt="clever."
        width={96}
        height={28}
        className="h-6 w-auto"
        priority
      />
      {/* Spacer to balance the hamburger so the logo is centered visually. */}
      <span className="h-10 w-10" aria-hidden />
    </div>
  );
}
