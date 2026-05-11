"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { DocumentUpload } from "@/lib/iconsax";
import { Loader2 } from "lucide-react";

import { useOnboardingFiles } from "@/app/onboarding/components/OnboardingFilesContext";
import {
  buildCandidateOnboardingPatchBody,
  clearCandidateDraft,
  clearSignupDraft,
  defaultCandidateDraft,
  mergeCandidateDraft,
  postPendingOnboardingRoleForRoute,
  readCandidateDraft,
} from "@/lib/onboarding-draft";

type UploadKind = "resume" | "salesCallRecording" | "introVideo";
type UploadState = Record<UploadKind, File | null>;

const UPLOAD_ACCEPT: Record<UploadKind, string> = {
  resume: ".pdf,.doc,.docx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain",
  salesCallRecording: "audio/*,video/mp4,video/quicktime,video/webm",
  introVideo: "video/mp4,video/quicktime,video/webm,video/ogg,video/x-msvideo",
};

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

export default function CandidateOnboardingStepFourPage() {
  const t = useTranslations("onboarding");
  const router = useRouter();
  const { candidateProfilePictureFile, clearOnboardingFiles } = useOnboardingFiles();
  const [saving, setSaving] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const [uploadingKind, setUploadingKind] = useState<UploadKind | null>(null);
  const [error, setError] = useState("");
  const [navigating, startNavigating] = useTransition();

  // Read the draft once at first render so the form is populated on the
  // initial paint instead of flashing empty → filled after a useEffect.
  const [initialDraft] = useState(() => readCandidateDraft());

  const [about, setAbout] = useState(() => initialDraft?.about ?? "");
  const [achievements, setAchievements] = useState(() => initialDraft?.achievements ?? "");
  const [uploads, setUploads] = useState<UploadState>({
    resume: null,
    salesCallRecording: null,
    introVideo: null,
  });
  const [existingUploadUrls, setExistingUploadUrls] = useState<Record<UploadKind, string>>(() => ({
    resume: initialDraft?.existingResumeUrl ?? "",
    salesCallRecording: initialDraft?.salesCallRecordingUrl ?? "",
    introVideo: initialDraft?.introVideoUrl ?? "",
  }));
  const [hideCurrentEmployer, setHideCurrentEmployer] = useState(
    () => Boolean(initialDraft?.currentEmployerAnonymous),
  );

  const uploadCards = useMemo(
    () =>
      [
        { id: "resume" as const, title: t("candidateStep4.uploadResume"), hint: t("candidateStep4.uploadResumeHint") },
        { id: "salesCallRecording" as const, title: t("candidateStep4.uploadCover"), hint: t("candidateStep4.uploadCoverHint") },
        { id: "introVideo" as const, title: t("candidateStep4.uploadOther"), hint: t("candidateStep4.uploadOtherHint") },
      ] as const,
    [t],
  );

  useEffect(() => {
    router.prefetch("/dashboard/candidate");
    router.prefetch("/onboarding/candidate/step-3");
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
      throw new Error(t("common.unauthorized"));
    }
    if (!response.ok || !payload.url) {
      throw new Error(payload.error ?? t("common.errorSave"));
    }
    return payload.url;
  };

  // Step 4 is the "optional profile enrichment" step — every field on this
  // page is optional, so Continue must always be available regardless of
  // whether the candidate filled bio/achievements or attached any files.
  const canContinue = true;

  const handleContinue = async () => {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      mergeCandidateDraft({
        about,
        achievements,
        currentEmployerAnonymous: hideCurrentEmployer,
        introVideoUrl: existingUploadUrls.introVideo,
        salesCallRecordingUrl: existingUploadUrls.salesCallRecording,
        existingResumeUrl: existingUploadUrls.resume,
      });
      const merged = readCandidateDraft() ?? defaultCandidateDraft();

      const roleRes = await postPendingOnboardingRoleForRoute("candidate");
      if (!roleRes.ok) {
        if (roleRes.error === "mismatch") {
          router.replace("/onboarding/employer/step-2");
          return;
        }
        if (roleRes.error === "unauthorized") {
          router.push("/");
          return;
        }
        setError(t("common.errorSaveRole"));
        return;
      }

      let profilePictureUrlFinal = merged.profilePictureUrl;
      if (profilePictureUrlFinal.startsWith("blob:")) {
        profilePictureUrlFinal = "";
      }
      if (candidateProfilePictureFile) {
        const formData = new FormData();
        formData.append("file", candidateProfilePictureFile);
        formData.append("type", "profile-picture");
        const picRes = await fetch("/api/uploads/profile-picture", {
          method: "POST",
          body: formData,
        });
        if (picRes.status === 401) {
          router.push("/");
          return;
        }
        if (!picRes.ok) {
          setError(t("common.toastPhotoFail"));
          return;
        }
        const picData = (await picRes.json()) as { url: string };
        profilePictureUrlFinal = picData.url;
      }

      const mergedForPatch = { ...merged, profilePictureUrl: profilePictureUrlFinal };

      const uploadedUrls: Record<UploadKind, string> = {
        resume: existingUploadUrls.resume,
        salesCallRecording: existingUploadUrls.salesCallRecording,
        introVideo: existingUploadUrls.introVideo,
      };
      for (const kind of Object.keys(uploads) as UploadKind[]) {
        const file = uploads[kind];
        if (file) uploadedUrls[kind] = await uploadSelectedFile(kind, file);
      }

      const response = await fetch("/api/onboarding/candidate", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          buildCandidateOnboardingPatchBody(mergedForPatch, {
            currentEmployerAnonymous: hideCurrentEmployer,
            resumeUrl: uploadedUrls.resume || null,
            introVideoUrl: uploadedUrls.introVideo || null,
            salesCallRecordingUrl: uploadedUrls.salesCallRecording || null,
          }),
        ),
      });
      const payload = (await response.json()) as {
        error?: string;
        candidate?: {
          resumeUrl?: string | null;
          introVideoUrl?: string | null;
          salesCallRecordingUrl?: string | null;
        };
      };
      if (response.status === 401) {
        router.push("/");
        return;
      }
      if (!response.ok) {
        setError(payload.error ?? t("common.errorSaveStep4"));
        return;
      }
      setExistingUploadUrls({
        resume: payload.candidate?.resumeUrl ?? "",
        salesCallRecording: payload.candidate?.salesCallRecordingUrl ?? "",
        introVideo: payload.candidate?.introVideoUrl ?? "",
      });
      clearCandidateDraft();
      clearSignupDraft();
      clearOnboardingFiles();
      // Full-page navigation (not router.push) — Next 16's soft-navigation
      // router caches the prefetched RSC payload and can get stuck in a
      // redirect loop when the dashboard's session check sees data that
      // disagrees with what the router fetched moments ago. A hard load
      // discards the router cache and gives the dashboard layout a clean
      // server render of the freshly-completed onboarding state.
      window.location.href = "/dashboard/candidate";
    } catch {
      setError(t("common.errorNetworkSave"));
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
      const draft = readCandidateDraft() ?? defaultCandidateDraft();

      const roleRes = await postPendingOnboardingRoleForRoute("candidate");
      if (!roleRes.ok) {
        if (roleRes.error === "mismatch") {
          router.replace("/onboarding/employer/step-2");
          return;
        }
        if (roleRes.error === "unauthorized") {
          router.push("/");
          return;
        }
        setError(t("common.errorSaveRole"));
        return;
      }

      let profilePictureUrlFinal = draft.profilePictureUrl;
      if (profilePictureUrlFinal.startsWith("blob:")) {
        profilePictureUrlFinal = "";
      }
      if (candidateProfilePictureFile) {
        const formData = new FormData();
        formData.append("file", candidateProfilePictureFile);
        formData.append("type", "profile-picture");
        const picRes = await fetch("/api/uploads/profile-picture", {
          method: "POST",
          body: formData,
        });
        if (picRes.status === 401) {
          router.push("/");
          return;
        }
        if (!picRes.ok) {
          setError(t("common.toastPhotoFail"));
          return;
        }
        const picData = (await picRes.json()) as { url: string };
        profilePictureUrlFinal = picData.url;
      }

      const mergedForPatch = { ...draft, profilePictureUrl: profilePictureUrlFinal };

      const response = await fetch("/api/onboarding/candidate", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildCandidateOnboardingPatchBody(mergedForPatch)),
      });
      if (response.status === 401) {
        router.push("/");
        return;
      }
      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        setError(payload.error ?? t("common.errorCompleteOnboarding"));
        return;
      }
      clearCandidateDraft();
      clearSignupDraft();
      clearOnboardingFiles();
      // See note in handleContinue — hard navigate to bypass the soft-router
      // prefetch cache and force a fresh dashboard render.
      window.location.href = "/dashboard/candidate";
    } catch {
      setError(t("common.errorUnexpected"));
    } finally {
      setSkipping(false);
    }
  };

  const totalSteps = 4;
  const currentStep = 4;

  return (
    <div className="onboarding-shell min-h-screen bg-[#F7F8FB] text-slate-900">
      <div className="flex min-h-screen flex-col lg:flex-row" dir="rtl">
        <section className="onboarding-main-col flex flex-1 flex-col px-4 py-6 sm:px-14 sm:py-10 lg:px-16">
          <div className="flex items-center justify-start">
            <Image
              loading="eager"
              src="/images/logo-black.svg"
              alt={t("common.logoAlt")}
              width={120}
              height={40}
              className="h-8 w-auto"
            />
          </div>
          <div className="mx-auto mt-8 w-full max-w-[700px]">
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-medium text-slate-600">
                {t("common.stepProgress", { current: currentStep, total: totalSteps })}
              </p>
              <p className="text-sm font-medium text-slate-500">{t("common.lastStep")}</p>
            </div>
            <div className="mt-2 h-[6px] w-full rounded-full bg-slate-200">
              <div className="onboarding-progress-fill h-[6px] rounded-full bg-[#12C7B1]" style={{ width: "100%" }} />
            </div>
          </div>
          <div className="onboarding-copy mx-auto mt-8 w-full max-w-[700px]">
            <p className="text-md font-medium uppercase tracking-[0.2em] text-slate-500">{t("candidateStep4.kicker")}</p>
            <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">{t("candidateStep4.title")}</h1>
            <p className="mt-3 text-md leading-7 text-slate-600">
              {t("candidateStep4.subtitle")}
            </p>
          </div>
          {error ? (
            <div className="mx-auto mt-6 w-full max-w-[700px] rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {error}
            </div>
          ) : null}
          <div className="onboarding-form-card mx-auto mt-8 grid w-full max-w-[700px] gap-5">
            <label className="text-md font-medium text-slate-700">
              {t("candidateStep4.about")}
              <textarea
                rows={4}
                placeholder={t("candidateStep4.placeholderAbout")}
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                className="mt-2 min-h-[120px] w-full rounded-2xl bg-[#EFF3F8] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              />
            </label>
            <label className="text-md font-medium text-slate-700">
              {t("candidateStep4.achievements")}
              <textarea
                rows={4}
                placeholder={t("candidateStep4.placeholderAchievements")}
                value={achievements}
                onChange={(e) => setAchievements(e.target.value)}
                className="mt-2 min-h-[120px] w-full rounded-2xl bg-[#EFF3F8] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/30"
              />
            </label>
            <div>
              <div className="text-md font-medium text-slate-700">{t("candidateStep4.uploads")}</div>
              <p className="mt-1 text-xs text-slate-500">{t("candidateStep4.uploadsHint")}</p>
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                {uploadCards.map((card) => {
                  const uploaded = Boolean(uploads[card.id] || existingUploadUrls[card.id]);
                  const fallbackText = uploads[card.id]?.name || fileLabelFromUrl(existingUploadUrls[card.id]) || card.hint;
                  return (
                    <label
                      key={card.id}
                      htmlFor={`upload-${card.id}`}
                      className={`cursor-pointer rounded-2xl border p-4 text-center transition ${uploaded ? "border-[#2146f5] bg-white shadow-[0_10px_24px_rgba(33,70,245,0.14)]" : "border-slate-200 bg-[#EFF3F8] hover:border-slate-300"}`}
                    >
                      <input
                        id={`upload-${card.id}`}
                        type="file"
                        accept={UPLOAD_ACCEPT[card.id]}
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0] ?? null;
                          setUploads((prev) => ({ ...prev, [card.id]: file }));
                        }}
                      />
                      <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#2146f5]">
                        <DocumentUpload className="h-5 w-5" />
                      </span>
                      <p className="mt-3 text-sm font-semibold text-slate-900">{card.title}</p>
                      {fallbackText ? (
                        <p className="mt-1 text-xs text-slate-500">{fallbackText}</p>
                      ) : null}
                      {uploadingKind === card.id ? (
                        <p className="mt-1 text-[11px] font-semibold text-[#2146f5]">{t("common.uploading")}</p>
                      ) : null}
                      {existingUploadUrls[card.id] ? (
                        <p className="mt-1 text-[11px] text-emerald-600">{t("common.uploaded")}</p>
                      ) : null}
                    </label>
                  );
                })}
              </div>
            </div>
          </div>
          <div className="onboarding-actions mx-auto mt-10 flex w-full max-w-[700px] flex-wrap justify-end items-center gap-4">
            <button
              type="button"
              onClick={() => {
                mergeCandidateDraft({
                  about,
                  achievements,
                  currentEmployerAnonymous: hideCurrentEmployer,
                  introVideoUrl: existingUploadUrls.introVideo,
                  salesCallRecordingUrl: existingUploadUrls.salesCallRecording,
                  existingResumeUrl: existingUploadUrls.resume,
                });
                startNavigating(() => {
                  router.push("/onboarding/candidate/step-3");
                });
              }}
              disabled={saving || skipping || navigating}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-[#2146f5] px-10 text-sm font-semibold text-[#2146f5] cursor-pointer transition-all duration-200 ease-out hover:bg-[#2146f5]/5 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {navigating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {t("common.back")}
            </button>
            <button
              type="button"
              onClick={handleSkip}
              disabled={saving || skipping || Boolean(uploadingKind)}
              aria-busy={skipping}
              className="inline-flex h-11 w-32 shrink-0 items-center justify-center rounded-full border border-slate-400 text-sm font-semibold text-slate-600 cursor-pointer transition-all duration-200 ease-out hover:border-slate-500 hover:bg-slate-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {skipping ? (
                <Loader2 className="h-5 w-5 animate-spin text-slate-600" aria-hidden />
              ) : (
                t("common.skip")
              )}
            </button>
            <button
              type="button"
              onClick={handleContinue}
              disabled={!canContinue || saving || skipping || Boolean(uploadingKind)}
              aria-busy={saving}
              className="inline-flex h-11 w-40 shrink-0 items-center justify-center rounded-full bg-[#2146f5] text-sm font-semibold text-white cursor-pointer transition-all duration-200 ease-out hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {saving ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
              ) : (
                t("common.continue")
              )}
            </button>
            
          </div>
        </section>
        <aside className="onboarding-aside-col relative hidden min-h-[320px] flex-[0_0_38%] items-start justify-end overflow-hidden bg-gradient-to-b from-[#171a3f] to-[#0c1030] px-10 py-12 text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:min-h-0 lg:self-start">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(96,106,194,0.45),transparent_55%)]" />
          <div className="pointer-events-none absolute inset-0 opacity-30 bg-[repeating-conic-gradient(from_210deg_at_0%_0%,rgba(255,255,255,0.12)_0deg,rgba(255,255,255,0.12)_6deg,transparent_6deg,transparent_16deg)]" />
          <div className="relative z-10 ml-auto flex w-full max-w-sm flex-col items-end gap-6 text-right">
            <div className="w-full space-y-2">
              <p className="text-[40px] font-semibold">{t("candidateStep4.asideTitle")}</p>
              <p className="text-lg text-white/80">{t("candidateStep4.asideBody")}</p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
