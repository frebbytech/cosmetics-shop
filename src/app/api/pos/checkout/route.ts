import { logRouteError } from '@/lib/logger';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerSession, verifyRequestOrigin } from '@/lib/auth';
import {
  createPosSale,
  getAdminShiftSummaries,
  getShiftSummary,
  isUserAccountActive,
} from '@/lib/store-repo';

const posCheckoutSchema = z.object({
  customerName: z.string().max(120).default('Walk-in Customer'),
  customerPhone: z.string().max(32).optional(),
  paymentMethod: z.enum(['cash', 'momo', 'card', 'split']),
  amountTenderedCents: z.number().int().min(0),
  cartDiscountType: z.enum(['fixed', 'percentage']).default('fixed'),
  cartDiscountValue: z.number().int().min(0).default(0),
  notes: z.string().max(400).optional(),
  items: z
    .array(
      z.object({
        variantId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(200),
        discountCents: z.number().int().min(0).default(0),
      })
    )
    .min(1),
});

export async function GET(req: Request) {
  const session = await getServerSession();
  if (
    !session ||
    (session.role !== 'admin' && session.role !== 'cashier') ||
    !(await isUserAccountActive(session.userId))
  ) {
    return NextResponse.json({ success: false, error: 'Active staff access required.' }, { status: 403 });
  }

  const url = new URL(req.url);
  const rawDate = url.searchParams.get('date');
  const dateParam = rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : undefined;

  if (session.role === 'cashier') {
    const summary = await getShiftSummary({
      mode: 'day',
      date: dateParam,
      cashierId: session.userId,
      includeOnline: false,
    });
    return NextResponse.json({
      success: true,
      scope: 'cashier',
      summary: {
        ...summary,
        cashierId: session.userId,
        cashierName: session.name,
      },
    });
  }

  const rawMode = url.searchParams.get('mode');
  const mode: 'day' | 'cumulative' | 'range' =
    rawMode === 'cumulative' || rawMode === 'range' ? rawMode : 'day';
  const rawStartDate = url.searchParams.get('startDate');
  const startDateParam =
    rawStartDate && /^\d{4}-\d{2}-\d{2}$/.test(rawStartDate) ? rawStartDate : undefined;
  const rawEndDate = url.searchParams.get('endDate');
  const endDateParam =
    rawEndDate && /^\d{4}-\d{2}-\d{2}$/.test(rawEndDate) ? rawEndDate : undefined;
  const rawChannel = url.searchParams.get('channel');
  const channelParam: 'all' | 'pos' | 'online' =
    rawChannel === 'pos' || rawChannel === 'online' ? rawChannel : 'all';

  const rawCashierId = url.searchParams.get('cashierId');
  const requestedCashierId =
    rawCashierId && /^\d+$/.test(rawCashierId) ? Number(rawCashierId) : undefined;

  const rawPaymentMethod = url.searchParams.get('paymentMethod');
  const paymentMethodParam =
    rawPaymentMethod === 'cash' ||
    rawPaymentMethod === 'momo' ||
    rawPaymentMethod === 'card' ||
    rawPaymentMethod === 'split'
      ? rawPaymentMethod
      : 'all';

  const rawPaymentStatus = url.searchParams.get('paymentStatus');
  const paymentStatusParam =
    rawPaymentStatus === 'paid' ||
    rawPaymentStatus === 'pending' ||
    rawPaymentStatus === 'failed'
      ? rawPaymentStatus
      : 'all';

  const rawOrderStatus = url.searchParams.get('orderStatus');
  const orderStatusParam =
    rawOrderStatus === 'pending' ||
    rawOrderStatus === 'paid' ||
    rawOrderStatus === 'processing' ||
    rawOrderStatus === 'shipped' ||
    rawOrderStatus === 'completed' ||
    rawOrderStatus === 'cancelled'
      ? rawOrderStatus
      : 'all';

  const searchParam = url.searchParams.get('search')?.trim().slice(0, 120) || undefined;
  const rawTzOffset = url.searchParams.get('tzOffsetMinutes');
  const tzOffsetMinutes =
    rawTzOffset && /^-?\d+$/.test(rawTzOffset) ? Number(rawTzOffset) : undefined;

  const adminShift = await getAdminShiftSummaries({
    mode,
    date: dateParam,
    startDate: startDateParam,
    endDate: endDateParam,
    channel: channelParam,
    cashierId: requestedCashierId,
    paymentMethod: paymentMethodParam,
    paymentStatus: paymentStatusParam,
    orderStatus: orderStatusParam,
    search: searchParam,
    tzOffsetMinutes,
  });

  const summary =
    requestedCashierId !== undefined
      ? await getShiftSummary({
          mode,
          date: dateParam,
          startDate: adminShift.startDate,
          endDate: adminShift.endDate,
          channel: channelParam,
          cashierId: requestedCashierId,
          paymentMethod: paymentMethodParam,
          paymentStatus: paymentStatusParam,
          orderStatus: orderStatusParam,
          search: searchParam,
          tzOffsetMinutes,
          includeOnline: false,
        })
      : adminShift.overall;

  return NextResponse.json({
    success: true,
    scope: requestedCashierId !== undefined ? 'cashier' : 'overall',
    mode: adminShift.mode,
    date: adminShift.date,
    startDate: adminShift.startDate,
    endDate: adminShift.endDate,
    summary,
    overall: adminShift.overall,
    cashierSummaries: adminShift.cashierSummaries,
    matchingOrders: adminShift.matchingOrders,
  });
}

export async function POST(req: Request) {
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ success: false, error: 'Forbidden origin.' }, { status: 403 });
  }
  const session = await getServerSession();
  if (
    !session ||
    (session.role !== 'admin' && session.role !== 'cashier') ||
    !(await isUserAccountActive(session.userId))
  ) {
    return NextResponse.json(
      { success: false, error: 'Active Cashier or Admin login required.' },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const parsed = posCheckoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid POS checkout payload.' },
        { status: 400 }
      );
    }

    const res = await createPosSale({
      cashierId: session.userId,
      cashierName: session.name,
      customerName: parsed.data.customerName,
      customerPhone: parsed.data.customerPhone,
      paymentMethod: parsed.data.paymentMethod,
      amountTenderedCents: parsed.data.amountTenderedCents,
      cartDiscountType: parsed.data.cartDiscountType,
      cartDiscountValue: parsed.data.cartDiscountValue,
      notes: parsed.data.notes,
      items: parsed.data.items,
    });

    if (!res.success || !res.order) {
      return NextResponse.json({ success: false, error: res.error }, { status: 400 });
    }

    return NextResponse.json({ success: true, order: res.order }, { status: 201 });
  } catch (err) {
    await logRouteError('api/pos/checkout', err);
    return NextResponse.json({ success: false, error: 'POS sale failed.' }, { status: 500 });
  }
}
