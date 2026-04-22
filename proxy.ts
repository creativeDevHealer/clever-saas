import type { NextRequest } from "next/server";

import { updateSupabaseSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  return updateSupabaseSession(request);
}

export const config = {
  // Run proxy only on page navigations. API routes call `requireSession()`
  // themselves and can refresh cookies from within the route handler, so
  // running getUser() in proxy on every /api/* hit just adds a round trip
  // to Supabase.
  matcher: [
    "/((?!api/|_next/static|_next/image|favicon.ico|images|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|woff|woff2)$).*)",
  ],
};
