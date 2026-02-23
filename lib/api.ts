import { NextResponse } from "next/server";
import { ZodSchema } from "zod";

export async function parseBody<T>(request: Request, schema: ZodSchema<T>) {
  try {
    const data = await request.json();
    const parsed = schema.safeParse(data);
    if (!parsed.success) {
      return {
        ok: false as const,
        response: NextResponse.json(
          { error: "Validation failed", issues: parsed.error.flatten() },
          { status: 400 },
        ),
      };
    }
    return { ok: true as const, data: parsed.data };
  } catch {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 }),
    };
  }
}

export function serverErrorResponse(message = "Internal server error") {
  return NextResponse.json({ error: message }, { status: 500 });
}
