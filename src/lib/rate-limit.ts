import { getPgPool } from '../db/index';
import { logWarn } from './logger';

/**
 * Rate limiting shared across all serverless instances.
 *
 * On Netlify every function instance has its own memory, so an in-memory counter
 * barely limits anything. Counters live in the `rate_limits` Postgres table
 * (see migrations/0002_rate_limits.sql). If the database is not configured or
 * the query fails, it falls back to the per-instance memory counter rather than
 * blocking customers.
 */

interface RateBucket {
  timestamps: number[];
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSec: number;
}

declare global {
  var _beautenRateLimitStore: Map<string, RateBucket> | undefined;
  var _beautenRateLimitDbWarned: boolean | undefined;
}

function getRateStore(): Map<string, RateBucket> {
  if (!global._beautenRateLimitStore) {
    global._beautenRateLimitStore = new Map();
  }
  return global._beautenRateLimitStore;
}

export function extractClientIp(req: Request): string {
  // Netlify sets this header itself, so clients cannot spoof it.
  const netlifyIp = req.headers.get('x-nf-client-connection-ip')?.trim();
  if (netlifyIp) return netlifyIp;
  const xff = req.headers.get('x-forwarded-for');
  if (xff) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'unknown-client';
}

export function checkMemoryRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
  now?: number;
}): RateLimitResult {
  const store = getRateStore();
  const now = params.now ?? Date.now();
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

async function checkDatabaseRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): Promise<RateLimitResult | null> {
  const pool = getPgPool();
  if (!pool) return null;

  const windowSec = Math.max(1, Math.ceil(params.windowMs / 1000));
  try {
    // Fixed-window counter: one row per key, reset once the window has passed.
    const result = await pool.query<{ hits: number; retry_after: number }>(
      `INSERT INTO rate_limits (key, window_start, hits)
       VALUES ($1, NOW(), 1)
       ON CONFLICT (key) DO UPDATE SET
         hits = CASE WHEN rate_limits.window_start <= NOW() - make_interval(secs => $2)
                     THEN 1 ELSE rate_limits.hits + 1 END,
         window_start = CASE WHEN rate_limits.window_start <= NOW() - make_interval(secs => $2)
                     THEN NOW() ELSE rate_limits.window_start END
       RETURNING hits,
         GREATEST(1, CEIL(EXTRACT(EPOCH FROM (window_start + make_interval(secs => $2) - NOW()))))::int AS retry_after`,
      [params.key, windowSec]
    );

    // Occasionally clear out expired rows so the table stays small.
    if (Math.random() < 0.02) {
      pool
        .query(`DELETE FROM rate_limits WHERE window_start < NOW() - INTERVAL '1 day'`)
        .catch(() => undefined);
    }

    const row = result.rows[0];
    if (!row) return null;
    if (Number(row.hits) > params.limit) {
      return { allowed: false, retryAfterSec: Number(row.retry_after) || windowSec };
    }
    return { allowed: true, retryAfterSec: 0 };
  } catch (err) {
    if (!global._beautenRateLimitDbWarned) {
      global._beautenRateLimitDbWarned = true;
      logWarn('rate-limit', 'Database rate limiter unavailable, using in-memory fallback.', {
        error: (err as Error)?.message,
      });
    }
    return null;
  }
}

export async function checkRateLimit(params: {
  key: string;
  limit: number;
  windowMs: number;
}): Promise<RateLimitResult> {
  const fromDb = await checkDatabaseRateLimit(params);
  if (fromDb) return fromDb;
  return checkMemoryRateLimit(params);
}
