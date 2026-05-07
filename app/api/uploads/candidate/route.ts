import { Prisma, UserRole } from "@prisma/client";
import { NextResponse } from "next/server";

import {
  createApiRequestContext,
  jsonError,
  logApiError,
} from "@/lib/api-logger";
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

const allowedKinds = new Set(["resume", "cover", "other", "introVideo", "salesCallRecording"]);
const allowedDocumentMimeTypes = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
]);
const allowedVideoMimeTypes = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
  "video/ogg",
  "video/x-msvideo",
]);
const allowedAudioMimeTypes = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/wav",
  "audio/x-wav",
  "audio/ogg",
  "audio/webm",
  "audio/aac",
  "audio/x-m4a",
  "audio/m4a",
  // Phone-call recordings are sometimes shared as small clips — also accept
  // video containers for "in-person" recordings.
  "video/mp4",
  "video/quicktime",
  "video/webm",
]);
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
const MAX_AUDIO_BYTES = 50 * 1024 * 1024;

function sanitizeFileName(fileName: string) {
  const cleaned = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  return cleaned.length > 0 ? cleaned : "upload.bin";
}

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/uploads/candidate");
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
    const kindValue = String(formData.get("kind") ?? "").trim();
    const file = formData.get("file");

    if (!allowedKinds.has(kindValue)) {
      return jsonError(context, 400, "Invalid upload kind.");
    }
    if (!(file instanceof File)) {
      return jsonError(context, 400, "File is required.");
    }
    if (file.size <= 0) {
      return jsonError(context, 400, "Uploaded file is empty.");
    }

    const isVideo = kindValue === "introVideo";
    const isAudio = kindValue === "salesCallRecording";
    const maxBytes = isVideo
      ? MAX_VIDEO_BYTES
      : isAudio
        ? MAX_AUDIO_BYTES
        : MAX_DOCUMENT_BYTES;
    if (file.size > maxBytes) {
      return jsonError(
        context,
        400,
        isVideo
          ? "Video is too large. Maximum size is 100MB."
          : isAudio
            ? "Audio is too large. Maximum size is 50MB."
            : "File is too large. Maximum size is 10MB.",
      );
    }
    const allowedMimeTypes = isVideo
      ? allowedVideoMimeTypes
      : isAudio
        ? allowedAudioMimeTypes
        : allowedDocumentMimeTypes;
    if (file.type && !allowedMimeTypes.has(file.type)) {
      return jsonError(context, 400, "Unsupported file type.");
    }

    const now = Date.now();
    const safeFileName = sanitizeFileName(file.name);
    const storagePath = `candidate/${auth.user.candidate.id}/${kindValue}/${now}-${safeFileName}`;
    const bucket = getSupabaseStorageBucket();

    const supabase = getSupabaseAdminClient();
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

    const candidateUpdateData: Prisma.CandidateProfileUpdateInput =
      kindValue === "resume"
        ? { resumeUrl: publicUrl }
        : kindValue === "cover"
          ? { coverLetterUrl: publicUrl }
          : kindValue === "introVideo"
            ? { introVideoUrl: publicUrl }
            : kindValue === "salesCallRecording"
              ? { salesCallRecordingUrl: publicUrl }
              : { otherFileUrl: publicUrl };

    await prisma.candidateProfile.update({
      where: { id: auth.user.candidate.id },
      data: candidateUpdateData,
    });

    return NextResponse.json({
      kind: kindValue,
      url: publicUrl,
      path: storagePath,
      fileName: safeFileName,
    });
  } catch (error) {
    logApiError(context, error);
    return NextResponse.json(
      { error: "Failed to upload file." },
      { status: 500 },
    );
  }
}
