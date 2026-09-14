import { JobStatus, UserRole, UserStatus } from "@prisma/client";

import { applyEmployerBillingAction } from "./account-billing";
import type { AdminAuditTargetType } from "./admin-audit-constants";
import { logAdminAction } from "./admin-audit";
import { invalidateSessionCache } from "./auth";
import { prisma } from "./prisma";
import { getSupabaseAdminClient, getSupabaseStorageBucket } from "./supabase-admin";

/**
 * Admin account deletion.
 *
 * "Delete" erases the person, not the row. Payment orders and invoices
 * cascade from User / EmployerProfile, so a hard delete would take the
 * financial history with it — and accounting records must be retained. The
 * account is anonymised in place instead:
 *
 *   - login removed (Supabase auth user deleted, authUserId cleared), so the
 *     email is free for a new signup afterwards;
 *   - personal fields blanked and uploaded files removed from storage;
 *   - employer: jobs closed, recurring billing cancelled;
 *   - candidate: experience, assessment, matches and shortlists removed;
 *   - status set to DELETED, which every visibility filter excludes.
 *
 * Kept: payment orders, invoices, the audit trail, messages and support
 * threads (the other party's history too), all under the anonymised name.
 * There is no undo.
 */

export const DELETED_USER_NAME = "Deleted user";
const DELETED_EMPLOYER_NAME = "Deleted employer";

type DeletionResult =
  | { ok: true; label: string; warnings: string[] }
  | { ok: false; code: 400 | 404; error: string };

