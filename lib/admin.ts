import { UserStatus } from "@prisma/client";

/**
 * Status shown in the admin panel for an employer/candidate account.
 * SUSPENDED, BANNED, INACTIVE and DELETED come straight from `User.status`;
 * an ACTIVE account whose profile hasn't finished onboarding is surfaced as
 * ONBOARDING ("draft / incomplete onboarding" in the PRD).
 */
export type AdminAccountStatus =
  | "ACTIVE"
  | "INACTIVE"
  | "SUSPENDED"
  | "BANNED"
  | "DELETED"
  | "ONBOARDING";

export function deriveAccountStatus(
  status: UserStatus,
  onboardingCompleted: boolean,
): AdminAccountStatus {
  if (status !== UserStatus.ACTIVE) return status;
  return onboardingCompleted ? "ACTIVE" : "ONBOARDING";
}

/** Parse a yyyy-mm-dd (or ISO) query param into a Date, or undefined. */
export function parseDateParam(value: string | null): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/** Parse a yes/no style boolean filter ("1"/"true"/"yes" vs "0"/"false"/"no"). */
export function parseBoolParam(value: string | null): boolean | undefined {
  if (value === null || value === "") return undefined;
  const normalized = value.toLowerCase();
  if (["1", "true", "yes"].includes(normalized)) return true;
  if (["0", "false", "no"].includes(normalized)) return false;
  return undefined;
}
