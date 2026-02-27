type Bucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();

function now() {
  return Date.now();
}

function cleanupExpiredBuckets(current: number) {
  for (const [key, bucket] of buckets.entries()) {
    if (bucket.resetAt <= current) {
      buckets.delete(key);
    }
  }
}

export function getClientIp(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0].trim();
  }
  return request.headers.get("x-real-ip") ?? "unknown";
}

export function consumeRateLimit(
  key: string,
  limit: number,
  windowMs: number,
) {
  const current = now();
  cleanupExpiredBuckets(current);

  const currentBucket = buckets.get(key);
  if (!currentBucket || currentBucket.resetAt <= current) {
    buckets.set(key, {
      count: 1,
      resetAt: current + windowMs,
    });
    return {
      allowed: true,
      remaining: limit - 1,
      resetAt: current + windowMs,
    };
  }

  if (currentBucket.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      resetAt: currentBucket.resetAt,
    };
  }

  currentBucket.count += 1;
  buckets.set(key, currentBucket);
  return {
    allowed: true,
    remaining: Math.max(0, limit - currentBucket.count),
    resetAt: currentBucket.resetAt,
  };
}
