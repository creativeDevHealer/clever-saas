"use client";

import { useTranslations } from "next-intl";

type RequiredFieldsHintProps = {
  className?: string;
};

const BASE_CLASS =
  "inline-flex items-center gap-1 rounded-full bg-rose-50 px-3 py-1 text-xs font-medium text-rose-700";

/**
 * Single line of helper text shown at the top of a form to explain
 * what the red `*` next to a label means. Pass extra layout classes
 * (e.g. `self-start`, `mb-4`) via `className` — they are appended to
 * the base pill style.
 */
export default function RequiredFieldsHint({ className }: RequiredFieldsHintProps) {
  const t = useTranslations("common");
  const finalClass = className ? `${BASE_CLASS} ${className}` : BASE_CLASS;
  return (
    <p className={finalClass}>
      <span className="text-rose-500" aria-hidden>
        *
      </span>
      {t("requiredFieldsHint")}
    </p>
  );
}
