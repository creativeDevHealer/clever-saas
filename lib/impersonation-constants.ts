/**
 * Edge-safe impersonation constants (PRD §12).
 *
 * Kept apart from lib/impersonation.ts because proxy.ts runs on the edge
 * runtime and that module imports Prisma and node:crypto — importing it
 * there would pull both into the edge bundle and fail the build.
 */

export const IMPERSONATION_COOKIE = "clever_impersonation";

/** Sessions expire on their own so a forgotten tab can't stay open forever. */
export const IMPERSONATION_MAX_SESSION_MS = 60 * 60 * 1000;
