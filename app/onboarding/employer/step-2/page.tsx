"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, ChevronDown, X } from "lucide-react";
import Cropper, { Area } from "react-easy-crop";
import { toast } from "sonner";

import { useOnboardingFiles } from "@/app/onboarding/components/OnboardingFilesContext";
import {
  buildEmployerOnboardingPatchBody,
  clearEmployerDraft,
  clearSignupDraft,
  defaultEmployerDraft,
  mergeEmployerDraft,
  postPendingOnboardingRoleForRoute,
  readEmployerDraft,
  readSignupDraft,
} from "@/lib/onboarding-draft";

const DROPDOWN_OPEN_UP_THRESHOLD = 250;

async function imageUrlToCroppedJpegBlob(imageSrc: string, pixelCrop: Area): Promise<Blob> {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = document.createElement("img");
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = imageSrc;
  });
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("canvas");
  }
  canvas.width = pixelCrop.width;
  canvas.height = pixelCrop.height;
  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    pixelCrop.width,
    pixelCrop.height,
  );
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("blob"));
      },
      "image/jpeg",
      0.92,
    );
  });
}

const INDUSTRY_META = [
  { value: "Software Engineering", key: "softwareEngineering" },
  { value: "Healthcare", key: "healthcare" },
  { value: "Finance & Banking", key: "financeBanking" },
  { value: "Retail", key: "retail" },
  { value: "Manufacturing", key: "manufacturing" },
  { value: "Professional Services", key: "professionalServices" },
  { value: "Media & Communications", key: "mediaCommunications" },
  { value: "Education", key: "education" },
  { value: "Real Estate", key: "realEstate" },
  { value: "Energy & Utilities", key: "energyUtilities" },
  { value: "Transportation & Logistics", key: "transportationLogistics" },
  { value: "Hospitality", key: "hospitality" },
  { value: "Construction", key: "construction" },
  { value: "Other", key: "other" },
] as const;

const COMPANY_SIZE_META = [
  { value: "1-10", key: "1to10" },
  { value: "11-50", key: "11to50" },
  { value: "51-200", key: "51to200" },
  { value: "201-500", key: "201to500" },
  { value: "501-1000", key: "501to1000" },
  { value: "1001+", key: "1001plus" },
] as const;

type AnimatedSelectOption = { value: string; label: string };

