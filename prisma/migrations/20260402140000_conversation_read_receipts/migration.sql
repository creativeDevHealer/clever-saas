ALTER TABLE "Conversation" ADD COLUMN IF NOT EXISTS "candidateLastReadAt" TIMESTAMP(3);
ALTER TABLE "Conversation" ADD COLUMN IF NOT EXISTS "employerLastReadAt" TIMESTAMP(3);

UPDATE "Conversation"
SET
  "candidateLastReadAt" = COALESCE("candidateLastReadAt", "updatedAt"),
  "employerLastReadAt" = COALESCE("employerLastReadAt", "updatedAt")
WHERE "candidateLastReadAt" IS NULL OR "employerLastReadAt" IS NULL;
