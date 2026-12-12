import { describe, expect, it } from 'vitest';
import { checkMemoryRateLimit, extractClientIp } from '@/lib/rate-limit';

describe('in-memory rate limit fallback', () => {
  it('allows up to the limit, then blocks with a retry time', () => {
    const key = `test:${Math.random()}`;
    for (let i = 0; i < 3; i++) {
      expect(checkMemoryRateLimit({ key, limit: 3, windowMs: 60_000 }).allowed).toBe(true);
    }
    const blocked = checkMemoryRateLimit({ key, limit: 3, windowMs: 60_000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });

  it('allows again once the window has passed', () => {
    const key = `test:${Math.random()}`;
    const t0 = 1_000_000;
    checkMemoryRateLimit({ key, limit: 1, windowMs: 1000, now: t0 });
    expect(checkMemoryRateLimit({ key, limit: 1, windowMs: 1000, now: t0 + 10 }).allowed).toBe(false);
    expect(checkMemoryRateLimit({ key, limit: 1, windowMs: 1000, now: t0 + 2000 }).allowed).toBe(true);
  });
});

describe('client IP', () => {
  it("prefers Netlify's own header over spoofable X-Forwarded-For", () => {
    const req = new Request('https://x.test', {
      headers: { 'x-forwarded-for': '6.6.6.6', 'x-nf-client-connection-ip': '1.2.3.4' },
    });
    expect(extractClientIp(req)).toBe('1.2.3.4');
  });

  it('falls back to X-Forwarded-For', () => {
    const req = new Request('https://x.test', { headers: { 'x-forwarded-for': '5.5.5.5, 10.0.0.1' } });
    expect(extractClientIp(req)).toBe('5.5.5.5');
  });
});
