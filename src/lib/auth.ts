import crypto from 'crypto';
import { cookies, headers } from 'next/headers';
import { eq } from 'drizzle-orm';
import { getDb, isDatabaseConfigured, isProductionRuntime } from '@/db/index';
import { users } from '@/db/schema';

export type UserRole = 'customer' | 'cashier' | 'admin';

export interface SessionPayload {
  userId: number;
  email: string;
  name: string;
  role: UserRole;
  exp: number;
}

declare global {
  var _beautenFallbackAuthSecret: string | undefined;
}

function getAuthSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured && configured.length > 0) {
    return crypto.createHash('sha256').update(configured).digest('hex');
  }
  if (isProductionRuntime()) {
    // A random per-instance secret would sign people out at random and break
    // sign-in across serverless instances, so refuse instead.
    console.error('[FATAL] AUTH_SECRET is not set in production. Set it in the hosting environment variables.');
    throw new Error('AUTH_SECRET is not configured.');
  }
  if (!global._beautenFallbackAuthSecret) {
    global._beautenFallbackAuthSecret = crypto.randomBytes(32).toString('hex');
  }
  return global._beautenFallbackAuthSecret;
}

export const SESSION_COOKIE_NAME = 'beauten_session';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>, ttlHours = 72): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + ttlHours * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', getAuthSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string | null | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Applies the account's current state to a valid token. Roles and the active flag
 * are read from the database on every request, so demoting or disabling someone
 * takes effect straight away instead of when their 72-hour token runs out.
 * If the database can't be read in production, the request is treated as signed out.
 */
export async function refreshSessionFromDatabase(
  payload: SessionPayload | null
): Promise<SessionPayload | null> {
  if (!payload) return null;
  if (!isDatabaseConfigured()) return payload;
  const db = getDb();
  if (!db) return payload;
  try {
    const [row] = await db
      .select({ role: users.role, active: users.active, name: users.name, email: users.email })
      .from(users)
      .where(eq(users.id, payload.userId))
      .limit(1);
    if (!row || !row.active) return null;
    return { ...payload, role: row.role, name: row.name, email: row.email };
  } catch (err) {
    console.error('Session check could not read the users table:', (err as Error)?.message);
    return isProductionRuntime() ? null : payload;
  }
}

export async function getServerSession(): Promise<SessionPayload | null> {
  let verified: SessionPayload | null = null;
  try {
    const hdrs = await headers();
    const authHeader = hdrs.get('authorization');
    if (authHeader?.startsWith('Bearer ')) {
      verified = verifySessionToken(authHeader.slice(7).trim());
    }
    if (!verified) {
      const cookieStore = await cookies();
      verified = verifySessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
    }
  } catch {
    return null;
  }
  return refreshSessionFromDatabase(verified);
}

export function isHttpsRequest(req: Request): boolean {
  const proto = req.headers.get('x-forwarded-proto')?.split(',')[0].trim();
  if (proto) return proto === 'https';
  return req.url.startsWith('https://');
}

export function buildSessionCookieHeader(
  token: string,
  clear = false,
  isHttps = true
): string {
  const maxAge = clear ? 0 : 60 * 60 * 24 * 3;
  const value = clear ? '' : token;
  if (isHttps) {
    return `${SESSION_COOKIE_NAME}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;
  }
  return `${SESSION_COOKIE_NAME}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax`;
}

export function isAdminBootstrapPasscodeConfigured(): boolean {
  const configured = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();
  return Boolean(configured && configured.length > 0 && !configured.includes('MY_'));
}

export function verifyAdminBootstrapPasscode(candidate: string): boolean {
  const configured = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim();
  if (!configured || configured.length === 0 || configured.includes('MY_')) {
    return false;
  }
  const expectedDigest = crypto.createHash('sha256').update(configured, 'utf8').digest();
  const actualDigest = crypto.createHash('sha256').update(candidate, 'utf8').digest();
  return crypto.timingSafeEqual(expectedDigest, actualDigest);
}

function buildAllowedHosts(req: Request): Set<string> {
  const allowedHosts = new Set<string>();
  const xfh = req.headers.get('x-forwarded-host')?.split(',')[0].trim();
  const host = req.headers.get('host')?.split(',')[0].trim();
  if (xfh) allowedHosts.add(xfh.toLowerCase());
  if (host) allowedHosts.add(host.toLowerCase());

  const appUrl = process.env.APP_URL?.trim();
  if (appUrl && !appUrl.includes('MY_')) {
    try {
      allowedHosts.add(new URL(appUrl).host.toLowerCase());
    } catch {
      // ignore invalid APP_URL
    }
  }
  return allowedHosts;
}

function isUrlMatchingAllowedHosts(rawUrl: string, allowedHosts: Set<string>): boolean {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return false;
  }

  const targetHost = parsedUrl.host.toLowerCase();
  const targetHostname = parsedUrl.hostname.toLowerCase();
  if (allowedHosts.has(targetHost)) return true;

  for (const allowed of allowedHosts) {
    const allowedHostname = allowed.split(':')[0];
    if (allowedHostname === targetHostname) return true;
  }
  return false;
}

export function verifyRequestOrigin(req: Request): boolean {
  const secFetchSite = req.headers.get('sec-fetch-site')?.trim().toLowerCase();
  if (secFetchSite === 'cross-site') {
    return false;
  }

  const allowedHosts = buildAllowedHosts(req);
  const origin = req.headers.get('origin');
  if (origin) {
    return isUrlMatchingAllowedHosts(origin, allowedHosts);
  }

  const referer = req.headers.get('referer');
  if (referer) {
    return isUrlMatchingAllowedHosts(referer, allowedHosts);
  }

  return true;
}
