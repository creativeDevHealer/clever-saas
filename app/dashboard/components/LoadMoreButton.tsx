"use client";

import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";

type LoadMoreButtonProps = {
  onClick: () => void;
  loading: boolean;
  hasMore: boolean;
  className?: string;
};

export default function LoadMoreButton({
  onClick,
  loading,
  hasMore,
  className,
}: LoadMoreButtonProps) {
  const t = useTranslations("common");
  if (!hasMore) return null;
  return (
    <div className={className ?? "flex justify-center py-6"}>
      <button
        type="button"
        onClick={onClick}
        disabled={loading}
        className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            {t("loadingMore")}
          </>
        ) : (
          t("loadMore")
        )}
      </button>
    </div>
  );
}
