import { afterEach, describe, expect, it, vi } from 'vitest';
import { getCatalogData } from '@/lib/store-repo';
import { DatabaseNotConfiguredError, assertMemoryFallbackAllowed } from '@/db/index';

describe('production refuses the in-memory fallback', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    globalThis._beautenMemoryStore = undefined;
  });

  function noDb(env: Record<string, string>) {
    vi.stubEnv('DATABASE_URL', '');
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  }

  it('throws a safe error and logs when NODE_ENV=production', async () => {
    noDb({ NODE_ENV: 'production' });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(getCatalogData()).rejects.toBeInstanceOf(DatabaseNotConfiguredError);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('DATABASE_URL'));
    log.mockRestore();
  });

  it('throws on a Netlify runtime', () => {
    noDb({ NODE_ENV: 'test', NETLIFY: 'true' });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => assertMemoryFallbackAllowed()).toThrow(DatabaseNotConfiguredError);
  });

  it('does not throw during next build', () => {
    noDb({ NODE_ENV: 'production', NETLIFY: 'true', NEXT_PHASE: 'phase-production-build' });
    expect(() => assertMemoryFallbackAllowed()).not.toThrow();
  });

  it('keeps the fallback in development and tests', async () => {
    noDb({ NODE_ENV: 'test' });
    expect((await getCatalogData()).dbConnected).toBe(false);
  });

  it('does not throw when DATABASE_URL is set', () => {
    noDb({ NODE_ENV: 'production' });
    vi.stubEnv('DATABASE_URL', 'postgres://u:p@localhost:5432/x');
    expect(() => assertMemoryFallbackAllowed()).not.toThrow();
  });
});
