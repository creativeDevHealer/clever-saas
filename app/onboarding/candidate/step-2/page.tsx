"use client";

import { AlertCircle, Camera, Check, ChevronDown, Loader2, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

const DROPDOWN_OPEN_UP_THRESHOLD = 250;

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
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        className="mt-2 flex h-11 w-full items-center justify-between rounded-xl border border-slate-200 bg-[#F6F8FC] px-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2146f5]/20"
      >
        <span className={selectedOption ? "text-slate-900" : "text-slate-400"}>{displayValue}</span>
        <ChevronDown
          className={`h-4 w-4 text-slate-400 transition-transform duration-200 shrink-0 ${isOpen ? "rotate-180" : ""}`}
        />
      </button>
      {shouldRender && (
        <div
          role="listbox"
          className={`absolute left-0 z-50 w-full max-h-60 overflow-y-auto overflow-x-hidden rounded-xl border border-slate-200 bg-white shadow-[0_10px_30px_rgba(15,23,42,0.15)] transition-all duration-200 ${openUp ? "bottom-full mb-1" : "top-full mt-1"} ${isVisible ? "translate-y-0 opacity-100" : openUp ? "translate-y-2 opacity-0" : "-translate-y-2 opacity-0"}`}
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
                className={`flex w-full items-center justify-between px-3 py-2.5 text-left text-sm transition-colors ${selected ? "bg-[#F4F7FF] text-slate-900 font-medium" : "bg-white text-slate-700 hover:bg-slate-50"}`}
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

/** Israeli cities (official and common localities), sorted A–Z */
const ISRAELI_CITIES: AnimatedSelectOption[] = [
  { value: "Acre", label: "Acre" },
  { value: "Afula", label: "Afula" },
  { value: "Arad", label: "Arad" },
  { value: "Ariel", label: "Ariel" },
  { value: "Ashdod", label: "Ashdod" },
  { value: "Ashkelon", label: "Ashkelon" },
  { value: "Baqa al-Gharbiyye", label: "Baqa al-Gharbiyye" },
  { value: "Bat Yam", label: "Bat Yam" },
  { value: "Beersheba", label: "Beersheba" },
  { value: "Beit She'an", label: "Beit She'an" },
  { value: "Beit Shemesh", label: "Beit Shemesh" },
  { value: "Bnei Brak", label: "Bnei Brak" },
  { value: "Dimona", label: "Dimona" },
  { value: "Eilat", label: "Eilat" },
  { value: "Elad", label: "Elad" },
  { value: "Givatayim", label: "Givatayim" },
  { value: "Givat Shmuel", label: "Givat Shmuel" },
  { value: "Hadera", label: "Hadera" },
  { value: "Haifa", label: "Haifa" },
  { value: "Harish", label: "Harish" },
  { value: "Herzliya", label: "Herzliya" },
  { value: "Hod HaSharon", label: "Hod HaSharon" },
  { value: "Holon", label: "Holon" },
  { value: "Jerusalem", label: "Jerusalem" },
  { value: "Karmiel", label: "Karmiel" },
  { value: "Kfar Saba", label: "Kfar Saba" },
  { value: "Kfar Yona", label: "Kfar Yona" },
  { value: "Kiryat Ata", label: "Kiryat Ata" },
  { value: "Kiryat Bialik", label: "Kiryat Bialik" },
  { value: "Kiryat Gat", label: "Kiryat Gat" },
  { value: "Kiryat Malakhi", label: "Kiryat Malakhi" },
  { value: "Kiryat Motzkin", label: "Kiryat Motzkin" },
  { value: "Kiryat Ono", label: "Kiryat Ono" },
  { value: "Kiryat Shmona", label: "Kiryat Shmona" },
  { value: "Kiryat Yam", label: "Kiryat Yam" },
  { value: "Lod", label: "Lod" },
  { value: "Ma'ale Adumim", label: "Ma'ale Adumim" },
  { value: "Maalot-Tarshiha", label: "Maalot-Tarshiha" },
  { value: "Migdal HaEmek", label: "Migdal HaEmek" },
  { value: "Modi'in-Maccabim-Re'ut", label: "Modi'in-Maccabim-Re'ut" },
  { value: "Nahariya", label: "Nahariya" },
  { value: "Nazareth", label: "Nazareth" },
  { value: "Nesher", label: "Nesher" },
  { value: "Netanya", label: "Netanya" },
  { value: "Netivot", label: "Netivot" },
  { value: "Ofakim", label: "Ofakim" },
  { value: "Or Akiva", label: "Or Akiva" },
  { value: "Or Yehuda", label: "Or Yehuda" },
  { value: "Petah Tikva", label: "Petah Tikva" },
  { value: "Raanana", label: "Raanana" },
  { value: "Rahat", label: "Rahat" },
  { value: "Ramat Gan", label: "Ramat Gan" },
  { value: "Ramat HaSharon", label: "Ramat HaSharon" },
  { value: "Ramla", label: "Ramla" },
  { value: "Rehovot", label: "Rehovot" },
  { value: "Rishon LeZion", label: "Rishon LeZion" },
  { value: "Rosh HaAyin", label: "Rosh HaAyin" },
  { value: "Safed", label: "Safed" },
  { value: "Sakhnin", label: "Sakhnin" },
  { value: "Sderot", label: "Sderot" },
  { value: "Tamra", label: "Tamra" },
  { value: "Tel Aviv", label: "Tel Aviv" },
  { value: "Tiberias", label: "Tiberias" },
  { value: "Tira", label: "Tira" },
  { value: "Tirat Carmel", label: "Tirat Carmel" },
  { value: "Um al-Fahm", label: "Um al-Fahm" },
  { value: "Yavne", label: "Yavne" },
  { value: "Yehud-Monosson", label: "Yehud-Monosson" },
  { value: "Yokneam", label: "Yokneam" },
  { value: "Zikhron Ya'akov", label: "Zikhron Ya'akov" },
];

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
  const [residenceCity, setResidenceCity] = useState("");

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
        setResidenceCity(candidate.residenceCity ?? "");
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

  const allRequiredComplete = useMemo(() => {
    return (
      profilePictureUrl.trim().length > 0 &&
      firstName.trim().length > 0 &&
      lastName.trim().length > 0 &&
      phone.trim().length > 0 &&
      email.trim().length > 0 &&
      residenceCity.trim().length > 0
    );
  }, [profilePictureUrl, firstName, lastName, phone, email, residenceCity]);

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
          residenceCity: residenceCity.trim() || null,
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

  const totalSteps = 5;
  const currentStep = 2;
  const stepsRemaining = totalSteps - currentStep;
  const progressPercent = `${(currentStep / totalSteps) * 100}%`;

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

          <div className="mx-auto mt-8 w-full max-w-[760px]">
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm font-medium text-slate-600">Step 2 of 5</p>
              <p className="text-sm font-medium text-slate-500">{stepsRemaining} steps remaining</p>
            </div>
            <div className="mt-2 h-[6px] w-full rounded-full bg-slate-200">
              <div className="h-[6px] rounded-full bg-[#12C7B1] transition-[width]" style={{ width: progressPercent }} />
            </div>
          </div>

          <div className="mx-auto mt-8 w-full max-w-[760px] text-left">
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-slate-500">
              Step 2 - Personal & contact
            </p>
            <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">
              Your name and contact details
            </h1>
            <p className="mt-3 text-sm leading-7 text-slate-600">
              Add a profile photo, name, phone, email, and city of residence.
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

                <div>
                  <RequiredFieldLabel>City of Residence</RequiredFieldLabel>
                  <AnimatedSelect
                    value={residenceCity}
                    options={ISRAELI_CITIES}
                    onChange={setResidenceCity}
                    placeholder="Select city"
                    aria-label="City of Residence"
                  />
                </div>
              </div>

              <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-6">
                {loading ? (
                  <p className="text-xs text-slate-500">Loading saved data...</p>
                ) : null}
                <div className="ml-auto flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => router.push("/onboarding")}
                    className="inline-flex items-center justify-center rounded-full border border-[#2146f5] px-10 py-3 text-sm font-semibold text-[#2146f5] cursor-pointer"
                  >
                    Back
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
                    {saving ? "Saving..." : "Continue"}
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
              <p className="text-[26px] font-semibold">Personal & contact</p>
              <p className="text-base text-white/80">
                Your name, contact details, and city of residence.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
