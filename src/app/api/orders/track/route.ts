import { NextResponse } from 'next/server';
import { z } from 'zod';
import { trackGuestOrder } from '@/lib/store-repo';

const trackOrderSchema = z.object({
  orderNumber: z.string().trim().min(3, 'Enter your order number.').max(40),
  contact: z.string().trim().min(4, 'Enter the phone or email used at checkout.').max(120),
});

export async function POST(req: Request) {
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
        cashierId: null,
        cashierName: null,
      },
    });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Could not look up order tracking right now.' },
      { status: 500 }
    );
  }
}
