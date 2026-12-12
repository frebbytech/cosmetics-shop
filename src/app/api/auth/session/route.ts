import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  buildSessionCookieHeader,
  getServerSession,
  isAdminBootstrapPasscodeConfigured,
  isHttpsRequest,
  signSessionToken,
  verifyRequestOrigin,
} from '@/lib/auth';
import { logError } from '@/lib/logger';
import { checkRateLimit, extractClientIp } from '@/lib/rate-limit';
import {
  authenticateUserAccount,
  claimInitialAdminAccount,
  hasAdminAccount,
  isUserAccountActive,
  registerUserAccount,
} from '@/lib/store-repo';

const loginSchema = z.object({
  action: z.literal('login'),
  email: z.string().email(),
  password: z.string().min(4).max(120),
});

const registerSchema = z.object({
  action: z.literal('register'),
  email: z.string().email(),
  password: z.string().min(6).max(120),
  name: z.string().min(2).max(100),
  phone: z.string().max(32).optional(),
});

const claimAdminSchema = z.object({
  action: z.literal('claim_admin'),
  email: z.string().email(),
  password: z.string().min(6).max(120),
  name: z.string().min(2).max(100),
});

const createCashierSchema = z.object({
  action: z.literal('create_cashier'),
  email: z.string().email(),
  password: z.string().min(6).max(120),
  name: z.string().min(2).max(100),
});

export async function GET(req: Request) {
  const [session, adminExists] = await Promise.all([
    getServerSession(),
    hasAdminAccount(),
  ]);
  const active = session ? await isUserAccountActive(session.userId) : false;
  const activeSession = session && active ? session : null;

  const res = NextResponse.json({
    success: true,
    user: activeSession
      ? {
          id: activeSession.userId,
          email: activeSession.email,
          name: activeSession.name,
          role: activeSession.role,
        }
      : null,
    adminConfigured: adminExists || isAdminBootstrapPasscodeConfigured(),
  });

  if (session && !active) {
    res.headers.set('Set-Cookie', buildSessionCookieHeader('', true, isHttpsRequest(req)));
  }
  return res;
}

export async function POST(req: Request) {
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ success: false, error: 'Forbidden origin.' }, { status: 403 });
  }

  const https = isHttpsRequest(req);

  try {
    const body = await req.json();

    if (body?.action === 'logout') {
      const res = NextResponse.json({ success: true });
      res.headers.set('Set-Cookie', buildSessionCookieHeader('', true, https));
      return res;
    }

    if (body?.action !== 'logout' && body?.action !== 'create_cashier') {
      const clientIp = extractClientIp(req);
      const rl = await checkRateLimit({
        key: `auth:${clientIp}`,
        limit: 25,
        windowMs: 10 * 60 * 1000,
      });
      if (!rl.allowed) {
        return NextResponse.json(
          { success: false, error: 'Too many authentication attempts. Please wait a few minutes.' },
          {
            status: 429,
            headers: { 'Retry-After': String(rl.retryAfterSec) },
          }
        );
      }
    }

    if (body?.action === 'claim_admin') {
      const parsed = claimAdminSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { success: false, error: parsed.error.issues[0]?.message || 'Invalid admin setup fields.' },
          { status: 400 }
        );
      }
      const created = await claimInitialAdminAccount({
        email: parsed.data.email,
        password: parsed.data.password,
        name: parsed.data.name,
      });
      if (!created.success || !created.user) {
        return NextResponse.json(
          { success: false, error: created.error },
          { status: created.statusCode ?? 400 }
        );
      }
      const token = signSessionToken({
        userId: created.user.id,
        email: created.user.email,
        name: created.user.name,
        role: created.user.role,
      });
      const res = NextResponse.json({ success: true, user: created.user, token }, { status: 201 });
      res.headers.set('Set-Cookie', buildSessionCookieHeader(token, false, https));
      return res;
    }

    if (body?.action === 'create_cashier') {
      const current = await getServerSession();
      if (!current || current.role !== 'admin' || !(await isUserAccountActive(current.userId))) {
        return NextResponse.json({ success: false, error: 'Admin access required.' }, { status: 403 });
      }
      const parsed = createCashierSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { success: false, error: parsed.error.issues[0]?.message || 'Invalid cashier payload.' },
          { status: 400 }
        );
      }
      const created = await registerUserAccount({
        email: parsed.data.email,
        password: parsed.data.password,
        name: parsed.data.name,
        role: 'cashier',
      });
      if (!created.success || !created.user) {
        return NextResponse.json({ success: false, error: created.error }, { status: 400 });
      }
      return NextResponse.json({ success: true, user: created.user }, { status: 201 });
    }

    if (body?.action === 'register') {
      const parsed = registerSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { success: false, error: parsed.error.issues[0]?.message || 'Invalid registration fields.' },
          { status: 400 }
        );
      }
      const created = await registerUserAccount({
        email: parsed.data.email,
        password: parsed.data.password,
        name: parsed.data.name,
        phone: parsed.data.phone,
        role: 'customer',
      });
      if (!created.success || !created.user) {
        return NextResponse.json({ success: false, error: created.error }, { status: 400 });
      }
      const token = signSessionToken({
        userId: created.user.id,
        email: created.user.email,
        name: created.user.name,
        role: created.user.role,
      });
      const res = NextResponse.json({ success: true, user: created.user, token }, { status: 201 });
      res.headers.set('Set-Cookie', buildSessionCookieHeader(token, false, https));
      return res;
    }

    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid credentials.' },
        { status: 400 }
      );
    }
    const accountLimit = await checkRateLimit({
      key: `login:${parsed.data.email.trim().toLowerCase()}`,
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (!accountLimit.allowed) {
      return NextResponse.json(
        { success: false, error: 'Too many sign-in attempts for this account. Please wait a few minutes.' },
        { status: 429, headers: { 'Retry-After': String(accountLimit.retryAfterSec) } }
      );
    }

    const authRes = await authenticateUserAccount({
      email: parsed.data.email,
      password: parsed.data.password,
    });
    if (!authRes.success || !authRes.user) {
      return NextResponse.json(
        { success: false, error: authRes.error },
        { status: authRes.statusCode ?? 401 }
      );
    }
    const token = signSessionToken({
      userId: authRes.user.id,
      email: authRes.user.email,
      name: authRes.user.name,
      role: authRes.user.role,
    });
    const res = NextResponse.json({ success: true, user: authRes.user, token });
    res.headers.set('Set-Cookie', buildSessionCookieHeader(token, false, https));
    return res;
  } catch (err) {
    await logError('api/auth/session', err);
    return NextResponse.json({ success: false, error: 'Authentication request failed.' }, { status: 500 });
  }
}
