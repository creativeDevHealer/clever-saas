"use client";

import Image from 'next/image';
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { FileUp, Shield } from "lucide-react";

type UploadKind = "resume" | "cover" | "other";
type UploadState = Record<UploadKind, File | null>;

const uploadCards: Array<{ id: keyof UploadState; title: string; hint: string }> = [
  { id: "resume", title: "Resume", hint: "PDF, DOCX" },
  { id: "cover", title: "Cover note", hint: "Optional" },
  { id: "other", title: "Other file", hint: "Certification or reference" },
];

function fileLabelFromUrl(value: string) {
  if (!value) return "";
  if (!value.includes("/")) return value;
  try {
    const decoded = decodeURIComponent(value);
    return decoded.split("/").pop() ?? value;
  } catch {
    return value.split("/").pop() ?? value;
  }
}

export default function CandidateOnboardingStepFivePage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const [uploadingKind, setUploadingKind] = useState<UploadKind | null>(null);
  const [error, setError] = useState("");
  const [about, setAbout] = useState("");
  const [achievements, setAchievements] = useState("");
  const [uploads, setUploads] = useState<UploadState>({
    resume: null,
    cover: null,
    other: null,
  });
  const [existingUploadUrls, setExistingUploadUrls] = useState<Record<UploadKind, string>>({
    resume: "",
    cover: "",
    other: "",
  });
  const [hideCurrentEmployer, setHideCurrentEmployer] = useState(false);
  const [assessmentCompleted, setAssessmentCompleted] = useState(false);
  const [introVideoUrl, setIntroVideoUrl] = useState("");
  const [salesCallRecordingUrl, setSalesCallRecordingUrl] = useState("");

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      setLoading(true);
      setError("");
      try {
        const response = await fetch("/api/onboarding/candidate", { cache: "no-store" });
        const payload = (await response.json()) as {
          error?: string;
          candidate?: {
            about?: string | null;
            achievements?: string | null;
            hideCurrentEmployer?: boolean;
            resumeUrl?: string | null;
            coverLetterUrl?: string | null;
            introVideoUrl?: string | null;
            salesCallRecordingUrl?: string | null;
            otherFileUrl?: string | null;
          };
        };
        if (!active) return;
        if (response.status === 401) {
          router.push("/");
          return;
        }
        if (!response.ok || !payload.candidate) {
          setError(payload.error ?? "Failed to load onboarding data.");
          return;
        }
        const c = payload.candidate;
        setAbout(c.about ?? "");
        setAchievements(c.achievements ?? "");
        setHideCurrentEmployer(Boolean(c.hideCurrentEmployer));
        setIntroVideoUrl(c.introVideoUrl ?? "");
        setSalesCallRecordingUrl(c.salesCallRecordingUrl ?? "");
        setExistingUploadUrls({
          resume: c.resumeUrl ?? "",
          cover: c.coverLetterUrl ?? "",
          other: c.otherFileUrl ?? "",
        });
      } catch {
        if (active) setError("Unexpected network error while loading onboarding data.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadProfile();
    return () => { active = false; };
  }, [router]);

  const uploadSelectedFile = async (kind: UploadKind, file: File) => {
    setUploadingKind(kind);
    const formData = new FormData();
    formData.set("kind", kind);
    formData.set("file", file);
    const response = await fetch("/api/uploads/candidate", { method: "POST", body: formData });
    const payload = (await response.json()) as { error?: string; url?: string };
    if (response.status === 401) {
      router.push("/");
      throw new Error("Unauthorized");
    }
    if (!response.ok || !payload.url) {
      throw new Error(payload.error ?? `Failed to upload ${kind}.`);
    }
    return payload.url;
  };

  const canContinue =
    about.trim().length > 0 &&
    achievements.trim().length > 0;

  const handleContinue = async () => {
    if (saving || !canContinue) return;
    setSaving(true);
    setError("");
    try {
      const uploadedUrls: Record<UploadKind, string> = {
        resume: existingUploadUrls.resume,
        cover: existingUploadUrls.cover,
        other: existingUploadUrls.other,
      };
      for (const kind of Object.keys(uploads) as UploadKind[]) {
        const file = uploads[kind];
        if (file) uploadedUrls[kind] = await uploadSelectedFile(kind, file);
      }
      const response = await fetch("/api/onboarding/candidate", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          onboardingStep: 5,
          onboardingCompleted: true,
          about: about || null,
          achievements: achievements || null,
          hideCurrentEmployer,
          resumeUrl: uploadedUrls.resume || null,
          coverLetterUrl: uploadedUrls.cover || null,
          introVideoUrl: introVideoUrl.trim() || null,
          salesCallRecordingUrl: salesCallRecordingUrl.trim() || null,
          otherFileUrl: uploadedUrls.other || null,
        }),
      });
      const payload = (await response.json()) as {
        error?: string;
        candidate?: { resumeUrl?: string | null; coverLetterUrl?: string | null; otherFileUrl?: string | null };
      };
      if (response.status === 401) {
        router.push("/");
        return;
      }
      if (!response.ok) {
        setError(payload.error ?? "Failed to save step 5.");
        return;
      }
      setExistingUploadUrls({
        resume: payload.candidate?.resumeUrl ?? "",
        cover: payload.candidate?.coverLetterUrl ?? "",
        other: payload.candidate?.otherFileUrl ?? "",
      });
      router.push("/dashboard/candidate");
    } catch {
      setError("Unexpected network error while saving step 5.");
    } finally {
      setUploadingKind(null);
      setSaving(false);
    }
  };

  const handleSkip = async () => {
    if (skipping || saving) return;
    setSkipping(true);
    setError("");
    try {
      const response = await fetch("/api/onboarding/candidate", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          onboardingStep: 5,
          onboardingCompleted: true,
        }),
      });
      if (response.status === 401) {
        router.push("/");
        return;
      }
      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        setError(payload.error ?? "Failed to complete onboarding.");
        return;
      }
      router.push("/dashboard/candidate");
    } catch {
      setError("Unexpected network error.");
    } finally {
      setSkipping(false);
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
          <div className="mx-auto mt-8 w-full max-w-[700px]">
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-medium text-slate-600">Step 5 of 5</p>
              <p className="text-sm font-medium text-slate-500">Last step</p>
            </div>
            <div className="mt-2 h-[6px] w-full rounded-full bg-slate-200">
              <div className="h-[6px] rounded-full bg-[#12C7B1] transition-[width]" style={{ width: "100%" }} />
            </div>
          </div>
          <div className="mx-auto mt-8 w-full max-w-[700px] text-left">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-slate-500">
              Step 5 - Professional Profile (Optional)
            </p>
            <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">
              Add profile depth and assessment
            </h1>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              This step is optional but recommended. It improves visibility and
              helps employers understand your sales profile better.
            </p>
          </div>
          {error ? (
            <div className="mx-auto mt-6 w-full max-w-[700px] rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {error}
            </div>
          ) : null}
          <div className="mx-auto mt-8 grid w-full max-w-[700px] gap-5">
            <label className="text-sm font-medium text-slate-700">
              About me
              <textarea
                rows={4}
                placeholder="Describe your sales background and strengths..."
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                className="mt-2 min-h-[120px] w-full rounded-2xl bg-[#EFF3F8] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Key achievements
              <textarea
                rows={4}
                placeholder="Quota achievements, win rates, or deal sizes..."
                value={achievements}
                onChange={(e) => setAchievements(e.target.value)}
                className="mt-2 min-h-[120px] w-full rounded-2xl bg-[#EFF3F8] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              />
            </label>
            {/* <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <label className="flex cursor-pointer items-start gap-3 text-left">
                <input
                  type="checkbox"
                  checked={hideCurrentEmployer}
                  onChange={(e) => setHideCurrentEmployer(e.target.checked)}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-[#2146f5] focus:ring-[#2146f5]"
                />
                <div>
                  <div className="text-sm font-semibold text-slate-900">Privacy mode for current employer</div>
                  <p className="mt-1 text-xs leading-6 text-slate-600">
                    Hide current employer name and limit personal exposure while
                    keeping your relevant professional experience visible.
                  </p>
                </div>
              </label>
            </div> */}
            <div>
              <div className="text-sm font-medium text-slate-700">Uploads</div>
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                {uploadCards.map((card) => {
                  const uploaded = Boolean(uploads[card.id] || existingUploadUrls[card.id]);
                  return (
                    <label
                      key={card.id}
                      htmlFor={`upload-${card.id}`}
                      className={`cursor-pointer rounded-2xl border p-4 text-center transition ${uploaded
                        ? "border-[#2146f5] bg-white shadow-[0_10px_24px_rgba(33,70,245,0.14)]"
                        : "border-slate-200 bg-[#EFF3F8] hover:border-slate-300"
                        }`}
                    >
                      <input
                        id={`upload-${card.id}`}
                        type="file"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0] ?? null;
                          setUploads((prev) => ({ ...prev, [card.id]: file }));
                        }}
                      />
                      <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#2146f5]">
                        <FileUp className="h-5 w-5" />
                      </span>
                      <p className="mt-3 text-sm font-semibold text-slate-900">{card.title}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {uploads[card.id]?.name || fileLabelFromUrl(existingUploadUrls[card.id]) || card.hint}
                      </p>
                      {uploadingKind === card.id ? (
                        <p className="mt-1 text-[11px] font-semibold text-[#2146f5]">Uploading...</p>
                      ) : null}
                      {existingUploadUrls[card.id] ? (
                        <p className="mt-1 text-[11px] text-emerald-600">Uploaded</p>
                      ) : null}
                    </label>
                  );
                })}
              </div>
            </div>
            {/* <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">Direct impression (optional)</h2>
              <p className="mt-1 text-sm text-slate-600">
                Share intro video and/or sales call recording to showcase your communication skills.
              </p>
              <div className="mt-4 grid gap-4">
                <label className="text-sm font-medium text-slate-700">
                  Intro video URL
                  <input
                    type="url"
                    value={introVideoUrl}
                    onChange={(e) => setIntroVideoUrl(e.target.value)}
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
                    placeholder="https://..."
                  />
                </label>
                <label className="text-sm font-medium text-slate-700">
                  Sales call recording URL
                  <input
                    type="url"
                    value={salesCallRecordingUrl}
                    onChange={(e) => setSalesCallRecordingUrl(e.target.value)}
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
                    placeholder="https://..."
                  />
                </label>
              </div>
            </div> */}
            {/* <div className="rounded-2xl border border-[#2146f5]/20 bg-[#F3F6FF] p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E3EAFF] text-[#2146f5]">
                  <Shield className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Professional Sales Assessment</h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Optional assessment with 15 questions. It can be completed once and scored immediately.
                  </p>
                  <button
                    type="button"
                    onClick={() => router.push("/onboarding/candidate/assessment")}
                    className="mt-3 inline-flex rounded-full border border-[#2146f5] bg-white px-4 py-2 text-xs font-semibold text-[#2146f5]"
                  >
                    {assessmentCompleted ? "View completed assessment" : "Start assessment"}
                  </button>
                </div>
              </div>
            </div> */}
          </div>
          <div className="mx-auto mt-10 flex w-full max-w-[700px] flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={handleContinue}
              disabled={!canContinue || saving || skipping || loading || Boolean(uploadingKind)}
              className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-10 text-sm font-semibold text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
            >
              {saving ? "Saving..." : "Continue"}
            </button>
            <button
              type="button"
              onClick={() => router.push("/onboarding/candidate/step-4")}
              disabled={saving || skipping}
              className="inline-flex h-11 items-center justify-center rounded-full border border-[#2146f5] px-10 text-sm font-semibold text-[#2146f5] cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleSkip}
              disabled={saving || skipping || loading || Boolean(uploadingKind)}
              className="inline-flex h-11 items-center justify-center rounded-full border border-slate-300 px-10 text-sm font-semibold text-slate-600 cursor-pointer hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {skipping ? "Skipping ..." : "Skip"}
            </button>
          </div>
        </section>
        <aside className="relative flex min-h-[320px] flex-[0_0_38%] items-start justify-end overflow-hidden bg-gradient-to-b from-[#171a3f] to-[#0c1030] px-10 py-12 text-white lg:sticky lg:top-0 lg:self-start lg:h-screen lg:min-h-0">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(96,106,194,0.45),transparent_55%)]" />
          <div className="pointer-events-none absolute inset-0 opacity-30 bg-[repeating-conic-gradient(from_210deg_at_0%_0%,rgba(255,255,255,0.12)_0deg,rgba(255,255,255,0.12)_6deg,transparent_6deg,transparent_16deg)]" />
          <div className="relative z-10 ml-auto flex w-full max-w-sm flex-col items-end gap-6 text-right">
            <div className="w-full space-y-2">
              <p className="text-[26px] font-semibold">Profile and assessment</p>
              <p className="text-sm text-white/80">
                Optional profile enrichment and one-time assessment.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
