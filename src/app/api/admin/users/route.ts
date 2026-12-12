import { logRouteError } from '@/lib/logger';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerSession, verifyRequestOrigin } from '@/lib/auth';
import {
  getUsersListForAdmin,
  isUserAccountActive,
  updateUserByAdmin,
} from '@/lib/store-repo';

const updateUserSchema = z.object({
  userId: z.number().int().positive(),
  name: z.string().min(2).max(100).optional(),
  email: z.string().email().optional(),
  phone: z.string().max(32).nullable().optional(),
  role: z.enum(['customer', 'cashier', 'admin']).optional(),
  active: z.boolean().optional(),
  password: z.string().min(6).max(120).optional(),
});

export async function GET() {
  const session = await getServerSession();
  if (!session || session.role !== 'admin' || !(await isUserAccountActive(session.userId))) {
    return NextResponse.json({ success: false, error: 'Admin access required.' }, { status: 403 });
  }

  const users = await getUsersListForAdmin();
  return NextResponse.json({ success: true, users });
}

export async function PATCH(req: Request) {
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ success: false, error: 'Forbidden origin.' }, { status: 403 });
  }

  const session = await getServerSession();
  if (!session || session.role !== 'admin' || !(await isUserAccountActive(session.userId))) {
    return NextResponse.json({ success: false, error: 'Admin access required.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid user update.' },
        { status: 400 }
      );
    }

    const res = await updateUserByAdmin(parsed.data, session.userId);
    if (!res.success || !res.user) {
      return NextResponse.json(
        { success: false, error: res.error || 'Could not update user.' },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true, user: res.user });
  } catch (err) {
    await logRouteError('api/admin/users', err);
    return NextResponse.json({ success: false, error: 'Failed updating user.' }, { status: 500 });
  }
}
