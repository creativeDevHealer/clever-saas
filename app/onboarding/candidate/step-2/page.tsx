"use client";

import { AlertCircle, Camera, Check, ChevronDown, Loader2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  AVAILABILITY_OPTIONS,
  CANDIDATE_BENEFITS_PERKS_OPTIONS,
  EMPLOYMENT_SCOPE_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  JOB_REGION_OPTIONS,
  LANGUAGE_OPTIONS,
  LEAD_ORIGIN_OPTIONS,
  SALES_INTERACTION_FORMAT_OPTIONS,
  parseMultiSelect,
  serializeMultiSelect,
} from "@/lib/matching-criteria";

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

type SelectProps = {
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
  placeholder?: string;
  error?: boolean;
};

const DROPDOWN_OPEN_UP_THRESHOLD = 250;

function Select({ value, options, onChange, placeholder = "Select", error = false }: SelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find((opt) => opt.value === value);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const handleToggle = () => {
    if (!isOpen && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = typeof window !== "undefined" ? window.innerHeight - rect.bottom : 0;
      setOpenUp(spaceBelow < DROPDOWN_OPEN_UP_THRESHOLD);
    }
    setIsOpen(!isOpen);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        className={`mt-2 flex h-11 w-full items-center justify-between rounded-xl border px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 ${error ? "border-red-300 bg-red-50" : "border-slate-200 bg-[#F6F8FC]"
          }`}
      >
        <span className={selectedOption ? "text-slate-700" : "text-slate-400"}>
          {selectedOption?.label || placeholder}
        </span>
        <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div className={`absolute z-40 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg ${openUp ? "bottom-full mb-1" : "top-full mt-1"}`}>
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
                className={`flex w-full items-center justify-between px-3 py-2.5 text-left text-sm ${selected
                  ? "bg-[#F4F7FF] text-slate-900"
                  : "bg-white text-slate-700 hover:bg-slate-50"
                  }`}
              >
                <span>{option.label}</span>
                {selected ? <Check className="h-4 w-4 text-slate-500" /> : null}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

type MultiSelectProps = {
  value: string[];
  options: Array<{ value: string; label: string }>;
  onChange: (value: string[]) => void;
  placeholder?: string;
  error?: boolean;
};

function MultiSelect({ value, options, onChange, placeholder = "Select", error = false }: MultiSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOptions = options.filter((opt) => value.includes(opt.value));
  const displayValue =
    selectedOptions.length > 0
      ? selectedOptions.map((opt) => opt.label).join(", ")
      : placeholder;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const handleToggle = () => {
    if (!isOpen && containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = typeof window !== "undefined" ? window.innerHeight - rect.bottom : 0;
      setOpenUp(spaceBelow < DROPDOWN_OPEN_UP_THRESHOLD);
    }
    setIsOpen(!isOpen);
  };

  const toggleOption = (optionValue: string) => {
    if (value.includes(optionValue)) {
      onChange(value.filter((v) => v !== optionValue));
    } else {
      onChange([...value, optionValue]);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        className={`mt-2 flex h-11 w-full items-center justify-between rounded-xl border px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20 ${error ? "border-red-300 bg-red-50" : "border-slate-200 bg-[#F6F8FC]"
          }`}
      >
        <span className={selectedOptions.length > 0 ? "text-slate-700" : "text-slate-400"}>
          {displayValue}
        </span>
        <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div className={`absolute z-40 w-full max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg ${openUp ? "bottom-full mb-1" : "top-full mt-1"}`}>
          {options.map((option) => {
            const selected = value.includes(option.value);
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => toggleOption(option.value)}
                className={`flex w-full items-center justify-between px-3 py-2.5 text-left text-sm ${selected
                  ? "bg-[#F4F7FF] text-slate-900"
                  : "bg-white text-slate-700 hover:bg-slate-50"
                  }`}
              >
                <span>{option.label}</span>
                {selected ? <Check className="h-4 w-4 text-slate-500" /> : null}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function CandidateOnboardingStepTwoPage() {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Field states - in order from image
  const [profilePictureUrl, setProfilePictureUrl] = useState<string>("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [jobRegion, setJobRegion] = useState("");
  const [agentTypes, setAgentTypes] = useState<string[]>([]);
  const [residenceCity, setResidenceCity] = useState("");
  const [availability, setAvailability] = useState("");
  const [employmentScope, setEmploymentScope] = useState<string[]>([]);
  const [employmentType, setEmploymentType] = useState("");
  const [leadTypes, setLeadTypes] = useState<string[]>([]);
  const [baseSalary, setBaseSalary] = useState("");
  const [totalSalary, setTotalSalary] = useState("");
  const [languages, setLanguages] = useState<string[]>([]);
  const [candidateBenefitsPerks, setCandidateBenefitsPerks] = useState<string[]>([]);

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
            jobRegion?: string | null;
            agentType?: string | null;
            residenceCity?: string | null;
            availability?: string | null;
            employmentScope?: string | null;
            employmentType?: string | null;
            leadTypes?: string | null;
            baseSalaryExpectation?: number | null;
            totalSalaryExpectation?: number | null;
            languages?: string | null;
            candidateBenefitsPerks?: string | null;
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
          setError(payload.error ?? "Failed to load onboarding data.");
          return;
        }

        const candidate = payload.candidate;
        const user = payload.user;

        setProfilePictureUrl(candidate.profilePictureUrl ?? "");
        setFirstName(user?.firstName ?? "");
        setLastName(user?.lastName ?? "");
        setPhone(user?.phone ?? "");
        setEmail(user?.email ?? "");
        setJobRegion(candidate.jobRegion ?? "");
        setAgentTypes(parseMultiSelect(candidate.agentType));
        setResidenceCity(candidate.residenceCity ?? "");
        setAvailability(candidate.availability ?? "");
        setEmploymentScope(parseMultiSelect(candidate.employmentScope));
        setEmploymentType(candidate.employmentType ?? "");
        setLeadTypes(parseMultiSelect(candidate.leadTypes));
        setBaseSalary(
          candidate.baseSalaryExpectation != null ? String(candidate.baseSalaryExpectation) : "",
        );
        setTotalSalary(
          candidate.totalSalaryExpectation != null ? String(candidate.totalSalaryExpectation) : "",
        );
        setLanguages(parseMultiSelect(candidate.languages));
        setCandidateBenefitsPerks(parseMultiSelect(candidate.candidateBenefitsPerks));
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

  const handlePhotoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("File size must be less than 5MB");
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
        throw new Error("Upload failed");
      }

      const data = (await response.json()) as { url: string };
      setProfilePictureUrl(data.url);
      toast.success("Profile photo uploaded successfully");
    } catch {
      toast.error("Failed to upload profile photo");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const parseOptionalNumber = (value: string) => {
    const normalized = value.replace(/,/g, "").trim();
    if (!normalized) {
      return null;
    }

    const parsed = Number(normalized);
    if (!Number.isFinite(parsed)) {
      return null;
    }

    return Math.max(0, Math.round(parsed));
  };

  const allRequiredComplete = useMemo(() => {
    return (
      profilePictureUrl.trim().length > 0 &&
      firstName.trim().length > 0 &&
      lastName.trim().length > 0 &&
      phone.trim().length > 0 &&
      email.trim().length > 0 &&
      jobRegion.trim().length > 0 &&
      agentTypes.length > 0 &&
      availability.trim().length > 0 &&
      employmentScope.length > 0 &&
      employmentType.trim().length > 0 &&
      leadTypes.length > 0 &&
      baseSalary.trim().length > 0 &&
      totalSalary.trim().length > 0 &&
      languages.length > 0
    );
  }, [
    profilePictureUrl,
    firstName,
    lastName,
    phone,
    email,
    jobRegion,
    agentTypes,
    availability,
    employmentScope,
    employmentType,
    leadTypes,
    baseSalary,
    totalSalary,
    languages,
  ]);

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
          jobRegion: jobRegion || null,
          agentType: serializeMultiSelect(agentTypes) || null,
          residenceCity: residenceCity || null,
          availability: availability || null,
          employmentScope: serializeMultiSelect(employmentScope) || null,
          employmentType: employmentType || null,
          leadTypes: serializeMultiSelect(leadTypes) || null,
          baseSalaryExpectation: parseOptionalNumber(baseSalary),
          totalSalaryExpectation: parseOptionalNumber(totalSalary),
          languages: serializeMultiSelect(languages) || null,
          candidateBenefitsPerks: serializeMultiSelect(candidateBenefitsPerks) || null,
        }),
      });

      const payload = (await response.json()) as { error?: string };

      if (response.status === 401) {
        router.push("/");
        return;
      }

      if (!response.ok) {
        setError(payload.error ?? "Failed to save step 2.");
        return;
      }

      router.push("/onboarding/candidate/step-3");
    } catch {
      setError("Unexpected network error while saving step 2.");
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

  const progressPercent = "50%";

  return (
    <div className="min-h-screen bg-[#F7F8FB] text-slate-900">
      <div className="flex min-h-screen flex-col lg:flex-row">
        <section className="flex flex-1 flex-col px-8 py-10 sm:px-14 lg:px-16">
          <div className="flex items-center justify-start">
            <span className="text-[28px] font-semibold tracking-tight text-[#0b133a]" dir="ltr">
              clever<span className="text-[#2146f5]">.</span>
            </span>
          </div>

          <div className="mx-auto mt-12 w-full max-w-[760px] text-left">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-slate-500">
              Step 2 - Profile Information
            </p>
            <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">
              Complete your profile
            </h1>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              Fill in all required fields to continue.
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
                  <RequiredFieldLabel>Add Profile Photo</RequiredFieldLabel>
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
                            alt="Profile"
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96'%3E%3Crect fill='%23e9d5ff' width='96' height='96'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' fill='%2394a3b8' font-size='12'%3EPhoto%3C/text%3E%3C/svg%3E";
                            }}
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center">
                            <span className="text-lg font-medium text-purple-300">Photo</span>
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
                    <p className="mt-3 text-xs text-slate-500">PNG, JPG, GIF or WEBP (max. 5MB)</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <RequiredFieldLabel>First Name</RequiredFieldLabel>
                    <input
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="e.g. John"
                    />
                  </div>

                  <div>
                    <RequiredFieldLabel>Last Name</RequiredFieldLabel>
                    <input
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="e.g. Doe"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <RequiredFieldLabel>Phone Number</RequiredFieldLabel>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="e.g. 0501234567"
                    />
                    <p className="mt-1 text-xs text-slate-500">Prefilled from signup, editable</p>
                  </div>

                  <div>
                    <RequiredFieldLabel>Email Address</RequiredFieldLabel>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="e.g. john@example.com"
                    />
                    <p className="mt-1 text-xs text-slate-500">Prefilled from signup, editable</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <RequiredFieldLabel>Job Region</RequiredFieldLabel>
                    <Select
                      value={jobRegion}
                      options={JOB_REGION_OPTIONS}
                      onChange={setJobRegion}
                      placeholder="Select region"
                    />
                  </div>

                  <div>
                    <RequiredFieldLabel>Sales Agent Type</RequiredFieldLabel>
                    <MultiSelect
                      value={agentTypes}
                      options={SALES_INTERACTION_FORMAT_OPTIONS}
                      onChange={setAgentTypes}
                      placeholder="Select agent types"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-slate-700">City of Residence</label>
                    <input
                      value={residenceCity}
                      onChange={(e) => setResidenceCity(e.target.value)}
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="e.g. Tel Aviv"
                    />
                  </div>

                  <div>
                    <RequiredFieldLabel>Availability to Start Work</RequiredFieldLabel>
                    <Select
                      value={availability}
                      options={AVAILABILITY_OPTIONS}
                      onChange={setAvailability}
                      placeholder="Select availability"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <RequiredFieldLabel>Employment Scope</RequiredFieldLabel>
                    <MultiSelect
                      value={employmentScope}
                      options={EMPLOYMENT_SCOPE_OPTIONS}
                      onChange={setEmploymentScope}
                      placeholder="Select employment scope"
                    />
                  </div>

                  <div>
                    <RequiredFieldLabel>Employment Type</RequiredFieldLabel>
                    <Select
                      value={employmentType}
                      options={EMPLOYMENT_TYPE_OPTIONS}
                      onChange={setEmploymentType}
                      placeholder="Select employment type"
                    />
                  </div>
                </div>


                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <RequiredFieldLabel>Lead Origin / Lead Type(s)</RequiredFieldLabel>
                    <MultiSelect
                      value={leadTypes}
                      options={LEAD_ORIGIN_OPTIONS}
                      onChange={setLeadTypes}
                      placeholder="Select lead types"
                    />
                  </div>

                  <div>
                    <RequiredFieldLabel>Base Salary Expectation (Min)</RequiredFieldLabel>
                    <input
                      type="number"
                      value={baseSalary}
                      onChange={(e) => setBaseSalary(e.target.value)}
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="e.g. 12000"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <RequiredFieldLabel>Total Compensation Expectation (Min)</RequiredFieldLabel>
                    <input
                      type="number"
                      value={totalSalary}
                      onChange={(e) => setTotalSalary(e.target.value)}
                      className="mt-2 h-11 w-full rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
                      placeholder="e.g. 18000"
                    />
                  </div>

                  <div>
                    <RequiredFieldLabel>Languages</RequiredFieldLabel>
                    <MultiSelect
                      value={languages}
                      options={LANGUAGE_OPTIONS}
                      onChange={setLanguages}
                      placeholder="Select languages"
                    />
                  </div>
                </div>





                <div>
                  <label className="text-sm font-medium text-slate-700">
                    Benefits / Perks (Candidate Preferences)
                  </label>
                  <MultiSelect
                    value={candidateBenefitsPerks}
                    options={CANDIDATE_BENEFITS_PERKS_OPTIONS}
                    onChange={setCandidateBenefitsPerks}
                    placeholder="Select benefits/perks"
                  />
                  <p className="mt-1 text-xs text-slate-500">Multi-select (tag-style preferred)</p>
                </div>
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6">
                {loading ? (
                  <p className="text-xs text-slate-500">Loading saved data...</p>
                ) : null}
                <button
                  type="button"
                  disabled={!allRequiredComplete || saving}
                  onClick={handleContinue}
                  className={`ml-auto inline-flex items-center justify-center rounded-full px-10 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-70 cursor-pointer ${allRequiredComplete
                    ? "bg-[#2146f5]"
                    : "bg-slate-300 text-slate-600"
                    }`}
                >
                  {saving ? "Saving..." : "Continue"}
                </button>
              </div>
            </div>
          </div>
        </section>

        <aside className="relative flex min-h-[320px] flex-[0_0_38%] items-start justify-end overflow-hidden bg-gradient-to-b from-[#171a3f] to-[#0c1030] px-10 py-12 text-white lg:sticky lg:top-0 lg:self-start lg:h-screen lg:min-h-0">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(96,106,194,0.45),transparent_55%)]" />
          <div className="pointer-events-none absolute inset-0 opacity-30 bg-[repeating-conic-gradient(from_210deg_at_0%_0%,rgba(255,255,255,0.12)_0deg,rgba(255,255,255,0.12)_6deg,transparent_6deg,transparent_16deg)]" />

          <div className="relative z-10 ml-auto flex w-full max-w-sm flex-col items-end gap-6 text-right">
            <div className="mt-6 w-full">
              <div className="h-[6px] w-full rounded-full bg-white/80">
                <div
                  className="ml-auto h-[6px] rounded-full bg-[#12C7B1] transition-[width]"
                  style={{ width: progressPercent }}
                />
              </div>
            </div>
            <p className="text-sm font-medium text-white/80">
              Step 2 of 4
            </p>
            <div className="w-full space-y-2">
              <p className="text-[26px] font-semibold">Complete your profile</p>
              <p className="text-base text-white/80">
                Fill in all required fields to continue.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
