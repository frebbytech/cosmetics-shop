import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Runs only when TEST_DATABASE_URL points at a throwaway Postgres (CI provides one).
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('database', () => {
  let pool: import('pg').Pool;

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    const { getPgPool } = await import('@/db/index');
    pool = getPgPool()!;
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  });

  afterAll(async () => {
    await pool?.end();
  });

  it('applies all migrations once and is idempotent', async () => {
    const { runMigrations, MIGRATIONS } = await import('@/db/migrations');
    const first = await runMigrations(pool);
    expect(first).toEqual(MIGRATIONS.map((m) => m.name));
    const second = await runMigrations(pool);
    expect(second).toEqual([]);

    const { rows } = await pool.query(
      `SELECT count(*)::int AS n FROM pg_tables WHERE schemaname = 'public' AND rowsecurity = false`
    );
    expect(rows[0].n).toBe(0);
  });

  it('shares rate-limit counters through Postgres', async () => {
    const { checkRateLimit } = await import('@/lib/rate-limit');
    const key = `db-test:${Math.random()}`;
    const opts = { key, limit: 2, windowMs: 60_000 };
    expect((await checkRateLimit(opts)).allowed).toBe(true);
    expect((await checkRateLimit(opts)).allowed).toBe(true);
    // Wipe the in-memory fallback to prove the block comes from the database.
    globalThis._beautenRateLimitStore = new Map();
    const blocked = await checkRateLimit(opts);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });
});
