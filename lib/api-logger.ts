import { NextResponse } from "next/server";

export type ApiRequestContext = {
  route: string;
  requestId: string;
  method: string;
};

export function createApiRequestContext(request: Request, route: string): ApiRequestContext {
  const headerRequestId = request.headers.get("x-request-id");
  return {
    route,
    requestId: headerRequestId && headerRequestId.trim().length > 0 ? headerRequestId : crypto.randomUUID(),
    method: request.method,
  };
}

function stringifyError(error: unknown) {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
    };
  }
  return { message: String(error) };
}

export function logApiError(context: ApiRequestContext, error: unknown, details?: Record<string, unknown>) {
  console.error(`[API] ${context.method} ${context.route} failed`, {
    requestId: context.requestId,
    ...details,
    error: stringifyError(error),
  });
}

export function logApiInfo(context: ApiRequestContext, message: string, details?: Record<string, unknown>) {
  console.info(`[API] ${context.method} ${context.route} ${message}`, {
    requestId: context.requestId,
    ...details,
  });
}

export function jsonError(
  context: ApiRequestContext,
  status: number,
  error: string,
  details?: Record<string, unknown>,
) {
  return NextResponse.json(
    {
      error,
      requestId: context.requestId,
      ...(details ?? {}),
    },
    { status },
  );
}

