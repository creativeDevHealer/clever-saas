import { NextResponse, type NextRequest } from "next/server";

import { IMPERSONATION_COOKIE } from "@/lib/impersonation-constants";
import { updateSupabaseSession } from "@/lib/supabase/middleware";

/** Requests that read. Everything else mutates and is blocked while viewing as a user. */
const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * The one write allowed during impersonation — otherwise an admin could
 * enter view-as mode and have no way out.
 */
const IMPERSONATION_EXIT_PATH = "/api/admin/impersonate";

export async function proxy(request: NextRequest) {
  const impersonating = request.cookies.has(IMPERSONATION_COOKIE);
  const path = request.nextUrl.pathname;

  // PRD §12.1: view-as mode is read-only, and "the user account should not
  // be modified". Refusing every mutating request at the edge is what
  // makes that true — no individual route handler has to remember.
  if (
    impersonating &&
    !READ_METHODS.has(request.method) &&
    path !== IMPERSONATION_EXIT_PATH
  ) {
    return NextResponse.json(
      {
        error:
          "You are viewing as another user. Exit view-as mode before making changes.",
        code: "IMPERSONATION_READ_ONLY",
      },
      { status: 403 },
    );
  }

  // API routes call `requireSession()` themselves and refresh cookies from
  // within the handler, so running getUser() here would add a Supabase
  // round trip to every /api/* hit for no benefit. They only reach this
  // middleware at all so the read-only check above can run.
  if (path.startsWith("/api/")) {
    return NextResponse.next();
  }

  return updateSupabaseSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|images|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|woff|woff2)$).*)",
  ],
};
