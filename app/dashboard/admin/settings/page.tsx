"use client";

/**
 * System settings and templates (PRD §10).
 *
 * Every value here changes live platform behaviour without a deployment,
 * so each field states its default and each section saves independently —
 * an admin adjusting the matching threshold shouldn't have to re-submit
 * the notification schedule alongside it.
 */

import { Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import {
  Button,
  DetailCard,
  EmptyState,
  ErrorBanner,
  Field,
  Modal,
  PageHeader,
  Select,
  StatusBadge,
  Tabs,
  Td,
  TextArea,
  TextInput,
  Th,
  formatDateTime,
} from "../components/ui";

type Settings = {
  matchDisplayThreshold: number | null;
  highMatchAlertThreshold: number;
  salaryTolerancePercent: number;
  dailyDigestHour: number;
  jobExpiryAlertDays: number[];
  matchingNotificationThreshold: number;
  profileNudgeDelayHours: number;
  candidateDbPaid: boolean;
  dbPricingSwitchAt: string | null;
  dbSwitchBroadcastDaysBefore: number;
};

type TemplateRow = {
  key: string;
  channel: "EMAIL" | "WHATSAPP" | "IN_APP";
  label: string;
  context: string;
  variables: Array<{ name: string; description: string }>;
  readOnly: boolean;
  customised: boolean;
  enabled: boolean;
  subject: string | null;
  body: string | null;
  updatedAt: string | null;
  updatedByName: string | null;
};

/* ------------------------------- Settings -------------------------------- */

function SettingsTab() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  // Held as strings so a half-typed number doesn't fight the input.
  const [form, setForm] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/settings", { cache: "no-store" });
      if (!res.ok) throw new Error("failed");
      const data = await res.json();
      setSettings(data.settings);
      setForm({
        matchDisplayThreshold: data.settings.matchDisplayThreshold?.toString() ?? "",
        highMatchAlertThreshold: String(data.settings.highMatchAlertThreshold),
        salaryTolerancePercent: String(data.settings.salaryTolerancePercent),
        dailyDigestHour: String(data.settings.dailyDigestHour),
        jobExpiryAlertDays: data.settings.jobExpiryAlertDays.join(", "),
        matchingNotificationThreshold: String(data.settings.matchingNotificationThreshold),
        profileNudgeDelayHours: String(data.settings.profileNudgeDelayHours),
        candidateDbPaid: data.settings.candidateDbPaid ? "yes" : "no",
        dbSwitchBroadcastDaysBefore: String(data.settings.dbSwitchBroadcastDaysBefore),
      });
      setError(null);
    } catch {
      setError("Could not load settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const set = (key: string, value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  const save = async (section: string, payload: Record<string, unknown>) => {
    setSaving(section);
    setError(null);
    setSaved(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Could not save these settings.");
        return;
      }
      setSaved(section);
      await load();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setSaving(null);
    }
  };

  if (loading && !settings) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
      </div>
    );
  }

  if (!settings) return <ErrorBanner message={error ?? "No settings available."} />;

  const num = (key: string) => Number(form[key]);

  return (
    <div className="space-y-4">
      <ErrorBanner message={error} />

      <DetailCard
        title="Matching"
        actions={
          <Button
            variant="primary"
            loading={saving === "matching"}
            onClick={() =>
              save("matching", {
                matchDisplayThreshold:
                  form.matchDisplayThreshold === "" ? null : num("matchDisplayThreshold"),
                highMatchAlertThreshold: num("highMatchAlertThreshold"),
                salaryTolerancePercent: num("salaryTolerancePercent"),
              })
            }
          >
            {saved === "matching" ? "Saved" : "Save"}
          </Button>
        }
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Display threshold (%)" hint="Leave blank to show all matches.">
            <TextInput
              type="number"
              min={0}
              max={100}
              value={form.matchDisplayThreshold ?? ""}
              onChange={(v) => set("matchDisplayThreshold", v)}
            />
          </Field>
          <Field label="High match alert threshold (%)" hint="Default 70.">
            <TextInput
              type="number"
              min={0}
              max={100}
              value={form.highMatchAlertThreshold ?? ""}
              onChange={(v) => set("highMatchAlertThreshold", v)}
            />
          </Field>
          <Field label="Salary tolerance (%)" hint="Default 20.">
            <TextInput
              type="number"
              min={0}
              max={100}
              value={form.salaryTolerancePercent ?? ""}
              onChange={(v) => set("salaryTolerancePercent", v)}
            />
          </Field>
        </div>
      </DetailCard>

      <DetailCard
        title="Notifications"
        actions={
          <Button
            variant="primary"
            loading={saving === "notifications"}
            onClick={() =>
              save("notifications", {
                dailyDigestHour: num("dailyDigestHour"),
                jobExpiryAlertDays: (form.jobExpiryAlertDays ?? "")
                  .split(",")
                  .map((s) => Number(s.trim()))
                  .filter((n) => Number.isInteger(n) && n >= 0),
                matchingNotificationThreshold: num("matchingNotificationThreshold"),
                profileNudgeDelayHours: num("profileNudgeDelayHours"),
              })
            }
          >
            {saved === "notifications" ? "Saved" : "Save"}
          </Button>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Daily digest hour" hint="0–23, in each user's local time. Default 8.">
            <TextInput
              type="number"
              min={0}
              max={23}
              value={form.dailyDigestHour ?? ""}
              onChange={(v) => set("dailyDigestHour", v)}
            />
          </Field>
          <Field
            label="Job expiry alerts (days before)"
            hint="Comma-separated. Default 3, 1."
          >
            <TextInput
              value={form.jobExpiryAlertDays ?? ""}
              onChange={(v) => set("jobExpiryAlertDays", v)}
            />
          </Field>
          <Field label="Matching notification threshold (%)" hint="Default 70.">
            <TextInput
              type="number"
              min={0}
              max={100}
              value={form.matchingNotificationThreshold ?? ""}
              onChange={(v) => set("matchingNotificationThreshold", v)}
            />
          </Field>
          <Field
            label="Profile reminder delay (hours)"
            hint="After onboarding. Default 24."
          >
            <TextInput
              type="number"
              min={1}
              max={720}
              value={form.profileNudgeDelayHours ?? ""}
              onChange={(v) => set("profileNudgeDelayHours", v)}
            />
          </Field>
        </div>
      </DetailCard>

      <DetailCard
        title="Candidate database"
        actions={
          <Button
            variant="primary"
            loading={saving === "database"}
            onClick={() =>
              save("database", {
                candidateDbPaid: form.candidateDbPaid === "yes",
                dbSwitchBroadcastDaysBefore: num("dbSwitchBroadcastDaysBefore"),
              })
            }
          >
            {saved === "database" ? "Saved" : "Save"}
          </Button>
        }
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Database is currently" hint="Switches employers onto the paid database.">
            <Select
              value={form.candidateDbPaid ?? "no"}
              onChange={(v) => set("candidateDbPaid", v)}
              options={[
                { value: "no", label: "Free" },
                { value: "yes", label: "Paid" },
              ]}
            />
          </Field>
          <Field label="Announce switch (days before)" hint="Default 2.">
            <TextInput
              type="number"
              min={0}
              max={60}
              value={form.dbSwitchBroadcastDaysBefore ?? ""}
              onChange={(v) => set("dbSwitchBroadcastDaysBefore", v)}
            />
          </Field>
          <Field label="Scheduled switch date" hint="Set on the pricing-switch screen.">
            <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
              {settings.dbPricingSwitchAt
                ? formatDateTime(settings.dbPricingSwitchAt)
                : "Not scheduled"}
            </p>
          </Field>
        </div>
      </DetailCard>
    </div>
  );
}

