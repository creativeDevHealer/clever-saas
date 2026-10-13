import { describe, expect, it } from "vitest";

import { computeApplyReminderState, hoursUntil } from "@/lib/apply-reminder-rules";

const H = 60 * 60 * 1000;
const now = new Date("2026-10-13T12:00:00.000Z").getTime();
const ago = (hours: number) => new Date(now - hours * H).toISOString();

describe("computeApplyReminderState", () => {
  it("is not_live for non-live jobs", () => {
    expect(
      computeApplyReminderState({ isLive: false, publishedAt: ago(100), summary: null }, now).status,
    ).toBe("not_live");
  });

  it("is too_early before 24h live", () => {
    const s = computeApplyReminderState({ isLive: true, publishedAt: ago(23), summary: null }, now);
    expect(s.status).toBe("too_early");
    expect(hoursUntil(s.availableAt, now)).toBe(1);
  });

  it("is available after 24h with no sends", () => {
    expect(
      computeApplyReminderState({ isLive: true, publishedAt: ago(24), summary: null }, now).status,
    ).toBe("available");
  });

  it("enforces 48h cooldown between sends", () => {
    const summary = { sentCount: 1, freeSentCount: 1, lastSentAt: ago(10) };
    const s = computeApplyReminderState({ isLive: true, publishedAt: ago(40), summary }, now);
    expect(s.status).toBe("cooldown");
    expect(hoursUntil(s.availableAt, now)).toBe(38);
    expect(
      computeApplyReminderState(
        { isLive: true, publishedAt: ago(80), summary: { ...summary, lastSentAt: ago(48) } },
        now,
      ).status,
    ).toBe("available");
  });

  it("is exhausted after 2 free sends", () => {
    const summary = { sentCount: 2, freeSentCount: 2, lastSentAt: ago(100) };
    expect(
      computeApplyReminderState({ isLive: true, publishedAt: ago(200), summary }, now).status,
    ).toBe("exhausted");
  });
});
