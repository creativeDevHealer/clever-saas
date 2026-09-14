/**
 * Audit-trail vocabulary shared by the server routes and the client-side
 * admin pages (PRD §11).
 *
 * This lives apart from `lib/admin-audit.ts` on purpose: that module
 * imports the Prisma client, and the audit page is a client component. If
 * the filter dropdowns pulled their options from there, the bundler would
 * follow the import and drag Prisma into the browser bundle.
 */

/**
 * Kinds of record an audit entry can point at (PRD §11.2). Stored as a
 * plain String column rather than a Postgres enum so a new phase can add
 * a target kind without a migration — this union is the source of truth
 * for what the admin filter offers.
 */
export type AdminAuditTargetType =
  | "USER"
  | "EMPLOYER"
  | "CANDIDATE"
  | "JOB"
  | "COUPON"
  | "SUBSCRIPTION"
  | "CUSTOM_DEAL"
  | "DISCOUNT"
  | "REPORT"
  | "SETTING"
  | "TEMPLATE";

export const ADMIN_AUDIT_TARGET_TYPES: AdminAuditTargetType[] = [
  "USER",
  "EMPLOYER",
  "CANDIDATE",
  "JOB",
  "COUPON",
  "SUBSCRIPTION",
  "CUSTOM_DEAL",
  "DISCOUNT",
  "REPORT",
  "SETTING",
  "TEMPLATE",
];

/**
 * Every action the panel can record, grouped the way PRD §11.1 lists them.
 * Keep this exhaustive: the audit page's "Action type" filter is built
 * from it, so an action missing here is an action nobody can filter for.
 */
export const ADMIN_AUDIT_ACTIONS = {
  // Admin-side record creation (candidates, employers and jobs created
  // from the panel instead of through public registration / the employer
  // dashboard).
  CANDIDATE_CREATED: "Candidate created by admin",
  EMPLOYER_CREATED: "Employer created by admin",
  JOB_CREATED: "Job created by admin",

  // Phase 1
  EMPLOYER_STATUS_CHANGE: "Employer status changed",
  EMPLOYER_EDIT: "Employer edited",
  CANDIDATE_STATUS_CHANGE: "Candidate status changed",
  CANDIDATE_EDIT: "Candidate edited",
  CANDIDATE_ASSESSMENT_RESET: "Sales assessment reset",
  JOB_STATUS_CHANGE: "Job status changed",
  JOB_EDIT: "Job edited",

  // §3 Employer commercial actions
  FREE_POSTINGS_GRANTED: "Free job postings granted",
  VALIDITY_EXTENDED: "Validity extended",
  EMPLOYER_TAGS_CHANGED: "Employer tags changed",
  EMPLOYER_NOTES_CHANGED: "Employer internal notes changed",

  // §3.4 / §7.5 Permanent discounts
  DISCOUNT_CREATED: "Permanent discount created",
  DISCOUNT_UPDATED: "Permanent discount updated",
  DISCOUNT_REMOVED: "Permanent discount removed",

  // §5 Coupons
  COUPON_CREATED: "Coupon created",
  COUPON_UPDATED: "Coupon updated",
  COUPON_DEACTIVATED: "Coupon deactivated",
  COUPON_REDEEMED: "Coupon redeemed",

  // §6 Custom deals
  CUSTOM_DEAL_CREATED: "Custom deal created",
  CUSTOM_DEAL_UPDATED: "Custom deal updated",
  CUSTOM_DEAL_CANCELLED: "Custom deal cancelled",

  // §7 Billing
  SUBSCRIPTION_CHANGED: "Subscription manually changed",
  CANDIDATE_DB_INCLUDED: "Candidate database include",
  CANDIDATE_DB_EXCLUDED: "Candidate database exclude",

  // §8 Trust & Safety
  REPORT_STATUS_CHANGE: "Report status changed",
  USER_SUSPENDED: "User suspended",
  USER_BANNED: "User banned",
  USER_RESTORED: "User restored",
  USER_DELETED: "User deleted",

  // §10 Settings
  SETTINGS_UPDATED: "System settings updated",
  TEMPLATE_UPDATED: "Template updated",

  // §12 Impersonation
  IMPERSONATION_STARTED: "Impersonation started",
  IMPERSONATION_ENDED: "Impersonation ended",
} as const;

export type AdminAuditAction = keyof typeof ADMIN_AUDIT_ACTIONS;
