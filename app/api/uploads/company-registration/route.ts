import { UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getSupabaseAdminClient,
  getSupabaseStorageBucket,
} from "@/lib/supabase-admin";

export const runtime = "nodejs";

const allowedMimeTypes = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);
const allowedExtensions = new Set([".pdf", ".doc", ".docx"]);
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

function sanitizeFileName(fileName: string) {
  const cleaned = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  return cleaned.length > 0 ? cleaned : "company-registration.bin";
}

function hasAllowedExtension(fileName: string) {
  const lower = fileName.toLowerCase();
  for (const ext of allowedExtensions) {
    if (lower.endsWith(ext)) return true;
  }
  return false;
}

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/uploads/company-registration");
  const auth = await requireSession([UserRole.EMPLOYER]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  if (!auth.user.employer) {
    return NextResponse.json({ error: "Employer profile missing." }, { status: 404 });
  }

  try {
    const formData = await request.formData();
    const files = formData
      .getAll("files")
      .filter((entry): entry is File => entry instanceof File);
    const singleFile = formData.get("file");
    if (files.length === 0 && singleFile instanceof File) {
      files.push(singleFile);
    }

    if (files.length === 0) {
      return jsonError(context, 400, "Company registration document is required.");
    }
    const bucket = getSupabaseStorageBucket();
    const supabase = getSupabaseAdminClient();

    const uploaded: Array<{ url: string; path: string; fileName: string }> = [];
    for (const file of files) {
      if (file.size <= 0) {
        return jsonError(context, 400, "Uploaded file is empty.");
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        return jsonError(context, 400, "File is too large. Maximum size is 10MB.");
      }
      if (file.type && !allowedMimeTypes.has(file.type)) {
        return jsonError(context, 400, "Unsupported file type. Please upload PDF, DOC, or DOCX.");
      }
      if (!hasAllowedExtension(file.name)) {
        return jsonError(context, 400, "Unsupported file extension. Please upload PDF, DOC, or DOCX.");
      }

      const now = Date.now();
      const safeFileName = sanitizeFileName(file.name);
      const storagePath = `employer/${auth.user.employer.id}/company-registration/${now}-${safeFileName}`;
      const fileBytes = Buffer.from(await file.arrayBuffer());

      const { error: uploadError } = await supabase.storage
        .from(bucket)
        .upload(storagePath, fileBytes, {
          contentType: file.type || "application/octet-stream",
          upsert: true,
        });

      if (uploadError) {
        return jsonError(context, 500, "Failed to upload file to storage.");
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from(bucket).getPublicUrl(storagePath);
      uploaded.push({ url: publicUrl, path: storagePath, fileName: safeFileName });
    }

    const existingRows = await prisma.$queryRaw<Array<{ companyRegistrationDocumentUrl: string | null }>>`
      SELECT "companyRegistrationDocumentUrl"
      FROM "EmployerProfile"
      WHERE "id" = ${auth.user.employer.id}
      LIMIT 1
    `;
    const existingUrls = (existingRows[0]?.companyRegistrationDocumentUrl ?? "")
      .split("\n")
      .map((item: string) => item.trim())
      .filter(Boolean);
    const nextUrls = [...existingUrls, ...uploaded.map((item) => item.url)];

    await prisma.$executeRaw`
      UPDATE "EmployerProfile"
      SET
        "companyRegistrationDocumentUrl" = ${nextUrls.join("\n")},
        "companyRegistrationStatus" = 'PENDING'::"CompanyRegistrationStatus",
        "companyRegistrationSubmittedAt" = NOW(),
        "companyRegistrationReviewedAt" = NULL,
        "companyRegistrationRejectedReason" = NULL,
        "updatedAt" = NOW()
      WHERE "id" = ${auth.user.employer.id}
    `;

    return NextResponse.json({
      urls: uploaded.map((item) => item.url),
      files: uploaded,
      companyRegistrationDocumentUrl: nextUrls.join("\n"),
      status: "PENDING",
    });
  } catch (error) {
    logApiError(context, error);
    return NextResponse.json(
      { error: "Failed to upload company registration document." },
      { status: 500 },
    );
  }
}

