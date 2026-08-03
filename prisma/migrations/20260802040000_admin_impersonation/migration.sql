-- Admin Panel Phase 2 — Batch E: view-as-user / impersonation (PRD §12).
--
-- Read-only by design: writes are refused for the whole session, so there
-- is no "allow writes" column yet. Every entry carries a mandatory reason
-- and is closed out by `endedAt`.

CREATE TABLE "ImpersonationSession" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "targetUserId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "ImpersonationSession_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ImpersonationSession_token_key" ON "ImpersonationSession"("token");
CREATE INDEX "ImpersonationSession_adminId_startedAt_idx"
    ON "ImpersonationSession"("adminId", "startedAt" DESC);
CREATE INDEX "ImpersonationSession_targetUserId_startedAt_idx"
    ON "ImpersonationSession"("targetUserId", "startedAt" DESC);
CREATE INDEX "ImpersonationSession_endedAt_idx" ON "ImpersonationSession"("endedAt");

ALTER TABLE "ImpersonationSession" ADD CONSTRAINT "ImpersonationSession_adminId_fkey"
    FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ImpersonationSession" ADD CONSTRAINT "ImpersonationSession_targetUserId_fkey"
    FOREIGN KEY ("targetUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
