import { logRouteError } from '@/lib/logger';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerSession, verifyRequestOrigin } from '@/lib/auth';
import {
  createPromoCode,
  getPromoCodesList,
  isUserAccountActive,
  validatePromoCode,
} from '@/lib/store-repo';

const validateSchema = z.object({
  action: z.literal('validate').optional(),
  code: z.string().min(1).max(32),
  subtotalCents: z.number().int().min(0),
});

const createSchema = z.object({
  action: z.literal('create'),
  code: z.string().min(2).max(24),
  discountType: z.enum(['percentage', 'fixed']),
  discountValue: z.number().int().min(1),
  minSubtotalCents: z.number().int().min(0).default(0),
});

export async function GET() {
  const session = await getServerSession();
  if (!session || session.role !== 'admin' || !(await isUserAccountActive(session.userId))) {
    return NextResponse.json({ success: false, error: 'Admin access required.' }, { status: 403 });
  }
  const promos = await getPromoCodesList();
  return NextResponse.json({ success: true, promos });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (body?.action === 'create') {
      if (!verifyRequestOrigin(req)) {
        return NextResponse.json({ success: false, error: 'Forbidden origin.' }, { status: 403 });
      }
      const session = await getServerSession();
      if (!session || session.role !== 'admin' || !(await isUserAccountActive(session.userId))) {
        return NextResponse.json({ success: false, error: 'Admin access required.' }, { status: 403 });
      }
      const parsed = createSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { success: false, error: parsed.error.issues[0]?.message || 'Invalid promo payload.' },
          { status: 400 }
        );
      }
      const created = await createPromoCode(parsed.data);
      if (!created.success) {
        return NextResponse.json({ success: false, error: created.error }, { status: 400 });
      }
      return NextResponse.json({ success: true, promo: created.promo }, { status: 201 });
    }

    const parsed = validateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: 'Provide a promo code and subtotal.' },
        { status: 400 }
      );
    }
    const result = await validatePromoCode(parsed.data.code, parsed.data.subtotalCents);
    return NextResponse.json({ success: result.valid, ...result });
  } catch (err) {
    await logRouteError('api/promo', err);
    return NextResponse.json({ success: false, error: 'Promo request failed.' }, { status: 500 });
  }
}
