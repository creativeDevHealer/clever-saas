import type { ReactNode } from "react";

import { DashboardI18nProvider } from "./components/DashboardI18nProvider";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <DashboardI18nProvider>{children}</DashboardI18nProvider>;
}
