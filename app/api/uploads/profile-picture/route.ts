import { NextResponse } from "next/server";
import { UserRole } from "@prisma/client";

import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import {
  forbiddenResponse,
  requireSession,
  unauthorizedResponse,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSupabaseAdminClient, getSupabaseStorageBucket } from "@/lib/supabase-admin";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB
const allowedMimeTypes = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/gif",
  "image/webp",
]);

function sanitizeFileName(fileName: string) {
  const cleaned = fileName
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_{2,}/g, "_")
    .toLowerCase();
  return cleaned.length > 0 ? cleaned : "photo.png";
}

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/uploads/profile-picture");
  const auth = await requireSession([UserRole.CANDIDATE]);
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  if (!auth.user.candidate) {
    return NextResponse.json({ error: "Candidate profile missing." }, { status: 404 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return jsonError(context, 400, "Photo file is required.");
    }
    if (file.size <= 0) {
      return jsonError(context, 400, "Uploaded file is empty.");
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return jsonError(context, 400, "File is too large. Maximum size is 5MB.");
    }
    if (file.type && !allowedMimeTypes.has(file.type)) {
      return jsonError(context, 400, "Unsupported file type. Please upload an image.");
    }

    const now = Date.now();
    const safeFileName = sanitizeFileName(file.name);
    const storagePath = `candidate/${auth.user.candidate.id}/profile-picture/${now}-${safeFileName}`;
    const bucket = getSupabaseStorageBucket();
    const supabase = getSupabaseAdminClient();
    const fileBytes = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(storagePath, fileBytes, {
        contentType: file.type || "image/png",
        upsert: true,
      });

    if (uploadError) {
      return jsonError(context, 500, "Failed to upload photo to storage.");
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from(bucket).getPublicUrl(storagePath);

    await prisma.candidateProfile.update({
      where: { id: auth.user.candidate.id },
      data: { profilePictureUrl: publicUrl },
    });

    return NextResponse.json({
      url: publicUrl,
      path: storagePath,
      fileName: safeFileName,
    });
  } catch (error) {
    logApiError(context, error);
    return NextResponse.json(
      { error: "Failed to upload profile picture." },
      { status: 500 },
    );
  }
}
