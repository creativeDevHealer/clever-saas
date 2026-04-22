import UpdatePasswordForm from "./UpdatePasswordForm";

// Password recovery links carry session tokens in the URL hash that are only
// visible in the browser; this page must never be prerendered.
export const dynamic = "force-dynamic";

export default function UpdatePasswordPage() {
  return <UpdatePasswordForm />;
}
