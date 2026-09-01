"use client";

/**
 * Create a candidate or employer account straight from the admin panel,
 * instead of walking the public registration + onboarding flow.
 *
 * The admin picks the password, and it is shown back once on success so it can
 * be handed over — support uses this both for their own test accounts and to
 * stand up an account for someone who cannot get through signup.
 */

import { Check, Copy, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button, ErrorBanner, Field, Modal, TextInput } from "./ui";

type Role = "CANDIDATE" | "EMPLOYER";

const ENDPOINTS: Record<Role, string> = {
  CANDIDATE: "/api/admin/candidates",
  EMPLOYER: "/api/admin/employers",
};

const DETAIL_PATHS: Record<Role, string> = {
  CANDIDATE: "/dashboard/admin/candidates",
  EMPLOYER: "/dashboard/admin/employers",
};

// Look-alike glyphs (0/O, 1/l/I) removed so the password survives being read
// aloud or copied off a screen.
const PASSWORD_ALPHABET = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generatePassword(): string {
  const bytes = new Uint32Array(14);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (n) => PASSWORD_ALPHABET[n % PASSWORD_ALPHABET.length]).join("");
}

const EMPTY = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  companyName: "",
  password: "",
};

export default function CreateAccountDialog({ role }: { role: Role }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ ...EMPTY });
  const [markOnboarded, setMarkOnboarded] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  /** Set once the account exists — switches the modal to the credentials panel. */
  const [created, setCreated] = useState<{ id: string; email: string; password: string } | null>(
    null,
  );

  const isEmployer = role === "EMPLOYER";
  const noun = isEmployer ? "employer" : "candidate";

  const set = (key: keyof typeof EMPTY) => (value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const openDialog = () => {
    setForm({ ...EMPTY, password: generatePassword() });
    setMarkOnboarded(true);
    setError(null);
    setCopied(false);
    setCreated(null);
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    // A created account changed the list behind the dialog.
    if (created) router.refresh();
  };

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(ENDPOINTS[role], {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          email: form.email.trim(),
          phone: form.phone.trim() || null,
          password: form.password,
          markOnboarded,
          ...(isEmployer ? { companyName: form.companyName.trim() } : {}),
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(payload.error ?? "Could not create the account.");
        return;
      }
      setCreated({ id: payload.id, email: form.email.trim(), password: form.password });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const copyCredentials = async () => {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.email + " / " + created.password);
      setCopied(true);
    } catch {
      setError("Could not reach the clipboard — select the text instead.");
    }
  };

  const canSubmit =
    form.firstName.trim().length > 0 &&
    form.lastName.trim().length > 0 &&
    form.email.trim().length > 0 &&
    form.password.length >= 8 &&
    (!isEmployer || form.companyName.trim().length > 0);

  return (
    <>
      <Button variant="primary" onClick={openDialog}>
        <Plus className="h-4 w-4" aria-hidden />
        New {noun}
      </Button>

      <Modal
        open={open}
        title={created ? "Account created" : "New " + noun}
        description={
          created
            ? "Save these sign-in details now — the password cannot be read back later."
            : "Creates a working account with a password you set. No registration or verification email is involved."
        }
        onClose={close}
        footer={
          created ? (
            <>
              <Button onClick={close}>Done</Button>
              <Button
                variant="primary"
                onClick={() => {
                  setOpen(false);
                  router.push(DETAIL_PATHS[role] + "/" + created.id);
                }}
              >
                Open profile
              </Button>
            </>
          ) : (
            <>
              <Button onClick={close} disabled={submitting}>
                Cancel
              </Button>
              <Button variant="primary" onClick={submit} loading={submitting} disabled={!canSubmit}>
                Create {noun}
              </Button>
            </>
          )
        }
      >
        <ErrorBanner message={error} />

        {created ? (
          <div className="space-y-3">
            <dl className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
              <div className="flex items-center justify-between gap-4 py-1">
                <dt className="text-slate-500">Email</dt>
                <dd className="font-mono text-slate-900">{created.email}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-1">
                <dt className="text-slate-500">Password</dt>
                <dd className="font-mono text-slate-900">{created.password}</dd>
              </div>
            </dl>
            <Button onClick={copyCredentials}>
              {copied ? (
                <Check className="h-4 w-4 text-emerald-600" aria-hidden />
              ) : (
                <Copy className="h-4 w-4" aria-hidden />
              )}
              {copied ? "Copied" : "Copy email and password"}
            </Button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label="First name" required>
                <TextInput value={form.firstName} onChange={set("firstName")} />
              </Field>
              <Field label="Last name" required>
                <TextInput value={form.lastName} onChange={set("lastName")} />
              </Field>
            </div>

            {isEmployer ? (
              <Field label="Company name" required>
                <TextInput value={form.companyName} onChange={set("companyName")} />
              </Field>
            ) : null}

            <Field label="Email" required hint="Used to sign in. Must not already exist.">
              <TextInput type="email" value={form.email} onChange={set("email")} />
            </Field>

            <Field label="Phone">
              <TextInput value={form.phone} onChange={set("phone")} placeholder="05X-XXXXXXX" />
            </Field>

            <Field
              label="Password"
              required
              hint="At least 8 characters. Shown once after creating."
            >
              <TextInput value={form.password} onChange={set("password")} />
            </Field>
            <button
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, password: generatePassword() }))}
              className="self-start text-xs font-medium text-sky-600 underline hover:text-sky-800"
            >
              Generate a new password
            </button>

            <label className="flex items-start gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={markOnboarded}
                onChange={(e) => setMarkOnboarded(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                <span className="font-medium text-slate-800">Skip onboarding on first login</span>
                <br />
                They land straight on the dashboard instead of the onboarding wizard. The profile
                still starts empty — fill it in here, or leave this off to have them complete it
                themselves.
              </span>
            </label>
          </>
        )}
      </Modal>
    </>
  );
}
