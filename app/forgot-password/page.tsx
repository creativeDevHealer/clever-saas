import ForgotPasswordForm from "./ForgotPasswordForm";

// Reads `window.location.origin` client-side to build the redirect URL, so
// there's nothing useful to prerender statically.
export const dynamic = "force-dynamic";

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
