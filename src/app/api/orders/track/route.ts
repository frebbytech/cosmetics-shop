import { logRouteError } from '@/lib/logger';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyRequestOrigin } from '@/lib/auth';
import { checkRateLimit, extractClientIp } from '@/lib/rate-limit';
import { trackGuestOrder } from '@/lib/store-repo';

const trackOrderSchema = z.object({
  orderNumber: z.string().trim().min(3, 'Enter your order number.').max(40),
  contact: z.string().trim().min(4, 'Enter the phone or email used at checkout.').max(120),
});

export async function POST(req: Request) {
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ success: false, error: 'Forbidden origin.' }, { status: 403 });
  }

  const clientIp = extractClientIp(req);
  const rl = await checkRateLimit({
    key: `track:${clientIp}`,
    limit: 25,
    windowMs: 10 * 60 * 1000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'Too many tracking requests. Please wait a few minutes.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  try {
    const body = await req.json();
    const parsed = trackOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Enter your order number and checkout phone or email.',
        },
        { status: 400 }
      );
    }

    const order = await trackGuestOrder({
      orderNumber: parsed.data.orderNumber,
      contact: parsed.data.contact,
    });

    if (!order) {
      return NextResponse.json(
        {
          success: false,
          error:
            'No matching order was found. Check your order number and the phone number or email used at checkout.',
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      order: {
        ...order,
        userId: null,
        cashierId: null,
        cashierName: null,
        customerEmail: null,
        customerPhone: null,
        notes: null,
        paymentReference: null,
      },
    });
  } catch (err) {
    await logRouteError('api/orders/track', err);
    return NextResponse.json(
      { success: false, error: 'Could not look up order tracking right now.' },
      { status: 500 }
    );
  }
}
