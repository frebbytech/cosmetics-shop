interface RateBucket {
  timestamps: number[];
}

declare global {
  var _beautenRateLimitStore: Map<string, RateBucket> | undefined;
}

function getRateStore(): Map<string, RateBucket> {
  if (!global._beautenRateLimitStore) {
    global._beautenRateLimitStore = new Map();
  }
  return global._beautenRateLimitStore;
}

export function extractClientIp(req: Request): string {
  const xff = req.headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown-client';
}

export function checkRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): { allowed: boolean; retryAfterSec: number } {
  const store = getRateStore();
  const now = Date.now();
  const windowStart = now - params.windowMs;

  if (store.size > 5000) {
    for (const [k, b] of store.entries()) {
      const recent = b.timestamps.filter((ts) => ts > windowStart);
      if (recent.length === 0) {
        store.delete(k);
      } else {
        b.timestamps = recent;
      }
    }
  }

  const bucket = store.get(params.key) ?? { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > windowStart);

  if (bucket.timestamps.length >= params.limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + params.windowMs - now) / 1000));
    store.set(params.key, bucket);
    return { allowed: false, retryAfterSec };
  }

  bucket.timestamps.push(now);
  store.set(params.key, bucket);
  return { allowed: true, retryAfterSec: 0 };
}
