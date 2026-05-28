/**
 * Shared auth for Vercel-cron-triggered routes. Vercel signs cron calls
 * with the bearer `Authorization: Bearer <CRON_SECRET>` header — we
 * mirror that and bail with 401 if it doesn't match. Without the
 * secret set we run in "dev mode": any caller can trigger the route,
 * which is convenient for local testing.
 */

export function isAuthorizedCron(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true; // dev — no auth gate
  const header = request.headers.get("authorization");
  return header === `Bearer ${secret}`;
}
