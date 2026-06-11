-- Platform-wide admin settings (singleton row, id = 'singleton').
-- Holds the admin-scheduled free→paid candidate-DB switch date and a
-- latch column so the T-2 announcement (PRD §3.2) fires exactly once.
CREATE TABLE "PlatformSetting" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "dbPricingSwitchAt" TIMESTAMP(3),
    "dbPricingSwitchNotifiedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformSetting_pkey" PRIMARY KEY ("id")
);
