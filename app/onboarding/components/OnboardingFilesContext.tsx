"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

type OnboardingFilesContextValue = {
  candidateProfilePictureFile: File | null;
  setCandidateProfilePictureFile: (file: File | null) => void;
  employerLogoFile: File | null;
  setEmployerLogoFile: (file: File | null) => void;
  clearOnboardingFiles: () => void;
};

const OnboardingFilesContext = createContext<OnboardingFilesContextValue | null>(null);

export function OnboardingFilesProvider({ children }: { children: ReactNode }) {
  const [candidateProfilePictureFile, setCandidateProfilePictureFile] = useState<File | null>(null);
  const [employerLogoFile, setEmployerLogoFile] = useState<File | null>(null);

  const clearOnboardingFiles = useCallback(() => {
    setCandidateProfilePictureFile(null);
    setEmployerLogoFile(null);
  }, []);

  const value = useMemo(
    () => ({
      candidateProfilePictureFile,
      setCandidateProfilePictureFile,
      employerLogoFile,
      setEmployerLogoFile,
      clearOnboardingFiles,
    }),
    [candidateProfilePictureFile, employerLogoFile, clearOnboardingFiles],
  );

  return (
    <OnboardingFilesContext.Provider value={value}>{children}</OnboardingFilesContext.Provider>
  );
}

export function useOnboardingFiles() {
  const ctx = useContext(OnboardingFilesContext);
  if (!ctx) {
    throw new Error("useOnboardingFiles requires OnboardingFilesProvider");
  }
  return ctx;
}
