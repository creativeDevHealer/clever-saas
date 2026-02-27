-- CreateTable
CREATE TABLE "EmployerCandidateFavorite" (
    "id" TEXT NOT NULL,
    "employerId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployerCandidateFavorite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EmployerCandidateFavorite_employerId_candidateId_key" ON "EmployerCandidateFavorite"("employerId", "candidateId");

-- CreateIndex
CREATE INDEX "EmployerCandidateFavorite_candidateId_idx" ON "EmployerCandidateFavorite"("candidateId");

-- AddForeignKey
ALTER TABLE "EmployerCandidateFavorite" ADD CONSTRAINT "EmployerCandidateFavorite_employerId_fkey" FOREIGN KEY ("employerId") REFERENCES "EmployerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployerCandidateFavorite" ADD CONSTRAINT "EmployerCandidateFavorite_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "CandidateProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