function AnimatedSelect({
  value,
  options,
  onChange,
  placeholder = "Select",
  "aria-label": ariaLabel,
}: {
  value: string;
  options: AnimatedSelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  "aria-label"?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [shouldRender, setShouldRender] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);
  const displayValue = selectedOption?.label || placeholder;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setIsVisible(true));
      });
    } else {
      setIsVisible(false);
      const timer = setTimeout(() => setShouldRender(false), 200);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const handleToggle = () => {
    if (!isOpen && containerRef.current && typeof window !== "undefined") {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUp(spaceBelow < DROPDOWN_OPEN_UP_THRESHOLD);
    }
    setIsOpen(!isOpen);
  };

  return (
    <div ref={containerRef} className="relative" dir="rtl">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        className="mt-2 flex h-11 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#EFF3F8] px-4 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
      >
        <span
          className={`min-w-0 flex-1 truncate text-right ${selectedOption ? "text-slate-900" : "text-slate-400"}`}
          title={displayValue}
        >
          {displayValue}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      {shouldRender && (
        <div
          role="listbox"
          dir="rtl"
          className={`absolute inset-x-0 z-50 max-h-60 w-full overflow-y-auto overflow-x-hidden rounded-xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.15)] transition-all duration-200 ${openUp ? "bottom-full mb-1" : "top-full mt-1"} ${isVisible ? "translate-y-0 opacity-100" : openUp ? "translate-y-2 opacity-0" : "-translate-y-2 opacity-0"}`}
        >
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
                role="option"
                aria-selected={selected}
                className={`flex w-full items-center justify-between px-4 py-2.5 text-right text-sm transition-colors ${selected ? "bg-[#F4F7FF] text-slate-900 font-medium" : "bg-white text-slate-700 hover:bg-slate-50"}`}
              >
                <span>{option.label}</span>
                {selected && <Check className="h-4 w-4 text-[#2146f5] shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function EmployerOnboardingStepTwoPage() {
  const t = useTranslations("onboarding");
  const tProfile = useTranslations("employerProfile");
  const router = useRouter();
  const { employerLogoFile, setEmployerLogoFile, clearOnboardingFiles } = useOnboardingFiles();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [website, setWebsite] = useState("");
  const [industry, setIndustry] = useState("");
  const [companySize, setCompanySize] = useState("");
  const [companyDescription, setCompanyDescription] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [cropApplying, setCropApplying] = useState(false);
  const pendingOriginalNameRef = useRef("");
  const croppedPixelsRef = useRef<Area | null>(null);

  const industryOptions = useMemo(
    () => INDUSTRY_META.map(({ value, key }) => ({ value, label: tProfile(`industry.${key}`) })),
    [tProfile],
  );
  const companySizeOptions = useMemo(
    () => COMPANY_SIZE_META.map(({ value, key }) => ({ value, label: tProfile(`companySize.${key}`) })),
    [tProfile],
  );

  useEffect(() => {
    const draft = readEmployerDraft();
    const signup = readSignupDraft();
    if (draft) {
      setCompanyName(draft.companyName ?? "");
      setWebsite(draft.website ?? "");
      setIndustry(draft.industry ?? "");
      setCompanySize(draft.companySize ?? "");
      setCompanyDescription(draft.companyDescription ?? "");
      setLogoUrl(draft.logoUrl ?? "");
      return;
    }
    if (signup) {
      mergeEmployerDraft({
        billingEmail: signup.email,
        contactName: `${signup.firstName} ${signup.lastName}`.trim(),
      });
      const d = readEmployerDraft();
      if (d) {
        setCompanyName(d.companyName ?? "");
        setWebsite(d.website ?? "");
        setIndustry(d.industry ?? "");
        setCompanySize(d.companySize ?? "");
        setCompanyDescription(d.companyDescription ?? "");
        setLogoUrl(d.logoUrl ?? "");
      }
    }
  }, []);

  const onCropComplete = useCallback((_area: Area, areaPixels: Area) => {
    croppedPixelsRef.current = areaPixels;
  }, []);

  const closeCropModal = () => {
    if (cropImageSrc) {
      URL.revokeObjectURL(cropImageSrc);
    }
    setCropImageSrc(null);
    setCropModalOpen(false);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    croppedPixelsRef.current = null;
    pendingOriginalNameRef.current = "";
  };

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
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
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    croppedPixelsRef.current = null;
    setCropImageSrc(url);
    setCropModalOpen(true);
  };

  const handleCropApply = async () => {
    if (!cropImageSrc || cropApplying) return;
    const pixels = croppedPixelsRef.current;
    if (!pixels) {
      toast.error(t("common.errorUnexpected"));
      return;
    }
    setCropApplying(true);
    try {
      const blob = await imageUrlToCroppedJpegBlob(cropImageSrc, pixels);
      const base =
        pendingOriginalNameRef.current.replace(/\.[^.]+$/, "") || "logo";
      const outFile = new File([blob], `${base}.jpg`, {
        type: "image/jpeg",
      });
      if (logoUrl.startsWith("blob:")) {
        URL.revokeObjectURL(logoUrl);
      }
      URL.revokeObjectURL(cropImageSrc);
      setEmployerLogoFile(outFile);
      const nextUrl = URL.createObjectURL(outFile);
      setLogoUrl(nextUrl);
      mergeEmployerDraft({ logoUrl: nextUrl });
      toast.success(t("common.toastLogoOk"));
      setCropImageSrc(null);
      setCropModalOpen(false);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      croppedPixelsRef.current = null;
      pendingOriginalNameRef.current = "";
    } catch {
      toast.error(t("common.toastLogoFail"));
    } finally {
      setCropApplying(false);
    }
  };

  const handleComplete = async () => {
    if (saving) return;

    setSaving(true);
    setError("");

    try {
      mergeEmployerDraft({
        companyName,
        website,
        industry,
        companySize,
        companyDescription,
        logoUrl,
      });
      let merged = readEmployerDraft() ?? defaultEmployerDraft();

      const roleRes = await postPendingOnboardingRoleForRoute("employer");
      if (!roleRes.ok) {
        if (roleRes.error === "mismatch") {
          router.replace("/onboarding/candidate/step-4");
          return;
        }
        if (roleRes.error === "unauthorized") {
          router.push("/");
          return;
        }
        setError(t("common.errorSaveRole"));
        return;
      }

      let logoUrlFinal = merged.logoUrl;
      if (logoUrlFinal.startsWith("blob:")) {
        logoUrlFinal = "";
      }
      if (employerLogoFile) {
        const formData = new FormData();
        formData.append("file", employerLogoFile);
        const logoRes = await fetch("/api/uploads/employer-logo", {
          method: "POST",
          body: formData,
        });
        if (logoRes.status === 401) {
          router.push("/");
          return;
        }
        if (!logoRes.ok) {
          setError(t("common.toastLogoFail"));
          return;
        }
        const logoData = (await logoRes.json()) as { url: string };
        logoUrlFinal = logoData.url;
      }
      merged = { ...merged, logoUrl: logoUrlFinal };

      const response = await fetch("/api/onboarding/employer", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildEmployerOnboardingPatchBody(merged)),
      });

      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        router.push("/");
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? t("common.errorCompleteOnboarding"));
        return;
      }

      clearEmployerDraft();
      clearSignupDraft();
      clearOnboardingFiles();
      router.push("/dashboard/employer");
    } catch {
      setError(t("common.errorNetworkSave"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="onboarding-shell min-h-screen bg-[#F7F8FB] text-slate-900">
      <div className="flex min-h-screen flex-col lg:flex-row" dir="rtl">
        <section className="onboarding-main-col flex flex-1 flex-col px-8 py-10 sm:px-14 lg:px-16">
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
                {t("common.stepProgress", { current: 2, total: 2 })}
              </p>
              <p className="text-sm font-medium text-slate-500">{t("common.lastStep")}</p>
            </div>
            <div className="mt-2 h-[6px] w-full rounded-full bg-slate-200">
              <div className="onboarding-progress-fill h-[6px] rounded-full bg-[#12C7B1]" style={{ width: "100%" }} />
            </div>
          </div>

          <div className="onboarding-copy mx-auto mt-8 w-full max-w-[760px]">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-slate-500">
              {t("employerStep2.kicker")}
            </p>
            <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">
              {t("employerStep2.title")}
            </h1>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              {t("employerStep2.subtitle")}
            </p>
          </div>

          {error ? (
            <div className="mx-auto mt-6 w-full max-w-[760px] rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
              {error}
            </div>
          ) : null}

          <div className="mx-auto mt-8 grid w-full max-w-[760px] gap-6">
            <div className="onboarding-form-card rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-base font-semibold text-slate-900">{t("employerStep2.companyDetails")}</h2>

              <div className="mt-4 flex flex-col items-start gap-6">
                <div className="flex w-full justify-center">
                  <div className="mt-4 flex flex-col items-center">
                    <span className="text-sm font-medium text-slate-700">{t("employerStep2.companyLogo")}</span>
                    <div className="relative group h-24 w-24">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleLogoUpload}
                      />
                      <div className="h-24 w-24 overflow-hidden rounded-full border-2 border-slate-200 bg-gradient-to-br from-slate-100 to-slate-200">
                        {logoUrl ? (
                          <img
                            src={logoUrl}
                            alt={t("employerStep2.logoAlt")}
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96'%3E%3Crect fill='%23e2e8f0' width='96' height='96'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%2394a3b8' font-size='12'%3ELogo%3C/text%3E%3C/svg%3E";
                            }}
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center">
                            <span className="text-lg font-medium text-slate-400">{t("employerStep2.logoPlaceholder")}</span>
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
                      {logoUrl && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (logoUrl.startsWith("blob:")) {
                              URL.revokeObjectURL(logoUrl);
                            }
                            setLogoUrl("");
                            setEmployerLogoFile(null);
                            mergeEmployerDraft({ logoUrl: "" });
                          }}
                          className="absolute -top-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-slate-600 shadow-md transition-all hover:scale-110 hover:bg-slate-300 cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                    <p className="mt-3 text-xs text-slate-500">{tProfile("logoFormatsHint")}</p>
                  </div>
                </div>

                <div className="grid w-full gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium text-slate-700">
                    {t("employerStep2.companyName")}
                    <input
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    {t("employerStep2.website")}
                    <input
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      className="mt-2 h-11 w-full rounded-xl bg-[#EFF3F8] px-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder={tProfile("placeholderWebsite")}
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    {t("employerStep2.industry")}
                    <AnimatedSelect
                      value={industry}
                      options={industryOptions}
                      onChange={setIndustry}
                      placeholder={t("common.selectIndustry")}
                      aria-label={tProfile("ariaIndustry")}
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    {t("employerStep2.companySize")}
                    <AnimatedSelect
                      value={companySize}
                      options={companySizeOptions}
                      onChange={setCompanySize}
                      placeholder={t("common.selectSize")}
                      aria-label={tProfile("ariaCompanySize")}
                    />
                  </label>
                </div>
                <label className="block w-full text-sm font-medium text-slate-700">
                  <span className="text-sm font-medium text-slate-700 mt-0.5">{t("employerStep2.companyDescription")}</span>
                  <textarea
                    value={companyDescription}
                    onChange={(e) => setCompanyDescription(e.target.value)}
                    className="mt-2 min-h-[110px] w-full rounded-xl bg-[#EFF3F8] px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="onboarding-actions mx-auto mt-10 flex w-full max-w-[760px] items-center gap-4">
            <button
              type="button"
              onClick={handleComplete}
              disabled={saving}
              className="inline-flex h-11 items-center justify-center rounded-full bg-[#2146f5] px-10 text-sm font-semibold text-white cursor-pointer transition-all duration-200 ease-out hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:brightness-100 disabled:active:scale-100"
            >
              {saving ? t("common.saving") : t("common.continue")}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                mergeEmployerDraft({
                  companyName,
                  website,
                  industry,
                  companySize,
                  companyDescription,
                  logoUrl,
                });
                router.push("/onboarding");
              }}
              className="inline-flex h-11 items-center justify-center rounded-full border border-[#2146f5] px-10 text-sm font-semibold text-[#2146f5] cursor-pointer transition-all duration-200 ease-out hover:bg-[#2146f5]/5 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
            >
              {t("common.back")}
            </button>
          </div>
        </section>

        <aside className="onboarding-aside-col relative flex min-h-[320px] flex-[0_0_38%] items-start justify-end overflow-hidden bg-gradient-to-b from-[#171a3f] to-[#0c1030] px-10 py-12 text-white lg:sticky lg:top-0 lg:self-start lg:h-screen lg:min-h-0">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(96,106,194,0.45),transparent_55%)]" />
          <div className="pointer-events-none absolute inset-0 opacity-30 bg-[repeating-conic-gradient(from_210deg_at_0%_0%,rgba(255,255,255,0.12)_0deg,rgba(255,255,255,0.12)_6deg,transparent_6deg,transparent_16deg)]" />
          <div className="relative z-10 ml-auto flex w-full max-w-sm flex-col items-end gap-6 text-right">
            <div className="w-full space-y-2">
              <p className="text-[26px] font-semibold">{t("employerStep2.asideTitle")}</p>
              <p className="text-sm text-white/80">
                {t("employerStep2.asideBody")}
              </p>
            </div>
          </div>
        </aside>
      </div>

      {cropModalOpen && cropImageSrc ? (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeCropModal();
          }}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white p-4 shadow-xl"
            dir="rtl"
            role="dialog"
            aria-modal="true"
            aria-labelledby="employer-logo-crop-title"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <h2
              id="employer-logo-crop-title"
              className="text-base font-semibold text-slate-900"
            >
              {t("employerStep2.cropTitle")}
            </h2>
            <div className="relative mt-4 h-[min(55vh,300px)] w-full overflow-hidden rounded-xl bg-slate-900">
              <Cropper
                image={cropImageSrc}
                crop={crop}
                zoom={zoom}
                aspect={1}
                cropShape="round"
                showGrid={false}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={onCropComplete}
              />
            </div>
            <label className="mt-4 flex items-center gap-3 text-sm text-slate-600">
              <span className="shrink-0">{t("employerStep2.cropZoom")}</span>
              <input
                type="range"
                min={1}
                max={3}
                step={0.02}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="h-2 w-full cursor-pointer accent-[#2146f5]"
              />
            </label>
            <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={closeCropModal}
                disabled={cropApplying}
                className="inline-flex h-10 items-center justify-center rounded-full border border-slate-200 px-6 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {t("employerStep2.cropCancel")}
              </button>
              <button
                type="button"
                onClick={handleCropApply}
                disabled={cropApplying}
                className="inline-flex h-10 items-center justify-center rounded-full bg-[#2146f5] px-6 text-sm font-semibold text-white transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {cropApplying ? t("common.uploading") : t("employerStep2.cropApply")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
