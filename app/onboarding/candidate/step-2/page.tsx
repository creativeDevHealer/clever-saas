"use client";

import { AlertCircle, Camera, Loader2, X } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

function RequiredFieldLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-1">
      <span className="text-sm font-medium text-slate-700 mt-0.5">{children}</span>
      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-white">
        <AlertCircle className="h-4 w-4 text-slate-400" />
      </div>
    </div>
  );
}

export default function CandidateOnboardingStepTwoPage() {
  const t = useTranslations("onboarding");
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [profilePictureUrl, setProfilePictureUrl] = useState<string>("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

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
            profilePictureUrl?: string | null;
            residenceCity?: string | null;
          };
          user?: {
            firstName?: string | null;
            lastName?: string | null;
            phone?: string | null;
            email?: string | null;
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
          setError(payload.error ?? t("common.errorLoad"));
          return;
        }

        const candidate = payload.candidate;
        const user = payload.user;

        setProfilePictureUrl(candidate.profilePictureUrl ?? "");
        setFirstName(user?.firstName ?? "");
        setLastName(user?.lastName ?? "");
        setPhone(user?.phone ?? "");
        setEmail(user?.email ?? "");
      } catch {
        if (!active) {
          return;
        }
        setError(t("common.errorNetworkLoad"));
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
  }, [router, t]);

  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error(t("common.toastFileSize"));
      return;
    }

    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", "profile-picture");

      const response = await fetch("/api/uploads/profile-picture", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error(t("common.toastUploadFail"));
      }

      const data = (await response.json()) as { url: string };
      setProfilePictureUrl(data.url);
      toast.success(t("common.toastPhotoOk"));
    } catch {
      toast.error(t("common.toastPhotoFail"));
    } finally {
      setUploadingPhoto(false);
    }
  };

  const allRequiredComplete = useMemo(() => {
    return (
      firstName.trim().length > 0 &&
      lastName.trim().length > 0 &&
      phone.trim().length > 0 &&
      email.trim().length > 0
    );
  }, [firstName, lastName, phone, email]);

  const handleContinue = async () => {
    if (!allRequiredComplete || saving) {
      return;
    }

    setSaving(true);
    setError("");

    try {
      const response = await fetch("/api/onboarding/candidate", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          onboardingStep: 2,
          onboardingCompleted: false,
          profilePictureUrl: profilePictureUrl || null,
          firstName: firstName.trim() || null,
          lastName: lastName.trim() || null,
          phone: phone.trim() || null,
          email: email.trim() || null,
        }),
      });

      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        router.push("/");
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? t("common.errorSaveStep2"));
        return;
      }

      router.push("/onboarding/candidate/step-3");
    } catch {
      setError(t("common.errorNetworkSave"));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F8FB]">
        <Loader2 className="h-8 w-8 animate-spin text-[#2146f5]" />
      </div>
    );
  }

  const totalSteps = 4;
  const currentStep = 2;
  const stepsRemaining = totalSteps - currentStep;
  const progressPercent = `${(currentStep / totalSteps) * 100}%`;

  return (
    <div className="min-h-screen bg-[#F7F8FB] text-slate-900">
      <div className="flex min-h-screen flex-col lg:flex-row" dir="rtl">
        <section className="flex flex-1 flex-col px-8 py-10 sm:px-14 lg:px-16">
          <div className="flex items-center justify-start">
            <Image
              loading="eager"
              src="/images/logo-black.svg"
              alt={t("common.logoAlt")}
              width={120}
              height={40}
              className="h-6 w-auto"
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
              <div className="h-[6px] rounded-full bg-[#12C7B1] transition-[width]" style={{ width: progressPercent }} />
            </div>
          </div>

          <div className="mx-auto mt-8 w-full max-w-[760px]">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-slate-500">
              {t("candidateStep2.kicker")}
            </p>
            <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">
              {t("candidateStep2.title")}
            </h1>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              {t("candidateStep2.subtitle")}
            </p>
          </div>

          {error ? (
            <div className="mx-auto mt-6 w-full max-w-[760px] rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {error}
            </div>
          ) : null}

          <div className="mx-auto mt-8 w-full max-w-[760px]">
            <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-[0_12px_35px_rgba(15,23,42,0.08)]">
              <div className="space-y-6">
                <div>
                  <div className="flex justify-center items-center gap-2">
                    <span className="text-sm font-medium text-slate-700 mt-0.5">{t("common.addProfilePhoto")}</span>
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
                        {uploadingPhoto ? (
                          <div className="flex h-full w-full items-center justify-center">
                            <Loader2 className="h-8 w-8 animate-spin text-[#2146f5]" />
                          </div>
                        ) : profilePictureUrl ? (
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
                        disabled={uploadingPhoto}
                        className="absolute -bottom-1 -left-1 flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-md transition-all hover:scale-110 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                      >
                        <Camera className="h-4 w-4 text-[#2146f5]" />
                      </button>
                      {profilePictureUrl && !uploadingPhoto && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setProfilePictureUrl("");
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
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder={t("candidateStep2.placeholderFirst")}
                    />
                  </div>

                  <div>
                    <RequiredFieldLabel>{t("candidateStep2.lastName")}</RequiredFieldLabel>
                    <input
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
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
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder={t("candidateStep2.placeholderPhone")}
                    />
                  </div>

                  <div>
                    <RequiredFieldLabel>{t("candidateStep2.email")}</RequiredFieldLabel>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder={t("candidateStep2.placeholderEmail")}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6">
                {loading ? (
                  <p className="text-xs text-slate-500">{t("common.loadingSaved")}</p>
                ) : null}
                <div className="ml-auto flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => router.push("/onboarding")}
                    className="inline-flex items-center justify-center rounded-full border border-[#2146f5] px-10 py-3 text-sm font-semibold text-[#2146f5] cursor-pointer"
                  >
                    {t("common.back")}
                  </button>
                  <button
                    type="button"
                    disabled={!allRequiredComplete || saving}
                    onClick={handleContinue}
                    className={`inline-flex items-center justify-center rounded-full px-10 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer ${allRequiredComplete
                      ? "bg-[#2146f5]"
                      : "bg-slate-300 text-slate-600"
                      }`}
                  >
                    {saving ? t("common.saving") : t("common.continue")}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <aside className="relative flex min-h-[320px] flex-[0_0_38%] items-start justify-end overflow-hidden bg-gradient-to-b from-[#171a3f] to-[#0c1030] px-10 py-12 text-white lg:sticky lg:top-0 lg:self-start lg:h-screen lg:min-h-0">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(96,106,194,0.45),transparent_55%)]" />
          <div className="pointer-events-none absolute inset-0 opacity-30 bg-[repeating-conic-gradient(from_210deg_at_0%_0%,rgba(255,255,255,0.12)_0deg,rgba(255,255,255,0.12)_6deg,transparent_6deg,transparent_16deg)]" />
          <div className="relative z-10 ml-auto flex w-full max-w-sm flex-col items-end gap-6 text-right">
            <div className="w-full space-y-2">
              <p className="text-[26px] font-semibold">{t("candidateStep2.asideTitle")}</p>
              <p className="text-base text-white/80">
                {t("candidateStep2.asideBody")}
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
