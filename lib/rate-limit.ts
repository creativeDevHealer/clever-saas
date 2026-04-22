import { Redis } from "@upstash/redis";

type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  resetAt: number;
};

const upstashUrl = process.env.UPSTASH_REDIS_REST_URL;
const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN;

const redis: Redis | null =
  upstashUrl && upstashToken
    ? new Redis({ url: upstashUrl, token: upstashToken })
    : null;

if (!redis && process.env.NODE_ENV === "production") {
  // Rate limiting falls back to process-local state — broken across instances.
  // eslint-disable-next-line no-console
  console.warn(
    "[rate-limit] UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN not set; " +
      "using in-memory buckets. Rate limits will not be enforced across instances.",
  );
}

// In-memory fallback (dev / when Upstash env vars are missing).
type Bucket = { count: number; resetAt: number };
const globalForBuckets = globalThis as unknown as {
  __cleverRateBuckets?: Map<string, Bucket>;
};
const buckets: Map<string, Bucket> =
  globalForBuckets.__cleverRateBuckets ?? new Map<string, Bucket>();
if (process.env.NODE_ENV !== "production") {
  globalForBuckets.__cleverRateBuckets = buckets;
}

function cleanupExpiredBuckets(current: number) {
  for (const [key, bucket] of buckets.entries()) {
    if (bucket.resetAt <= current) {
      buckets.delete(key);
    }
  }
}

function consumeInMemory(key: string, limit: number, windowMs: number): RateLimitResult {
  const current = Date.now();
  cleanupExpiredBuckets(current);

  const currentBucket = buckets.get(key);
  if (!currentBucket || currentBucket.resetAt <= current) {
    buckets.set(key, { count: 1, resetAt: current + windowMs });
    return { allowed: true, remaining: limit - 1, resetAt: current + windowMs };
  }

  if (currentBucket.count >= limit) {
    return { allowed: false, remaining: 0, resetAt: currentBucket.resetAt };
  }

  currentBucket.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - currentBucket.count),
    resetAt: currentBucket.resetAt,
  };
}

async function consumeRedis(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  if (!redis) {
    throw new Error("Redis not configured");
  }
  const now = Date.now();
  const pipeline = redis.pipeline();
  pipeline.incr(key);
  pipeline.pttl(key);
  const [count, ttlRaw] = (await pipeline.exec()) as [number, number];

  let ttl = ttlRaw;
  if (count === 1 || ttl < 0) {
    await redis.pexpire(key, windowMs);
    ttl = windowMs;
  }

  const resetAt = now + Math.max(ttl, 0);
  if (count > limit) {
    return { allowed: false, remaining: 0, resetAt };
  }
  return {
    allowed: true,
    remaining: Math.max(0, limit - count),
    resetAt,
  };
}

export function getClientIp(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip") ?? "unknown";
}

export async function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult> {
  if (redis) {
    try {
      return await consumeRedis(key, limit, windowMs);
    } catch (err) {
      // If Redis has a transient failure, fall back to in-memory so abuse
      // protection degrades rather than disappears entirely.
      // eslint-disable-next-line no-console
      console.error("[rate-limit] Redis error, falling back to in-memory:", err);
      return consumeInMemory(key, limit, windowMs);
    }
  }
  return consumeInMemory(key, limit, windowMs);
}
