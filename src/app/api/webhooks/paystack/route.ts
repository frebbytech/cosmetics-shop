import { logRouteError } from '@/lib/logger';
import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { confirmOnlineOrderPayment } from '@/lib/store-repo';

const webhookSchema = z.object({
  event: z.string(),
  data: z.object({
    reference: z.string().min(3),
    status: z.string().optional(),
  }),
});

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY?.trim();

    if (!paystackSecret || paystackSecret.includes('MY_')) {
      return NextResponse.json(
        { success: false, error: 'Paystack webhook verification is not configured.' },
        { status: 503 }
      );
    }

    const signature = req.headers.get('x-paystack-signature') || '';
    const computed = crypto
      .createHmac('sha512', paystackSecret)
      .update(rawBody)
      .digest('hex');

    const sigBuf = Buffer.from(signature);
    const compBuf = Buffer.from(computed);
    if (sigBuf.length !== compBuf.length || !crypto.timingSafeEqual(sigBuf, compBuf)) {
      return NextResponse.json({ success: false, error: 'Invalid webhook signature.' }, { status: 401 });
    }

    const parsedJson = JSON.parse(rawBody);
    const parsed = webhookSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid webhook payload.' }, { status: 400 });
    }

    if (parsed.data.event === 'charge.success') {
      const confirmed = await confirmOnlineOrderPayment(parsed.data.data.reference);
      if (!confirmed.success) {
        return NextResponse.json({ success: false, error: confirmed.error }, { status: 400 });
      }
      return NextResponse.json({ success: true, order: confirmed.order });
    }

    return NextResponse.json({ success: true, ignored: true });
  } catch (err) {
    await logRouteError('api/webhooks/paystack', err);
    return NextResponse.json({ success: false, error: 'Webhook processing failed.' }, { status: 500 });
  }
}
