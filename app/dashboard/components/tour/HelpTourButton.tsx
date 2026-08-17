"use client";

import { useTranslations } from "next-intl";
import { MessageQuestion } from "@/lib/iconsax";

import { useProductTour } from "./ProductTourProvider";

type Props = {
  className?: string;
  iconClassName?: string;
};

/**
 * Help icon that replays the guided tour for the current user type (PRD §6).
 * Renders nothing outside a `ProductTourProvider`, so it is safe to drop into
 * shared chrome such as the mobile top bar.
 */
export default function HelpTourButton({
  className = "",
  iconClassName = "h-4 w-4",
}: Props) {
  const t = useTranslations("productTour");
  const tour = useProductTour();

  if (!tour) return null;

  return (
    <button
      type="button"
      onClick={tour.startTour}
      aria-label={t("name")}
      title={t("name")}
      className={className}
    >
      <MessageQuestion className={iconClassName} aria-hidden />
    </button>
  );
}