export async function deleteUserAccount(input: {
  adminId: string;
  targetUserId: string;
  reason: string;
}): Promise<DeletionResult> {
  const reason = input.reason.trim();
  if (!reason) return { ok: false, code: 400, error: "A reason is required to delete an account." };

  const user = await prisma.user.findUnique({
    where: { id: input.targetUserId },
    select: {
      id: true,
      role: true,
      status: true,
      fullName: true,
      email: true,
      authUserId: true,
      employer: { select: { id: true, companyName: true } },
      candidate: { select: { id: true } },
    },
  });

  if (!user) return { ok: false, code: 404, error: "User not found" };
  // Same rule as moderation: removing an admin is a deliberate database
  // operation, not a panel action.
  if (user.role === UserRole.ADMIN) {
    return { ok: false, code: 400, error: "Admin accounts cannot be deleted from the panel." };
  }
  if (user.status === UserStatus.DELETED) {
    return { ok: false, code: 400, error: "This account is already deleted." };
  }

  const label = user.employer?.companyName ?? user.fullName ?? user.email;
  const employerId = user.employer?.id ?? null;
  const candidateId = user.candidate?.id ?? null;
  const warnings: string[] = [];

  // Before the anonymisation, while the subscription rows still read as live.
  if (employerId) {
    warnings.push(...(await applyEmployerBillingAction(employerId, "cancel")).warnings);
  }

  const now = new Date();
  await prisma.$transaction(
    async (tx) => {
      if (employerId) {
        await tx.jobPosting.updateMany({
          where: {
            employerId,
            status: { in: [JobStatus.LIVE, JobStatus.PENDING_PAYMENT, JobStatus.DRAFT] },
          },
          data: { status: JobStatus.CLOSED },
        });
        await tx.candidateJobMatch.deleteMany({ where: { job: { employerId } } });
        await tx.employerProfile.update({
          where: { id: employerId },
          data: {
            companyName: DELETED_EMPLOYER_NAME,
            contactName: null,
            website: null,
            industry: null,
            companySize: null,
            companyDescription: null,
            businessIdType: null,
            businessIdValue: null,
            billingEmail: null,
            billingAddress: null,
            companyRegistrationDocumentUrl: null,
            companyRegistrationRejectedReason: null,
            logoUrl: null,
            internalNotes: null,
          },
        });
      }

      if (candidateId) {
        await tx.employmentHistory.deleteMany({ where: { candidateId } });
        await tx.candidateAssessment.deleteMany({ where: { candidateId } });
        await tx.candidateJobMatch.deleteMany({ where: { candidateId } });
        await tx.candidateJobFavorite.deleteMany({ where: { candidateId } });
        await tx.candidateJobNotRelevant.deleteMany({ where: { candidateId } });
        await tx.employerCandidateFavorite.deleteMany({ where: { candidateId } });
        await tx.employerCandidateNotRelevant.deleteMany({ where: { candidateId } });
        await tx.candidateProfileView.deleteMany({ where: { candidateId } });
        // Application rows stay for the employer's pipeline counts; only the
        // candidate's free-text note is personal.
        await tx.application.updateMany({ where: { candidateId }, data: { note: null } });
        await tx.candidateProfile.update({
          where: { id: candidateId },
          data: {
            onboardingCompleted: false,
            databaseOptIn: false,
            whatsappConsent: false,
            introVideoVisibleBeforeApply: false,
            profilePictureUrl: null,
            jobRegion: null,
            agentType: null,
            residenceCity: null,
            availability: null,
            employmentScope: null,
            employmentType: null,
            leadTypes: null,
            baseSalaryExpectation: null,
            totalSalaryExpectation: null,
            languages: null,
            candidateBenefitsPerks: null,
            about: null,
            achievements: null,
            resumeUrl: null,
            coverLetterUrl: null,
            introVideoUrl: null,
            salesCallRecordingUrl: null,
            otherFileUrl: null,
            educationInstitution: null,
            educationProgram: null,
            educationStartYear: null,
            educationEndYear: null,
            certificationIssuer: null,
            certificationName: null,
            certificationStartYear: null,
            certificationEndYear: null,
          },
        });
      }

      await tx.notification.deleteMany({ where: { userId: user.id } });
      await tx.notificationPreference.deleteMany({ where: { userId: user.id } });
      await tx.impersonationSession.updateMany({
        where: { targetUserId: user.id, endedAt: null },
        data: { endedAt: now },
      });

      await tx.user.update({
        where: { id: user.id },
        data: {
          // Unique column, so each deleted row needs its own placeholder.
          email: `deleted-${user.id}@deleted.invalid`,
          fullName: DELETED_USER_NAME,
          firstName: null,
          lastName: null,
          phone: null,
          authUserId: null,
          lastActiveAt: null,
          status: UserStatus.DELETED,
          statusReason: reason,
          statusChangedAt: now,
          statusChangedById: input.adminId,
        },
      });
    },
    // Many small statements; the default 5s is tight on the pooled link.
    { maxWait: 10_000, timeout: 30_000 },
  );

  if (user.authUserId) {
    invalidateSessionCache(user.authUserId);
    try {
      const { error } = await getSupabaseAdminClient().auth.admin.deleteUser(user.authUserId);
      if (error) throw error;
    } catch (err) {
      console.error("[account-deletion] failed to delete auth user", err);
      warnings.push(
        "The login could not be removed from Supabase Auth. Remove it there manually so the email can be reused.",
      );
    }
  }

  const folders = [
    ...(candidateId ? [`candidate/${candidateId}`] : []),
    ...(employerId ? [`employer/${employerId}`] : []),
  ];
  for (const folder of folders) {
    if (!(await removeStorageFolder(folder))) {
      warnings.push(`Some uploaded files under "${folder}" could not be removed from storage.`);
    }
  }

  const targetType: AdminAuditTargetType =
    user.role === UserRole.EMPLOYER
      ? "EMPLOYER"
      : user.role === UserRole.CANDIDATE
        ? "CANDIDATE"
        : "USER";

  void logAdminAction({
    adminId: input.adminId,
    action: "USER_DELETED",
    targetType,
    targetId: user.id,
    targetLabel: label,
    reason,
    beforeValue: { status: user.status },
    afterValue: { status: UserStatus.DELETED },
    ...(warnings.length ? { metadata: { warnings } } : {}),
  });

  return { ok: true, label, warnings };
}

/**
 * Remove every file under a storage folder. Upload routes nest one level of
 * sub-folders (e.g. `candidate/<id>/resume/<file>`), and Supabase `list` is
 * not recursive, so this walks a few levels down. Returns false on failure.
 */
async function removeStorageFolder(folder: string): Promise<boolean> {
  const storage = getSupabaseAdminClient().storage.from(getSupabaseStorageBucket());
  const paths: string[] = [];

  const walk = async (prefix: string, depth: number): Promise<void> => {
    const { data, error } = await storage.list(prefix, { limit: 1000 });
    if (error) throw error;
    for (const entry of data ?? []) {
      const path = `${prefix}/${entry.name}`;
      // Supabase reports folders as entries without an id.
      if (!entry.id) {
        if (depth < 3) await walk(path, depth + 1);
      } else {
        paths.push(path);
      }
    }
  };

  try {
    await walk(folder, 0);
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await storage.remove(paths.slice(i, i + 100));
      if (error) throw error;
    }
    return true;
  } catch (err) {
    console.error(`[account-deletion] failed to remove storage folder ${folder}`, err);
    return false;
  }
}
