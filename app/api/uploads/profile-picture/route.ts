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
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function sanitizeFileName(fileName: string) {
  const cleaned = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  return cleaned.length > 0 ? cleaned : "profile-picture.png";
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
      return jsonError(context, 400, "Profile picture file is required.");
    }
    if (file.size <= 0) {
      return jsonError(context, 400, "Uploaded file is empty.");
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return jsonError(context, 400, "File is too large. Maximum size is 5MB.");
    }
    if (file.type && !allowedMimeTypes.has(file.type)) {
      return jsonError(context, 400, "Unsupported file type. Please upload PNG, JPG, GIF, or WEBP.");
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
      return jsonError(context, 500, "Failed to upload profile picture to storage.");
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
