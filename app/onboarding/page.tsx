"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Building2, UserRound } from "lucide-react";

type OnboardingRole = "employer" | "candidate";

const roleContent = {
  employer: {
    title: "Employer / Recruiter",
    subtitle: "Hire sales talent with a structured workflow.",
    points: [
      "2-step onboarding flow",
      "Define 10 mandatory matching criteria per job",
      "Subscription is required before publishing jobs",
    ],
    nextRoute: "/onboarding/employer/step-2",
    totalSteps: 3,
    Icon: Building2,
  },
  candidate: {
    title: "Candidate (Sales Agent)",
    subtitle: "Get matched with relevant sales opportunities.",
    points: [
      "4-step onboarding flow",
      "Core preferences and salary captured in one step",
      "Professional sales assessment is optional (one-time)",
    ],
    nextRoute: "/onboarding/candidate/step-2",
    totalSteps: 4,
    Icon: UserRound,
  },
} as const;

export default function OnboardingStepOnePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const roleParam = searchParams.get("role");
  const [selectedRole, setSelectedRole] = useState<OnboardingRole>(() => {
    return roleParam === "employer" ? "employer" : "candidate";
  });

  const selectedConfig = useMemo(
    () => roleContent[selectedRole],
    [selectedRole],
  );

  const progressPercent = `${Math.round((1 / selectedConfig.totalSteps) * 100)}%`;

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleContinue = async () => {
    if (saving) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      const roleToSave = selectedRole === "employer" ? "EMPLOYER" : "CANDIDATE";
      const response = await fetch("/api/onboarding/role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: roleToSave }),
      });

      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        router.push("/");
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? "Failed to save role selection.");
        return;
      }

      router.push(selectedConfig.nextRoute);
    } catch {
      setError("Unexpected network error while saving role selection.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FB] text-slate-900">
      <div className="flex min-h-screen flex-col lg:flex-row">
        <section className="flex flex-1 flex-col px-8 py-10 sm:px-14 lg:px-16">
          <div className="flex items-center justify-start">
            <Image
              loading="eager"
              src="/images/logo-black.svg"
              alt="clever."
              width={120}
              height={40}
              className="h-6 w-auto"
            />
          </div>

          <div className="mx-auto mt-16 w-full max-w-[640px] text-center">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-slate-500">
              Step 1 - Account Type
            </p>
            <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">
              Choose your role
            </h1>
            <p className="mx-auto mt-4 max-w-[520px] text-sm leading-7 text-slate-600">
              The selected role controls your onboarding flow, dashboard layout,
              and matching logic across the platform.
            </p>
          </div>

          <div className="mx-auto mt-10 grid w-full max-w-[640px] gap-5">
            {(Object.keys(roleContent) as OnboardingRole[]).map((role) => {
              const config = roleContent[role];
              const active = role === selectedRole;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => setSelectedRole(role)}
                  className={`rounded-2xl border bg-white p-6 text-left shadow-[0_12px_35px_rgba(15,23,42,0.08)] transition cursor-pointer ${active
                    ? "border-[#2146f5] ring-2 ring-[#2146f5]/15"
                    : "border-slate-200 hover:border-slate-300"
                    }`}
                >
                  <div className="flex items-start gap-4">
                    <span
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${active ? "bg-[#E8EEFF] text-[#2146f5]" : "bg-slate-100 text-slate-600"
                        }`}
                    >
                      <config.Icon className="h-5 w-5" />
                    </span>
                    <div className="text-left">
                      <h2 className="text-lg font-semibold text-slate-900">
                        {config.title}
                      </h2>
                      <p className="mt-1 text-sm text-slate-600">{config.subtitle}</p>
                      <ul className="mt-3 space-y-1 text-xs text-slate-600">
                        {config.points.map((point) => (
                          <li key={point}>- {point}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {error ? (
            <div className="mx-auto mt-6 w-full max-w-[640px] rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {error}
            </div>
          ) : null}

          <div className="mx-auto mt-10 flex w-full max-w-[640px] items-center gap-4">
            <button
              type="button"
              onClick={handleContinue}
              disabled={saving}
              className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-10 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer"
            >
              {saving ? "Saving..." : "Continue"}
            </button>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="inline-flex h-11 items-center justify-center rounded-full border border-[#2146f5] px-10 text-sm font-semibold text-[#2146f5] cursor-pointer"
            >
              Back
            </button>
          </div>
        </section>

        <aside className="relative flex min-h-[320px] flex-[0_0_38%] items-start justify-end overflow-hidden bg-gradient-to-b from-[#171a3f] to-[#0c1030] px-10 py-12 text-white lg:sticky lg:top-0 lg:self-start lg:h-screen lg:min-h-0">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(96,106,194,0.45),transparent_55%)]" />
          <div className="pointer-events-none absolute inset-0 opacity-30 bg-[repeating-conic-gradient(from_210deg_at_0%_0%,rgba(255,255,255,0.12)_0deg,rgba(255,255,255,0.12)_6deg,transparent_6deg,transparent_16deg)]" />

          <div className="relative z-10 ml-auto flex w-full max-w-sm flex-col items-end gap-6 text-right">
            {/* <div className="mt-6 w-full">
              <div className="h-[6px] w-full rounded-full bg-white/80">
                <div
                  className="ml-auto h-[6px] rounded-full bg-[#12C7B1] transition-[width]"
                  style={{ width: progressPercent }}
                />
              </div>
            </div>
            <p className="text-sm font-medium text-white/80">
              Step 1 of {selectedConfig.totalSteps}
            </p> */}
            <div className="w-full space-y-2">
              <p className="text-[26px] font-semibold">Define account type</p>
              <p className="text-base text-white/80">
                Candidate flow: 5 steps
                <br />
                Employer flow: 2 steps
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
