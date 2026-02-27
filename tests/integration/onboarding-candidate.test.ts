import { beforeEach, describe, expect, it, vi } from "vitest";

const requireSessionMock = vi.fn();
const candidateUpdateMock = vi.fn();
const recalculateCandidateMatchesMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  requireSession: requireSessionMock,
  unauthorizedResponse: () => new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 }),
  forbiddenResponse: () => new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 }),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    candidateProfile: {
      update: candidateUpdateMock,
    },
  },
}));

vi.mock("@/lib/match-service", () => ({
  recalculateCandidateMatches: recalculateCandidateMatchesMock,
}));

describe("PATCH /api/onboarding/candidate", () => {
  beforeEach(() => {
    requireSessionMock.mockReset();
    candidateUpdateMock.mockReset();
    recalculateCandidateMatchesMock.mockReset();
  });

  it("persists onboarding step updates for candidates", async () => {
    requireSessionMock.mockResolvedValue({
      user: {
        id: "user_1",
        role: "CANDIDATE",
        candidate: { id: "candidate_1" },
      },
    });

    candidateUpdateMock.mockResolvedValue({
      id: "candidate_1",
      onboardingStep: 3,
      about: "Test",
    });
    recalculateCandidateMatchesMock.mockResolvedValue(undefined);

    const { PATCH } = await import("@/app/api/onboarding/candidate/route");
    const response = await PATCH(
      new Request("http://localhost/api/onboarding/candidate", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          onboardingStep: 3,
          onboardingCompleted: false,
          about: "Test",
        }),
      }),
    );

    const payload = (await response.json()) as { candidate?: { onboardingStep?: number } };
    expect(response.status).toBe(200);
    expect(payload.candidate?.onboardingStep).toBe(3);
    expect(candidateUpdateMock).toHaveBeenCalledWith({
      where: { id: "candidate_1" },
      data: {
        onboardingStep: 3,
        onboardingCompleted: false,
        about: "Test",
      },
    });
    expect(recalculateCandidateMatchesMock).toHaveBeenCalledTimes(1);
  });
});
