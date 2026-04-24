import { NextResponse } from "next/server";

import { createApiRequestContext, jsonError, logApiError } from "@/lib/api-logger";
import { forbiddenResponse, requireSession, unauthorizedResponse } from "@/lib/auth";
import { getOrCreateThreadForUser } from "@/lib/support";
import {
  getSupabaseAdminClient,
  getSupabaseStorageBucket,
} from "@/lib/supabase-admin";

export const runtime = "nodejs";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
  "text/plain",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

function sanitizeFileName(fileName: string) {
  const cleaned = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  return cleaned.length > 0 ? cleaned : "upload.bin";
}

export async function POST(request: Request) {
  const context = createApiRequestContext(request, "/api/support/attachments");
  const auth = await requireSession();
  if ("error" in auth) {
    if (auth.error === "UNAUTHORIZED") return unauthorizedResponse();
    return forbiddenResponse();
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return jsonError(context, 400, "File is required.");
    }
    if (file.size <= 0) {
      return jsonError(context, 400, "Uploaded file is empty.");
    }
    if (file.size > MAX_BYTES) {
      return jsonError(context, 400, "File is too large. Maximum size is 10MB.");
    }
    if (file.type && !ALLOWED_MIME.has(file.type)) {
      return jsonError(context, 400, "Unsupported file type.");
    }

    const thread = await getOrCreateThreadForUser(auth.user.id);
    const now = Date.now();
    const safeName = sanitizeFileName(file.name);
    const storagePath = `support/${thread.id}/${now}-${safeName}`;
    const bucket = getSupabaseStorageBucket();

    const supabase = getSupabaseAdminClient();
    const bytes = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(storagePath, bytes, {
        contentType: file.type || "application/octet-stream",
        upsert: false,
      });

    if (uploadError) {
      return jsonError(context, 500, "Failed to upload file to storage.");
    }

    const {
      data: { publicUrl },
    } = supabase.storage.from(bucket).getPublicUrl(storagePath);

    return NextResponse.json({
      name: safeName,
      url: publicUrl,
      path: storagePath,
      size: file.size,
      mimeType: file.type || "application/octet-stream",
    });
  } catch (err) {
    logApiError(context, err);
    return NextResponse.json({ error: "Failed to upload attachment." }, { status: 500 });
  }
}