/* ------------------------------- Templates ------------------------------- */

function TemplatesTab() {
  const [rows, setRows] = useState<TemplateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<TemplateRow | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/templates", { cache: "no-store" });
      if (!res.ok) throw new Error("failed");
      const data = await res.json();
      setRows(data.templates);
      setError(null);
    } catch {
      setError("Could not load templates.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-4">
      <ErrorBanner message={error} />
      <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
        Templates that haven&rsquo;t been customised send the built-in copy. Editing one creates an
        override; reverting it restores the original. WhatsApp templates are approved by Meta and
        are shown here for reference only.
      </p>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState message="No templates registered." />
        ) : (
          <table className="min-w-full divide-y divide-slate-100">
            <thead className="bg-slate-50">
              <tr>
                <Th>Template</Th>
                <Th>Channel</Th>
                <Th>When it fires</Th>
                <Th>State</Th>
                <Th>Last edited</Th>
                <Th />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((t) => (
                <tr key={`${t.key}-${t.channel}`} className="align-top transition hover:bg-slate-50">
                  <Td className="font-medium text-slate-900">{t.label}</Td>
                  <Td>{t.channel}</Td>
                  <Td className="max-w-sm whitespace-normal text-slate-600">{t.context}</Td>
                  <Td>
                    <StatusBadge
                      value={t.readOnly ? "READ ONLY" : t.customised ? "CUSTOM" : "DEFAULT"}
                    />
                  </Td>
                  <Td>
                    {t.updatedAt ? (
                      <>
                        {formatDateTime(t.updatedAt)}
                        <span className="ml-1 text-xs text-slate-400">{t.updatedByName}</span>
                      </>
                    ) : (
                      "-"
                    )}
                  </Td>
                  <Td>
                    {t.readOnly ? null : (
                      <button
                        type="button"
                        onClick={() => setEditing(t)}
                        className="text-xs font-semibold text-slate-700 hover:underline"
                      >
                        Edit
                      </button>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {editing ? (
        <TemplateEditor
          template={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      ) : null}
    </div>
  );
}

function TemplateEditor({
  template,
  onClose,
  onSaved,
}: {
  template: TemplateRow;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [subject, setSubject] = useState(template.subject ?? "");
  const [body, setBody] = useState(template.body ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const url = `/api/admin/templates/${encodeURIComponent(template.key)}?channel=${template.channel}`;

  const save = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject: subject.trim() || null, body }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Could not save this template.");
        return;
      }
      onSaved();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setSubmitting(false);
    }
  };

  const revert = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(url, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "Could not revert this template.");
        return;
      }
      onSaved();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      title={template.label}
      description={template.context}
      onClose={onClose}
      footer={
        <>
          {template.customised ? (
            <Button variant="danger" onClick={revert} disabled={submitting}>
              Revert to built-in
            </Button>
          ) : null}
          <Button onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={save}
            loading={submitting}
            disabled={body.trim().length === 0}
          >
            Save override
          </Button>
        </>
      }
    >
      <ErrorBanner message={error} />
      {template.channel === "EMAIL" ? (
        <Field label="Subject">
          <TextInput value={subject} onChange={setSubject} />
        </Field>
      ) : null}
      <Field label="Body" required>
        <TextArea value={body} onChange={setBody} rows={10} />
      </Field>
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
        <p className="text-xs font-semibold text-slate-600">Available placeholders</p>
        <ul className="mt-1 space-y-0.5">
          {template.variables.map((v) => (
            <li key={v.name} className="text-xs text-slate-500">
              <code className="rounded bg-white px-1 font-mono text-slate-700">
                {`{{${v.name}}}`}
              </code>{" "}
              - {v.description}
            </li>
          ))}
        </ul>
      </div>
    </Modal>
  );
}

export default function AdminSettingsPage() {
  const [tab, setTab] = useState<"settings" | "templates">("settings");

  return (
    <div>
      <PageHeader
        title="System settings"
        subtitle="Values that change platform behaviour without a deployment"
      />
      <div className="space-y-4 p-6">
        <Tabs
          value={tab}
          onChange={setTab}
          options={[
            { value: "settings", label: "Settings" },
            { value: "templates", label: "Templates" },
          ]}
        />
        {tab === "settings" ? <SettingsTab /> : <TemplatesTab />}
      </div>
    </div>
  );
}
