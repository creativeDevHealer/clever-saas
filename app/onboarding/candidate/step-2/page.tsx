"use client";

import { Camera } from "@/lib/iconsax";
import { X } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

import HelpHint from "@/app/components/HelpHint";
import { ImageCropDialog } from "@/app/components/ImageCropDialog";
import RequiredAsterisk from "@/app/components/RequiredAsterisk";
import RequiredFieldsHint from "@/app/components/RequiredFieldsHint";
import { useOnboardingFiles } from "@/app/onboarding/components/OnboardingFilesContext";
import {
  mergeCandidateDraft,
  readCandidateDraft,
  readSignupDraft,
} from "@/lib/onboarding-draft";
import { useSession } from "@/app/dashboard/components/SessionProvider";

function RequiredFieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1">
      <span className="text-md font-medium text-slate-700 mt-0.5">{children}</span>
      <RequiredAsterisk className="text-md font-semibold text-rose-500" />
    </div>
  );
}

export default function CandidateOnboardingStepTwoPage() {
  const t = useTranslations("onboarding");
  const tTip = useTranslations("candidateTooltips");
  const router = useRouter();
  const { setCandidateProfilePictureFile } = useOnboardingFiles();

  const [error, setError] = useState("");

  // Read the draft once at first render so the form is populated on the
  // initial paint instead of flashing empty → filled after a useEffect.
  // Returns null on the SSR pass (window undefined) — useEffect below still
  // covers the no-draft fallback (signup flow / OAuth-seeded session).
  const [initialDraft] = useState(() => readCandidateDraft());

  const [profilePictureUrl, setProfilePictureUrl] = useState<string>(
    () => initialDraft?.profilePictureUrl ?? "",
  );
  const [firstName, setFirstName] = useState(() => initialDraft?.firstName ?? "");
  const [lastName, setLastName] = useState(() => initialDraft?.lastName ?? "");
  const [phone, setPhone] = useState(() => initialDraft?.phone ?? "");
  const [email, setEmail] = useState(() => initialDraft?.email ?? "");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const pendingOriginalNameRef = useRef("");

  const session = useSession();

  useEffect(() => {
    // If a draft was already loaded by the lazy initializer, the form is
    // populated and we can skip the signup/session fallback. The fallback
    // only matters on the very first visit to step-2 (no draft yet).
    if (initialDraft) return;

    const signup = readSignupDraft();
    if (signup) {
      setFirstName(signup.firstName);
      setLastName(signup.lastName);
      setPhone(signup.phone);
      setEmail(signup.email);
      mergeCandidateDraft({
        firstName: signup.firstName,
        lastName: signup.lastName,
        phone: signup.phone,
        email: signup.email,
      });
      return;
    }
    // No local drafts — typical for Google OAuth signups. Prime from the
    // server-hydrated session so the form isn't blank.
    if (!session?.user) return;
    const u = session.user;
    let first = u.firstName ?? "";
    let last = u.lastName ?? "";
    if (!first && !last && u.fullName) {
      const parts = u.fullName.trim().split(/\s+/).filter(Boolean);
      first = parts[0] ?? "";
      last = parts.slice(1).join(" ");
    }
    const emailVal = u.email ?? "";
    const phoneVal = u.phone ?? "";
    setFirstName(first);
    setLastName(last);
    setEmail(emailVal);
    setPhone(phoneVal);
    mergeCandidateDraft({
      firstName: first,
      lastName: last,
      email: emailVal,
      phone: phoneVal,
    });
  }, [initialDraft, session]);

  useEffect(() => {
    router.prefetch("/onboarding/candidate/step-3");
  }, [router]);

  const closeCropModal = () => {
    if (cropImageSrc) {
      URL.revokeObjectURL(cropImageSrc);
    }
    setCropImageSrc(null);
    setCropModalOpen(false);
    pendingOriginalNameRef.current = "";
  };

  const handlePhotoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error(t("common.toastFileSize"));
      return;
    }

    pendingOriginalNameRef.current = file.name;
    const url = URL.createObjectURL(file);
    setCropImageSrc(url);
    setCropModalOpen(true);
  };

  const handleCropConfirm = async (outFile: File) => {
    if (profilePictureUrl.startsWith("blob:")) {
      URL.revokeObjectURL(profilePictureUrl);
    }
    setCandidateProfilePictureFile(outFile);
    const nextUrl = URL.createObjectURL(outFile);
    setProfilePictureUrl(nextUrl);
    mergeCandidateDraft({ profilePictureUrl: nextUrl });
    toast.success(t("common.toastPhotoOk"));
  };

  const allRequiredComplete = useMemo(() => {
    return (
      firstName.trim().length > 0 &&
      lastName.trim().length > 0 &&
      phone.trim().length > 0 &&
      email.trim().length > 0
    );
  }, [firstName, lastName, phone, email]);

  const [continuing, startContinuing] = useTransition();
  const [goingBack, startGoingBack] = useTransition();
  const navigating = continuing || goingBack;

  const handleContinue = () => {
    if (!allRequiredComplete) {
      return;
    }

    setError("");

    mergeCandidateDraft({
      profilePictureUrl,
      firstName,
      lastName,
      phone,
      email,
    });

    startContinuing(() => {
      router.push("/onboarding/candidate/step-3");
    });
  };

  const handleBack = () => {
    mergeCandidateDraft({
      profilePictureUrl,
      firstName,
      lastName,
      phone,
      email,
    });
    startGoingBack(() => {
      router.push("/onboarding");
    });
  };

  const totalSteps = 4;
  const currentStep = 2;
  const stepsRemaining = totalSteps - currentStep;
  const progressPercent = `${(currentStep / totalSteps) * 100}%`;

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

          <div className="mx-auto mt-8 w-full max-w-[760px]">
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-medium text-slate-600">
                {t("common.stepProgress", { current: currentStep, total: totalSteps })}
              </p>
              <p className="text-sm font-medium text-slate-500">
                {t("common.stepsRemaining", { count: stepsRemaining })}
              </p>
            </div>
            <div className="mt-2 h-[6px] w-full rounded-full bg-slate-200">
              <div
                className="onboarding-progress-fill h-[6px] rounded-full bg-[#12C7B1]"
                style={{ width: progressPercent }}
              />
            </div>
          </div>

          <div className="onboarding-copy mx-auto mt-8 w-full max-w-[760px]">
            <p className="text-md font-medium uppercase tracking-[0.2em] text-slate-500">
              {t("candidateStep2.kicker")}
            </p>
            <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">
              {t("candidateStep2.title")}
            </h1>
            <p className="mt-3 text-lg leading-7 text-slate-600">
              {t("candidateStep2.subtitle")}
            </p>
          </div>

          {error ? (
            <div className="mx-auto mt-6 w-full max-w-[760px] rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {error}
            </div>
          ) : null}

          <div className="mx-auto mt-8 w-full max-w-[760px]">
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_12px_35px_rgba(15,23,42,0.08)]">
              <div className="onboarding-form-card p-8">
                <div className="mb-4 flex justify-end">
                  <RequiredFieldsHint />
                </div>
                <div className="space-y-6">
                  <div>
                    <div className="flex justify-center items-center gap-2">
                      <span className="text-md font-medium text-slate-700 mt-0.5">{t("common.addProfilePhoto")}</span>
                      <HelpHint hint={tTip("profilePicture")} />
                      {/* <span className="text-xs font-semibold text-slate-400">{t("common.optional")}</span> */}
                    </div>
                    <div className="mt-4 flex flex-col items-center">
                      <div className="relative group h-24 w-24">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handlePhotoUpload}
                        />
                        <div className="h-24 w-24 overflow-hidden rounded-full border-2 border-purple-200 bg-gradient-to-br from-purple-100 to-purple-200">
                          {profilePictureUrl ? (
                            <img
                              src={profilePictureUrl}
                              alt={t("common.profilePhotoAlt")}
                              className="h-full w-full object-cover"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96'%3E%3Crect fill='%23e9d5ff' width='96' height='96'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%2394a3b8' font-size='12'%3EPhoto%3C/text%3E%3C/svg%3E";
                              }}
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <span className="text-lg font-medium text-purple-300">{t("common.photo")}</span>
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="absolute -bottom-1 -left-1 flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-md transition-all hover:scale-110 hover:shadow-lg cursor-pointer"
                        >
                          <Camera className="h-4 w-4 text-[#2146f5]" />
                        </button>
                        {profilePictureUrl && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (profilePictureUrl.startsWith("blob:")) {
                                URL.revokeObjectURL(profilePictureUrl);
                              }
                              setProfilePictureUrl("");
                              setCandidateProfilePictureFile(null);
                              mergeCandidateDraft({ profilePictureUrl: "" });
                            }}
                            className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-slate-600 shadow-md transition-all hover:scale-110 hover:bg-slate-300"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                      <p className="mt-3 text-xs text-slate-500">{t("common.photoFormats")}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <RequiredFieldLabel>{t("candidateStep2.firstName")}</RequiredFieldLabel>
                      <input
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-md text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                        placeholder={t("candidateStep2.placeholderFirst")}
                      />
                    </div>

                    <div>
                      <RequiredFieldLabel>{t("candidateStep2.lastName")}</RequiredFieldLabel>
                      <input
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-md text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                        placeholder={t("candidateStep2.placeholderLast")}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <RequiredFieldLabel>{t("candidateStep2.phone")}</RequiredFieldLabel>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        dir="rtl"
                        className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-md text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                        placeholder={t("candidateStep2.placeholderPhone")}
                      />
                    </div>

                    <div>
                      <RequiredFieldLabel>{t("candidateStep2.email")}</RequiredFieldLabel>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-md text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                        placeholder={t("candidateStep2.placeholderEmail")}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="onboarding-actions flex flex-wrap justify-end items-center gap-3 border-t border-slate-200 px-8 pb-8 pt-6">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={navigating}
                    onClick={handleBack}
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-[#2146f5] px-10 py-3 text-sm font-semibold text-[#2146f5] cursor-pointer transition-all duration-200 ease-out hover:bg-[#2146f5]/5 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {goingBack ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {t("common.back")}
                  </button>
                  <button
                    type="button"
                    disabled={!allRequiredComplete || navigating}
                    onClick={handleContinue}
                    className={`inline-flex items-center justify-center gap-2 rounded-full px-10 py-3 text-sm font-semibold text-white transition-all duration-200 ease-out disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer active:scale-[0.98] ${allRequiredComplete
                      ? "bg-[#2146f5] hover:brightness-110"
                      : "bg-slate-300 text-slate-600"
                      }`}
                  >
                    {continuing ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {t("common.continue")}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <aside className="onboarding-aside-col relative hidden min-h-[320px] flex-[0_0_38%] items-start justify-end overflow-hidden bg-gradient-to-b from-[#171a3f] to-[#0c1030] px-10 py-12 text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:min-h-0 lg:self-start">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(96,106,194,0.45),transparent_55%)]" />
          <div className="pointer-events-none absolute inset-0 opacity-30 bg-[repeating-conic-gradient(from_210deg_at_0%_0%,rgba(255,255,255,0.12)_0deg,rgba(255,255,255,0.12)_6deg,transparent_6deg,transparent_16deg)]" />
          <div className="relative z-10 ml-auto flex w-full max-w-sm flex-col items-end gap-6 text-right">
            <div className="w-full space-y-2">
              <p className="text-[40px] font-semibold">{t("candidateStep2.asideTitle")}</p>
              <p className="text-lg text-white/80">
                {t("candidateStep2.asideBody")}
              </p>
            </div>
          </div>
        </aside>
      </div>

      <ImageCropDialog
        open={cropModalOpen}
        imageSrc={cropImageSrc}
        sourceFileName={pendingOriginalNameRef.current}
        onDismiss={closeCropModal}
        onConfirm={handleCropConfirm}
        title={t("common.cropAdjustImage")}
        zoomLabel={t("common.cropZoom")}
        applyLabel={t("common.cropApply")}
        cancelLabel={t("common.cropCancel")}
        uploadingLabel={t("common.uploading")}
        dir="rtl"
        titleId="candidate-onboarding-photo-crop-title"
      />
    </div>
  );
}
