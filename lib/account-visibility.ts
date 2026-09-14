import { Prisma, UserStatus } from "@prisma/client";

/**
 * Which accounts other users may see (PRD §8.2).
 *
 * Suspended, banned and deleted accounts are refused at the session guard,
 * but that only locks the user *out* — without these filters their live
 * jobs and candidate profile would still be served to everyone else.
 *
 * The filters key off the account status rather than changing each job or
 * profile, so restoring a suspended account brings everything back exactly
 * as it was. INACTIVE is an operational label only and stays visible.
 */
export const VISIBLE_ACCOUNT_STATUSES: UserStatus[] = [UserStatus.ACTIVE, UserStatus.INACTIVE];

export function isVisibleAccountStatus(status: UserStatus): boolean {
  return VISIBLE_ACCOUNT_STATUSES.includes(status);
}

export const visibleAccountWhere = {
  status: { in: VISIBLE_ACCOUNT_STATUSES },
} satisfies Prisma.UserWhereInput;

/** Jobs whose employer account is visible. Spread into a JobPosting `where`. */
export const visibleEmployerJobWhere = {
  employer: { user: visibleAccountWhere },
} satisfies Prisma.JobPostingWhereInput;

/** Candidate profiles whose account is visible. Spread into a CandidateProfile `where`. */
export const visibleCandidateWhere = {
  user: visibleAccountWhere,
} satisfies Prisma.CandidateProfileWhereInput;
