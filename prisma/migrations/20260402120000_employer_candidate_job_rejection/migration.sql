-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'REJECTION';

-- CreateTable
CREATE TABLE "EmployerCandidateJobRejection" (
    "id" TEXT NOT NULL,
    "employerId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "jobId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmployerCandidateJobRejection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "EmployerCandidateJobRejection_employerId_candidateId_jobId_key" ON "EmployerCandidateJobRejection"("employerId", "candidateId", "jobId");

-- CreateIndex
CREATE INDEX "EmployerCandidateJobRejection_candidateId_idx" ON "EmployerCandidateJobRejection"("candidateId");

-- CreateIndex
CREATE INDEX "EmployerCandidateJobRejection_jobId_idx" ON "EmployerCandidateJobRejection"("jobId");

-- AddForeignKey
ALTER TABLE "EmployerCandidateJobRejection" ADD CONSTRAINT "EmployerCandidateJobRejection_employerId_fkey" FOREIGN KEY ("employerId") REFERENCES "EmployerProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployerCandidateJobRejection" ADD CONSTRAINT "EmployerCandidateJobRejection_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "CandidateProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployerCandidateJobRejection" ADD CONSTRAINT "EmployerCandidateJobRejection_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "JobPosting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployerCandidateJobRejection" ADD CONSTRAINT "EmployerCandidateJobRejection_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
