import { Redis } from "@upstash/redis";

/**
 * Shared Upstash Redis REST client.
 *
 * `null` when the Upstash env vars aren't set (e.g. local dev) — callers
 * must handle that case (typically with an in-memory fallback). Upstash's
 * REST client auto-serializes JSON values on set/get.
 */
const url = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;

export const redis: Redis | null =
  url && token ? new Redis({ url, token }) : null;
