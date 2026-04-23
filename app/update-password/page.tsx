import { redirect } from "next/navigation";

import { getSupabaseUser } from "@/lib/auth";

import UpdatePasswordForm from "./UpdatePasswordForm";

// Password recovery links carry session tokens only valid for the current
// request; the page must never be prerendered.
export const dynamic = "force-dynamic";

export default async function UpdatePasswordPage() {
  // Recovery sessions are established by `/api/auth/callback` before it
  // redirects here. If the user lands on this page without a session the
  // recovery link expired (or they're visiting the URL directly), so bounce
  // them back to the landing page with a helpful error hint instead of
  // showing a form that will silently fail on submit.
  const authUser = await getSupabaseUser();
  if (!authUser) {
    redirect("/?auth_error=recovery_expired");
  }

  return <UpdatePasswordForm />;
}
