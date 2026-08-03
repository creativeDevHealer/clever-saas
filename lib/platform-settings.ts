import { prisma } from "./prisma";

/**
 * System settings (PRD §10) — values that should be changeable without a
 * deployment.
 *
 * Read path: `getPlatformSettings()` returns the singleton row, filling in
 * defaults if it doesn't exist yet. The result is cached in-process for a
 * short TTL because the matching engine consults thresholds inside loops
 * and must not issue a query per candidate. The TTL is deliberately short
 * so an admin's change takes effect within a minute without a restart.
 *
 * Defaults here match the constants the code used before these became
 * configurable, so an untouched deployment behaves exactly as it did.
 */

export type PlatformSettings = {
  // §10.1 matching
  matchDisplayThreshold: number | null;
  highMatchAlertThreshold: number;
  salaryTolerancePercent: number;
  // §10.2 notifications
  dailyDigestHour: number;
  jobExpiryAlertDays: number[];
  matchingNotificationThreshold: number;
  profileNudgeDelayHours: number;
  // §10.3 candidate database
  candidateDbPaid: boolean;
  dbPricingSwitchAt: Date | null;
  dbSwitchBroadcastDaysBefore: number;
};

export const PLATFORM_SETTING_DEFAULTS: PlatformSettings = {
  matchDisplayThreshold: null,
  highMatchAlertThreshold: 70,
  salaryTolerancePercent: 20,
  dailyDigestHour: 8,
  jobExpiryAlertDays: [3, 1],
  matchingNotificationThreshold: 70,
  profileNudgeDelayHours: 24,
  candidateDbPaid: false,
  dbPricingSwitchAt: null,
  dbSwitchBroadcastDaysBefore: 2,
};

const CACHE_TTL_MS = 60_000;

// Persist across HMR reloads in dev, matching the pattern in lib/auth.ts.
const globalForSettings = globalThis as unknown as {
  __cleverPlatformSettings?: { expiresAt: number; value: PlatformSettings };
};

/** Drop the cache so the next read sees a just-saved change immediately. */
export function invalidatePlatformSettings(): void {
  globalForSettings.__cleverPlatformSettings = undefined;
}

export async function getPlatformSettings(): Promise<PlatformSettings> {
  const cached = globalForSettings.__cleverPlatformSettings;
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  try {
    const row = await prisma.platformSetting.findUnique({ where: { id: "singleton" } });
    const value: PlatformSettings = row
      ? {
          matchDisplayThreshold: row.matchDisplayThreshold,
          highMatchAlertThreshold: row.highMatchAlertThreshold,
          salaryTolerancePercent: row.salaryTolerancePercent,
          dailyDigestHour: row.dailyDigestHour,
          jobExpiryAlertDays: row.jobExpiryAlertDays,
          matchingNotificationThreshold: row.matchingNotificationThreshold,
          profileNudgeDelayHours: row.profileNudgeDelayHours,
          candidateDbPaid: row.candidateDbPaid,
          dbPricingSwitchAt: row.dbPricingSwitchAt,
          dbSwitchBroadcastDaysBefore: row.dbSwitchBroadcastDaysBefore,
        }
      : PLATFORM_SETTING_DEFAULTS;

    globalForSettings.__cleverPlatformSettings = {
      expiresAt: Date.now() + CACHE_TTL_MS,
      value,
    };
    return value;
  } catch (err) {
    // A settings read must never take down a page or a cron. Falling back
    // to the defaults reproduces pre-Phase-2 behaviour, which is the safe
    // failure mode.
    console.error("[platform-settings] read failed, using defaults", err);
    return PLATFORM_SETTING_DEFAULTS;
  }
}

/**
 * Threshold at or above which a new match is worth notifying about
 * (PRD §10.2). Falls back to the default if settings can't be read.
 */
export async function getMatchNotificationThreshold(): Promise<number> {
  return (await getPlatformSettings()).matchingNotificationThreshold;
}
