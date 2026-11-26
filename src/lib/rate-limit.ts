export type RateLimitCheckInput = {
  key: string;
  limit: number;
  windowMs: number;
};

export type RateLimitCheckResult = {
  allowed: boolean;
  retryAfterSeconds: number;
};

const MAX_BUCKET_COUNT = 5_000;
const PRUNE_EVERY_CALLS = 100;

type GlobalRateLimitStore = {
  buckets: Map<string, { timestamps: number[]; expiresAt: number }>;
  callCount: number;
};

const globalForRateLimit = globalThis as unknown as {
  __clientFlowRateLimit?: GlobalRateLimitStore;
};

const store: GlobalRateLimitStore = globalForRateLimit.__clientFlowRateLimit ?? {
  buckets: new Map(),
  callCount: 0,
};

if (!globalForRateLimit.__clientFlowRateLimit) {
  globalForRateLimit.__clientFlowRateLimit = store;
}

function pruneStaleBuckets(now: number) {
  for (const [key, entry] of store.buckets) {
    if (entry.expiresAt <= now || entry.timestamps.length === 0) {
      store.buckets.delete(key);
    }
  }

  while (store.buckets.size > MAX_BUCKET_COUNT) {
    const oldestKey = store.buckets.keys().next().value;
    if (!oldestKey) break;
    store.buckets.delete(oldestKey);
  }
}

/**
 * Memory-bounded sliding-window rate limiter with periodic stale-entry eviction.
 */
export function checkRateLimit({
  key,
  limit,
  windowMs,
}: RateLimitCheckInput): RateLimitCheckResult {
  const now = Date.now();
  const safeLimit = Math.max(1, Math.floor(limit));
  const safeWindowMs = Math.max(1_000, Math.floor(windowMs));

  store.callCount += 1;
  if (
    store.callCount % PRUNE_EVERY_CALLS === 0 ||
    store.buckets.size >= MAX_BUCKET_COUNT
  ) {
    pruneStaleBuckets(now);
  }

  const cutoff = now - safeWindowMs;
  const existing = store.buckets.get(key);
  const recent = existing
    ? existing.timestamps.filter((ts) => ts > cutoff)
    : [];

  if (recent.length >= safeLimit) {
    const oldestInWindow = recent[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldestInWindow + safeWindowMs - now) / 1000)
    );
    store.buckets.delete(key);
    store.buckets.set(key, {
      timestamps: recent,
      expiresAt: oldestInWindow + safeWindowMs,
    });
    return {
      allowed: false,
      retryAfterSeconds,
    };
  }

  recent.push(now);
  store.buckets.delete(key);
  store.buckets.set(key, {
    timestamps: recent,
    expiresAt: now + safeWindowMs,
  });

  return {
    allowed: true,
    retryAfterSeconds: 0,
  };
}

/**
 * Extracts client IP safely from proxy headers ("x-forwarded-for" first value, else "x-real-ip").
 */
export function getClientIpFromHeaders(headersList: Headers): string {
  const forwarded = headersList.get("x-forwarded-for");
  if (forwarded) {
    const firstIp = forwarded.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = headersList.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  return "unknown";
}
