import { beforeEach, describe, expect, it, vi } from "vitest";

const findUniqueMock = vi.fn();
const compareMock = vi.fn();
const setSessionCookieMock = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: findUniqueMock,
    },
  },
}));

vi.mock("bcryptjs", () => ({
  default: {
    compare: compareMock,
  },
}));

vi.mock("@/lib/auth", () => ({
  setSessionCookie: setSessionCookieMock,
}));

describe("POST /api/auth/login", () => {
  beforeEach(() => {
    findUniqueMock.mockReset();
    compareMock.mockReset();
    setSessionCookieMock.mockReset();
  });

  it("returns 401 for invalid credentials", async () => {
    findUniqueMock.mockResolvedValue(null);

    const { POST } = await import("@/app/api/auth/login/route");
    const response = await POST(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "test@example.com", password: "password123" }),
      }),
    );

    const payload = (await response.json()) as { error?: string };
    expect(response.status).toBe(401);
    expect(payload.error).toBe("Invalid credentials");
    expect(setSessionCookieMock).not.toHaveBeenCalled();
  });

  it("returns onboarding route for incomplete candidate", async () => {
    findUniqueMock.mockResolvedValue({
      id: "user_1",
      role: "CANDIDATE",
      fullName: "Test User",
      email: "test@example.com",
      passwordHash: "hashed-password",
      candidate: {
        onboardingCompleted: false,
        onboardingStep: 3,
      },
      employer: null,
    });
    compareMock.mockResolvedValue(true);
    setSessionCookieMock.mockResolvedValue(undefined);

    const { POST } = await import("@/app/api/auth/login/route");
    const response = await POST(
      new Request("http://localhost/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "test@example.com", password: "password123" }),
      }),
    );

    const payload = (await response.json()) as { dashboardRoute?: string };
    expect(response.status).toBe(200);
    expect(payload.dashboardRoute).toBe("/onboarding/candidate/step-3");
    expect(setSessionCookieMock).toHaveBeenCalledTimes(1);
  });
});
