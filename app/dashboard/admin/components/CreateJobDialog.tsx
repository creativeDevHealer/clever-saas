"use client";

/**
 * Create a job on an employer's behalf from the admin panel.
 *
 * Deliberately asks for very little: the employer, a title, and the handful of
 * fields worth typing up front. The job is created as a DRAFT and the admin is
 * dropped onto its detail page, which already has the full edit form and the
 * status control — so this dialog does not try to duplicate that.
 */

import { Loader2, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import {
  EMPLOYMENT_SCOPE_OPTIONS,
  JOB_REGION_OPTIONS,
  REQUIRED_EXPERIENCE_OPTIONS,
} from "@/lib/matching-criteria";

import { Button, ErrorBanner, Field, Modal, Select, TextArea, TextInput } from "./ui";

type EmployerOption = {
  employerProfileId: string | null;
  companyName: string | null;
  email: string;
};

const EMPTY = {
  title: "",
  description: "",
  jobRegion: "",
  requiredExperience: "",
  employmentScope: "",
  baseSalary: "",
};

/** Prepends an empty choice; the criteria lists store their slug `value`, as
 *  the job detail page does. */
function toOptions(
  options: ReadonlyArray<{ value: string; label: string }>,
  placeholder: string,
) {
  return [{ value: "", label: placeholder }, ...options.map((o) => ({ value: o.value, label: o.label }))];
}

/** Parses a money field, treating blank and non-numeric input as "not set". */
function toAmount(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : null;
}

export default function CreateJobDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ ...EMPTY });
  const [employerId, setEmployerId] = useState("");
  const [employerQuery, setEmployerQuery] = useState("");
  const [employers, setEmployers] = useState<EmployerOption[]>([]);
  const [loadingEmployers, setLoadingEmployers] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (key: keyof typeof EMPTY) => (value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  // Employer typeahead. Debounced so typing a company name is one request, not
  // one per keystroke; only employers that actually have a profile row can own
  // a job, so rows without one are dropped.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoadingEmployers(true);
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ pageSize: "25" });
        if (employerQuery.trim()) params.set("q", employerQuery.trim());
        const res = await fetch("/api/admin/employers?" + params.toString(), {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const payload = (await res.json()) as { employers?: EmployerOption[] };
        if (cancelled) return;
        setEmployers((payload.employers ?? []).filter((e) => e.employerProfileId));
      } catch {
        if (!cancelled) setEmployers([]);
      } finally {
        if (!cancelled) setLoadingEmployers(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [employerQuery, open]);

  const openDialog = () => {
    setForm({ ...EMPTY });
    setEmployerId("");
    setEmployerQuery("");
    setEmployers([]);
    setError(null);
    setOpen(true);
  };

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employerId,
          title: form.title.trim(),
          description: form.description.trim() || null,
          jobRegion: form.jobRegion || null,
          requiredExperience: form.requiredExperience || null,
          employmentScope: form.employmentScope || null,
          baseSalary: toAmount(form.baseSalary),
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(payload.error ?? "Could not create the job.");
        return;
      }
      setOpen(false);
      // Straight to the detail page: that is where the rest of the fields and
      // the publish control live.
      router.push("/dashboard/admin/jobs/" + payload.id);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const employerOptions = [
    { value: "", label: employers.length ? "Select an employer…" : "No employers found" },
    ...employers.map((e) => ({
      value: e.employerProfileId as string,
      label: (e.companyName || "(no company name)") + " - " + e.email,
    })),
  ];

  return (
    <>
      <Button variant="primary" onClick={openDialog}>
        <Plus className="h-4 w-4" aria-hidden />
        New job
      </Button>

      <Modal
        open={open}
        title="New job"
        description="Created as a draft on the employer's account. Publish it from the job page once the details are right."
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button onClick={() => setOpen(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={submit}
              loading={submitting}
              disabled={!employerId || form.title.trim().length < 2}
            >
              Create draft
            </Button>
          </>
        }
      >
        <ErrorBanner message={error} />

        <Field label="Find employer" hint="Search by company name, contact or email.">
          <TextInput
            value={employerQuery}
            onChange={setEmployerQuery}
            placeholder="Start typing a company name…"
          />
        </Field>

        <Field label="Employer" required>
          <Select value={employerId} onChange={setEmployerId} options={employerOptions} />
        </Field>
        {loadingEmployers ? (
          <p className="flex items-center gap-2 text-xs text-slate-400">
            <Loader2 className="h-3 w-3 animate-spin" aria-hidden />
            Loading employers…
          </p>
        ) : null}

        <Field label="Job title" required>
          <TextInput value={form.title} onChange={set("title")} />
        </Field>

        <Field label="Description">
          <TextArea value={form.description} onChange={set("description")} rows={3} />
        </Field>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Region">
            <Select
              value={form.jobRegion}
              onChange={set("jobRegion")}
              options={toOptions(JOB_REGION_OPTIONS, "Not set")}
            />
          </Field>
          <Field label="Required experience">
            <Select
              value={form.requiredExperience}
              onChange={set("requiredExperience")}
              options={toOptions(REQUIRED_EXPERIENCE_OPTIONS, "Not set")}
            />
          </Field>
          <Field label="Employment scope">
            <Select
              value={form.employmentScope}
              onChange={set("employmentScope")}
              options={toOptions(EMPLOYMENT_SCOPE_OPTIONS, "Not set")}
            />
          </Field>
          <Field label="Base salary (₪)">
            <TextInput type="number" min={0} value={form.baseSalary} onChange={set("baseSalary")} />
          </Field>
        </div>

        <p className="text-xs text-slate-400">
          A job needs all 10 mandatory criteria before it can go live. Fill in the rest on the job
          page after creating it.
        </p>
      </Modal>
    </>
  );
}
