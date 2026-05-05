"use client";

import { useEffect, useState } from "react";
import { Toaster } from "sonner";

const STORAGE_KEY = "clever-dashboard-locale";
const LOCALE_CHANGED_EVENT = "clever-dashboard-locale-changed";

function readLocale(): "he" | "en" {
  if (typeof window === "undefined") return "he";
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored === "en" ? "en" : "he";
  } catch {
    return "he";
  }
}

export function LocalizedToaster() {
  const [locale, setLocale] = useState<"he" | "en">("he");

  useEffect(() => {
    setLocale(readLocale());

    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        setLocale(readLocale());
      }
    };
    const onSameTab = () => {
      setLocale(readLocale());
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener(LOCALE_CHANGED_EVENT, onSameTab);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(LOCALE_CHANGED_EVENT, onSameTab);
    };
  }, []);

  return (
    <Toaster
      position="top-center"
      richColors
      duration={3000}
      dir={locale === "en" ? "ltr" : "rtl"}
    />
  );
}
