"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Plus } from "lucide-react";

export default function CandidateOnboardingStepFourPage() {
  const router = useRouter();
  const [educationOpen, setEducationOpen] = useState(true);
  const [trainingOpen, setTrainingOpen] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [educationInstitution, setEducationInstitution] = useState("");
  const [educationProgram, setEducationProgram] = useState("");
  const [educationStartYear, setEducationStartYear] = useState("");
  const [educationEndYear, setEducationEndYear] = useState("");
  const [certificationIssuer, setCertificationIssuer] = useState("");
  const [certificationName, setCertificationName] = useState("");
  const [certificationStartYear, setCertificationStartYear] = useState("");
  const [certificationEndYear, setCertificationEndYear] = useState("");

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await fetch("/api/onboarding/candidate", {
          cache: "no-store",
        });
        const payload = (await response.json()) as {
          error?: string;
          candidate?: {
            educationInstitution?: string | null;
            educationProgram?: string | null;
            educationStartYear?: number | null;
            educationEndYear?: number | null;
            certificationIssuer?: string | null;
            certificationName?: string | null;
            certificationStartYear?: number | null;
            certificationEndYear?: number | null;
          };
        };

        if (!active) {
          return;
        }

        if (response.status === 401) {
          router.push("/");
          return;
        }

        if (!response.ok || !payload.candidate) {
          setError(payload.error ?? "Failed to load onboarding data.");
          return;
        }

        const candidate = payload.candidate;
        setEducationInstitution(candidate.educationInstitution ?? "");
        setEducationProgram(candidate.educationProgram ?? "");
        setEducationStartYear(
          candidate.educationStartYear != null ? String(candidate.educationStartYear) : "",
        );
        setEducationEndYear(
          candidate.educationEndYear != null ? String(candidate.educationEndYear) : "",
        );
        setCertificationIssuer(candidate.certificationIssuer ?? "");
        setCertificationName(candidate.certificationName ?? "");
        setCertificationStartYear(
          candidate.certificationStartYear != null
            ? String(candidate.certificationStartYear)
            : "",
        );
        setCertificationEndYear(
          candidate.certificationEndYear != null
            ? String(candidate.certificationEndYear)
            : "",
        );
      } catch {
        if (!active) {
          return;
        }
        setError("Unexpected network error while loading onboarding data.");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadProfile();

    return () => {
      active = false;
    };
  }, [router]);

  const parseOptionalYear = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) {
      return null;
    }

    const parsed = Number(trimmed);
    if (!Number.isInteger(parsed) || parsed < 1900 || parsed > 2100) {
      return null;
    }

    return parsed;
  };

  const handleContinue = async () => {
    if (saving) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      const response = await fetch("/api/onboarding/candidate", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          onboardingStep: 4,
          onboardingCompleted: true,
          educationInstitution: educationInstitution || null,
          educationProgram: educationProgram || null,
          educationStartYear: parseOptionalYear(educationStartYear),
          educationEndYear: parseOptionalYear(educationEndYear),
          certificationIssuer: certificationIssuer || null,
          certificationName: certificationName || null,
          certificationStartYear: parseOptionalYear(certificationStartYear),
          certificationEndYear: parseOptionalYear(certificationEndYear),
        }),
      });

      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        router.push("/");
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? "Failed to complete onboarding.");
        return;
      }

      router.push("/dashboard/candidate");
    } catch {
      setError("Unexpected network error while saving step 4.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FB] text-slate-900">
      <div className="flex min-h-screen flex-col lg:flex-row">
        <section className="flex flex-1 flex-col px-8 py-10 sm:px-14 lg:px-16">
          <div className="flex items-center justify-start">
            <span className="text-[28px] font-semibold tracking-tight text-[#0b133a]" dir="ltr">
              clever<span className="text-[#2146f5]">.</span>
            </span>
          </div>

          <div className="mx-auto mt-12 w-full max-w-[700px] text-left">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-slate-500">
              Step 4 - Optional Enrichment
            </p>
            <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">
              Education and certifications
            </h1>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              Add optional records to improve profile quality. Your mandatory
              matching criteria are already captured from step 2.
            </p>
          </div>

          {error ? (
            <div className="mx-auto mt-6 w-full max-w-[700px] rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {error}
            </div>
          ) : null}

          <div className="mx-auto mt-8 w-full max-w-[700px] space-y-8">
            <div className="rounded-2xl border border-slate-200 bg-white">
              <button
                type="button"
                onClick={() => setEducationOpen((prev) => !prev)}
                className="flex w-full items-center justify-between px-5 py-4 text-sm font-semibold text-slate-900"
              >
                <span className="inline-flex items-center gap-2">
                  <Plus className="h-4 w-4" />
                  Add education
                </span>
                <ChevronDown
                  className={`h-4 w-4 transition ${educationOpen ? "rotate-180" : ""}`}
                />
              </button>
              {educationOpen ? (
                <div className="border-t border-slate-100 px-5 py-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-sm font-medium text-slate-700">
                      Institution
                      <input
                        value={educationInstitution}
                        onChange={(event) => setEducationInstitution(event.target.value)}
                        className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none"
                      />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      Degree / Program
                      <input
                        value={educationProgram}
                        onChange={(event) => setEducationProgram(event.target.value)}
                        className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none"
                      />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      Start year
                      <input
                        inputMode="numeric"
                        value={educationStartYear}
                        onChange={(event) => setEducationStartYear(event.target.value)}
                        className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none"
                      />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      End year
                      <input
                        inputMode="numeric"
                        value={educationEndYear}
                        onChange={(event) => setEducationEndYear(event.target.value)}
                        className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none"
                      />
                    </label>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white">
              <button
                type="button"
                onClick={() => setTrainingOpen((prev) => !prev)}
                className="flex w-full items-center justify-between px-5 py-4 text-sm font-semibold text-slate-900"
              >
                <span className="inline-flex items-center gap-2">
                  <Plus className="h-4 w-4" />
                  Add certification / training
                </span>
                <ChevronDown
                  className={`h-4 w-4 transition ${trainingOpen ? "rotate-180" : ""}`}
                />
              </button>
              {trainingOpen ? (
                <div className="border-t border-slate-100 px-5 py-5">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-sm font-medium text-slate-700">
                      Issuing organization
                      <input
                        value={certificationIssuer}
                        onChange={(event) => setCertificationIssuer(event.target.value)}
                        className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none"
                      />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      Certification name
                      <input
                        value={certificationName}
                        onChange={(event) => setCertificationName(event.target.value)}
                        className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none"
                      />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      Start year
                      <input
                        inputMode="numeric"
                        value={certificationStartYear}
                        onChange={(event) => setCertificationStartYear(event.target.value)}
                        className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none"
                      />
                    </label>
                    <label className="text-sm font-medium text-slate-700">
                      End year
                      <input
                        inputMode="numeric"
                        value={certificationEndYear}
                        onChange={(event) => setCertificationEndYear(event.target.value)}
                        className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none"
                      />
                    </label>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="rounded-2xl border border-[#2146f5]/20 bg-[#F3F6FF] p-5 text-sm text-slate-700">
              <p className="font-semibold text-slate-900">Final review</p>
              <ul className="mt-2 space-y-1">
                <li>- Mandatory 10 criteria completed in step 2</li>
                <li>- Optional assessment can remain incomplete</li>
                <li>- You can edit profile fields later from dashboard</li>
              </ul>
            </div>
          </div>

          <div className="mx-auto mt-10 flex w-full max-w-[700px] items-center gap-4">
            <button
              type="button"
              onClick={handleContinue}
              disabled={saving || loading}
              className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-10 text-sm font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
            >
              {saving ? "Saving..." : "Continue to dashboard"}
            </button>
            <button
              type="button"
              onClick={() => router.push("/onboarding/candidate/step-3")}
              className="inline-flex h-11 items-center justify-center rounded-full border border-[#2146f5] px-10 text-sm font-semibold text-[#2146f5] cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
            >
              Back
            </button>
          </div>
        </section>

        <aside className="relative flex min-h-[320px] flex-[0_0_38%] items-start justify-end overflow-hidden bg-gradient-to-b from-[#171a3f] to-[#0c1030] px-10 py-12 text-white lg:sticky lg:top-0 lg:self-start lg:h-screen lg:min-h-0">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(96,106,194,0.45),transparent_55%)]" />
          <div className="pointer-events-none absolute inset-0 opacity-30 bg-[repeating-conic-gradient(from_210deg_at_0%_0%,rgba(255,255,255,0.12)_0deg,rgba(255,255,255,0.12)_6deg,transparent_6deg,transparent_16deg)]" />
          <div className="relative z-10 ml-auto flex w-full max-w-sm flex-col items-end gap-6 text-right">
            <div className="mt-6 w-full">
              <div className="h-[6px] w-full rounded-full bg-white/80">
                <div className="ml-auto h-[6px] w-full rounded-full bg-[#12C7B1]" />
              </div>
            </div>
            <p className="text-sm font-medium text-white/80">Step 4 of 4</p>
            <div className="w-full space-y-2">
              <p className="text-[26px] font-semibold">Optional records</p>
              <p className="text-sm text-white/80">
                Finalize profile and continue to candidate dashboard.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
