import { logRouteError } from '@/lib/logger';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerSession, verifyRequestOrigin } from '@/lib/auth';
import { isUserAccountActive, updateVariantStockAndPrice } from '@/lib/store-repo';

const updateVariantSchema = z.object({
  variantId: z.number().int().positive(),
  stock: z.number().int().min(0),
  priceCents: z.number().int().min(100),
});

export async function PATCH(req: Request) {
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ success: false, error: 'Forbidden origin.' }, { status: 403 });
  }
  const session = await getServerSession();
  if (
    !session ||
    (session.role !== 'admin' && session.role !== 'cashier') ||
    !(await isUserAccountActive(session.userId))
  ) {
    return NextResponse.json({ success: false, error: 'Staff authorization required.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = updateVariantSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid variant update.' },
        { status: 400 }
      );
    }
    const res = await updateVariantStockAndPrice(parsed.data);
    if (!res.success) {
      return NextResponse.json({ success: false, error: res.error }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    await logRouteError('api/catalog/variant', err);
    return NextResponse.json({ success: false, error: 'Update failed.' }, { status: 500 });
  }
}
