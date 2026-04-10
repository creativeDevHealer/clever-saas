/**
 * When a candidate enables "current employer anonymous", employers see masked values
 * (asterisks matching the length of the hidden text).
 */

export type EmployerVisibleUserNames = {
  fullName: string;
  firstName: string | null;
  lastName: string | null;
};

type UserNameSlice = {
  fullName: string;
  firstName?: string | null;
  lastName?: string | null;
};

/** Replaces each character with * (empty string if value is empty). */
export function maskWithStars(value: string): string {
  if (!value) return "";
  return "*".repeat(value.length);
}

/** True when the string is non-empty and only asterisks (employer privacy mask). */
export function isPrivacyMaskString(value: string | null | undefined): boolean {
  return typeof value === "string" && value.length > 0 && /^\*+$/.test(value);
}

function getRealLastNameString(user: UserNameSlice): string {
  const fromField = user.lastName?.trim();
  if (fromField) return fromField;
  const parts = user.fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length > 1) return parts.slice(1).join(" ");
  return "";
}

function getRealFirstNameString(user: UserNameSlice): string {
  const fromField = user.firstName?.trim();
  if (fromField) return fromField;
  const parts = user.fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length > 1) return parts[0];
  return "";
}

/**
 * Masks full name as "First *****" and last name as stars matching real last-name length.
 * Single-word full name (no separate last name in DB) is fully masked to one block of stars.
 */
export function buildEmployerMaskedIdentity(user: UserNameSlice): EmployerVisibleUserNames {
  const parts = user.fullName.trim().split(/\s+/).filter(Boolean);
  const realLast = getRealLastNameString(user);
  const realFirst = getRealFirstNameString(user);

  if (parts.length === 1 && !user.lastName?.trim()) {
    const w = parts[0];
    const masked = maskWithStars(w);
    return {
      fullName: masked || "*",
      firstName: null,
      lastName: masked || "*",
    };
  }

  if (!realLast) {
    return {
      fullName: "*",
      firstName: realFirst || null,
      lastName: "*",
    };
  }

  const maskedLast = maskWithStars(realLast);
  const first = realFirst || parts[0] || "";
  const fullName = first ? `${first} ${maskedLast}` : maskedLast;

  return {
    fullName,
    firstName: first || null,
    lastName: maskedLast,
  };
}

export function applyEmployerPrivacyToUserFields(
  user: UserNameSlice,
  privacyRestricted: boolean,
): EmployerVisibleUserNames {
  if (!privacyRestricted) {
    return {
      fullName: user.fullName,
      firstName: user.firstName ?? null,
      lastName: user.lastName ?? null,
    };
  }
  return buildEmployerMaskedIdentity(user);
}

export function redactPhoneForEmployer(
  phone: string | null | undefined,
  privacyRestricted: boolean,
): string | null {
  if (!privacyRestricted) return phone ?? null;
  if (!phone?.trim()) return null;
  return maskWithStars(phone);
}

export function redactEmailForEmployer(
  email: string | null | undefined,
  privacyRestricted: boolean,
): string | null {
  if (!privacyRestricted) return email ?? null;
  if (!email?.trim()) return null;
  return maskWithStars(email);
}

export function redactCurrentEmployerCompanyName(
  companyName: string,
  isCurrent: boolean,
  privacyRestricted: boolean,
): string {
  if (!privacyRestricted || !isCurrent) return companyName;
  return maskWithStars(companyName);
}
