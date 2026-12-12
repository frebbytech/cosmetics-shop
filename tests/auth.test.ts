import { beforeAll, describe, expect, it } from 'vitest';
import {
  buildSessionCookieHeader,
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifyRequestOrigin,
  verifySessionToken,
} from '@/lib/auth';

beforeAll(() => {
  process.env.AUTH_SECRET = 'test-secret-for-unit-tests';
  process.env.APP_URL = 'https://shop.example.com';
});

describe('passwords', () => {
  it('verifies the right password and rejects a wrong one', () => {
    const hash = hashPassword('correct horse');
    expect(verifyPassword('correct horse', hash)).toBe(true);
    expect(verifyPassword('wrong horse', hash)).toBe(false);
  });

  it('rejects malformed hashes', () => {
    expect(verifyPassword('x', 'not-a-hash')).toBe(false);
  });
});

describe('session tokens', () => {
  const user = { userId: 7, email: 'a@b.co', name: 'Ama', role: 'admin' as const };

  it('round-trips a signed token', () => {
    const token = signSessionToken(user);
    expect(verifySessionToken(token)).toMatchObject(user);
  });

  it('rejects a tampered payload', () => {
    const token = signSessionToken({ ...user, role: 'customer' } as never);
    const [, sig] = token.split('.');
    const forged = Buffer.from(JSON.stringify({ ...user, exp: Date.now() + 1e6 })).toString('base64url');
    expect(verifySessionToken(`${forged}.${sig}`)).toBeNull();
  });

  it('rejects an expired token', () => {
    const token = signSessionToken(user, -1);
    expect(verifySessionToken(token)).toBeNull();
  });

  it('rejects garbage', () => {
    expect(verifySessionToken(undefined)).toBeNull();
    expect(verifySessionToken('abc')).toBeNull();
  });
});

describe('session cookie', () => {
  it('is HttpOnly, Secure and SameSite=Lax over https', () => {
    const header = buildSessionCookieHeader('tok', false, true);
    expect(header).toContain('HttpOnly');
    expect(header).toContain('Secure');
    expect(header).toContain('SameSite=Lax');
    expect(header).not.toContain('SameSite=None');
  });

  it('clears the cookie on logout', () => {
    expect(buildSessionCookieHeader('', true, true)).toContain('Max-Age=0');
  });
});

describe('request origin check', () => {
  const post = (headers: Record<string, string>) =>
    new Request('https://shop.example.com/api/orders', { method: 'POST', headers });

  it('allows same-origin requests', () => {
    expect(verifyRequestOrigin(post({ host: 'shop.example.com', origin: 'https://shop.example.com' }))).toBe(true);
  });

  it('blocks other origins', () => {
    expect(verifyRequestOrigin(post({ host: 'shop.example.com', origin: 'https://evil.example' }))).toBe(false);
  });

  it('blocks cross-site fetches', () => {
    expect(verifyRequestOrigin(post({ host: 'shop.example.com', 'sec-fetch-site': 'cross-site' }))).toBe(false);
  });
});
