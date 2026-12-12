import { logRouteError } from '@/lib/logger';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { dispatchCustomerDeliveryUpdateNotifications } from '@/lib/admin-alerts';
import { getServerSession, verifyRequestOrigin } from '@/lib/auth';
import { checkRateLimit, extractClientIp } from '@/lib/rate-limit';
import {
  createOnlineOrder,
  getOrderById,
  getOrdersList,
  isUserAccountActive,
  markCodOrderPaid,
  triggerCodOrderAdminAlert,
  updateOrderDeliveryTracking,
  updateOrderStatus,
} from '@/lib/store-repo';

const createOrderSchema = z.object({
  customerName: z.string().min(2).max(120),
  customerEmail: z.string().email(),
  customerPhone: z.string().min(6).max(32),
  shippingAddress: z.string().min(6).max(300),
  notes: z.string().max(400).optional(),
  promoCode: z.string().max(32).optional(),
  paymentMethod: z.enum(['card', 'momo', 'cash']).default('cash'),
  items: z
    .array(
      z.object({
        variantId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(100),
      })
    )
    .min(1)
    .max(50),
});

/**
 * Each COD order holds stock as soon as it is placed, so checkout is limited per
 * device (IP) and per phone number. Otherwise a script could hold every item in
 * the shop with fake orders.
 */
const CHECKOUT_LIMITS = {
  perIp: { limit: 8, windowMs: 60 * 60 * 1000 },
  perPhone: { limit: 5, windowMs: 24 * 60 * 60 * 1000 },
};

function normalizePhone(phone: string): string {
  return phone.replace(/[^0-9]/g, '').slice(-9);
}

function tooManyOrders(retryAfterSec: number) {
  return NextResponse.json(
    {
      success: false,
      error:
        'Too many orders have been placed from this device or phone number. Please wait a while or contact us to complete your order.',
    },
    { status: 429, headers: { 'Retry-After': String(retryAfterSec) } }
  );
}

const orderStatusEnum = z.enum([
  'pending',
  'paid',
  'processing',
  'shipped',
  'completed',
  'cancelled',
]);

const patchOrderSchema = z.union([
  z.object({
    action: z.literal('collect_cod_payment'),
    orderId: z.number().int().positive(),
  }),
  z.object({
    action: z.literal('update_tracking'),
    orderId: z.number().int().positive(),
    status: orderStatusEnum,
    courierName: z.string().max(120).optional().nullable(),
    courierPhone: z.string().max(40).optional().nullable(),
    estimatedDelivery: z.string().max(120).optional().nullable(),
    trackingNote: z.string().max(500).optional().nullable(),
    notifyCustomer: z.boolean().optional(),
  }),
  z.object({
    orderId: z.number().int().positive(),
    status: orderStatusEnum,
  }),
]);

export async function GET(req: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ success: false, error: 'Sign in required.' }, { status: 401 });
  }

  const isStaff = session.role === 'admin' || session.role === 'cashier';
  if (isStaff && !(await isUserAccountActive(session.userId))) {
    return NextResponse.json({ success: false, error: 'Account disabled.' }, { status: 403 });
  }

  const url = new URL(req.url);
  const orderIdParam = url.searchParams.get('orderId');

  if (orderIdParam !== null) {
    const orderId = Number(orderIdParam);
    if (!Number.isInteger(orderId) || orderId <= 0) {
      return NextResponse.json({ success: false, error: 'Invalid orderId.' }, { status: 400 });
    }
    const order = await getOrderById(orderId);
    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found.' }, { status: 404 });
    }
    if (!isStaff && order.userId !== session.userId) {
      return NextResponse.json({ success: false, error: 'Access denied.' }, { status: 403 });
    }
    return NextResponse.json({ success: true, order });
  }

  const channelParam = url.searchParams.get('channel');
  const channel = channelParam === 'online' || channelParam === 'pos' ? channelParam : undefined;

  if (isStaff) {
    const orders = await getOrdersList({ channel });
    return NextResponse.json({ success: true, orders });
  }

  const customerOrders = await getOrdersList({ userId: session.userId });
  return NextResponse.json({ success: true, orders: customerOrders });
}

export async function POST(req: Request) {
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ success: false, error: 'Forbidden origin.' }, { status: 403 });
  }
  try {
    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid checkout fields.' },
        { status: 400 }
      );
    }

    if (parsed.data.paymentMethod !== 'cash') {
      return NextResponse.json(
        {
          success: false,
          error:
            'Card Payment and Mobile Money are currently unavailable on storefront checkout. Please select Cash on Delivery.',
        },
        { status: 400 }
      );
    }

    const ipLimit = await checkRateLimit({
      key: `checkout:ip:${extractClientIp(req)}`,
      ...CHECKOUT_LIMITS.perIp,
    });
    if (!ipLimit.allowed) return tooManyOrders(ipLimit.retryAfterSec);

    const phoneKey = normalizePhone(parsed.data.customerPhone);
    if (phoneKey) {
      const phoneLimit = await checkRateLimit({
        key: `checkout:phone:${phoneKey}`,
        ...CHECKOUT_LIMITS.perPhone,
      });
      if (!phoneLimit.allowed) return tooManyOrders(phoneLimit.retryAfterSec);
    }

    const session = await getServerSession();

    const res = await createOnlineOrder({
      userId: session?.userId ?? null,
      customerName: parsed.data.customerName,
      customerEmail: parsed.data.customerEmail,
      customerPhone: parsed.data.customerPhone,
      shippingAddress: parsed.data.shippingAddress,
      notes: parsed.data.notes,
      promoCode: parsed.data.promoCode,
      paymentMethod: 'cash',
      confirmPaymentNow: false,
      reserveStockNow: true,
      items: parsed.data.items,
    });

    if (!res.success || !res.order) {
      return NextResponse.json({ success: false, error: res.error }, { status: 400 });
    }

    try {
      await triggerCodOrderAdminAlert(res.order);
    } catch (alertErr) {
      console.error('COD admin alert dispatch warning:', alertErr);
    }

    return NextResponse.json(
      {
        success: true,
        order: res.order,
        requiresWebhookConfirmation: false,
      },
      { status: 201 }
    );
  } catch (err) {
    await logRouteError('api/orders', err);
    return NextResponse.json({ success: false, error: 'Checkout failed.' }, { status: 500 });
  }
}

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
    return NextResponse.json({ success: false, error: 'Staff access required.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = patchOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid status payload.' }, { status: 400 });
    }

    if ('action' in parsed.data && parsed.data.action === 'collect_cod_payment') {
      const res = await markCodOrderPaid(parsed.data.orderId);
      if (!res.success) {
        return NextResponse.json({ success: false, error: res.error }, { status: 404 });
      }
      return NextResponse.json({ success: true, order: res.order });
    }

    if ('action' in parsed.data && parsed.data.action === 'update_tracking') {
      const res = await updateOrderDeliveryTracking({
        orderId: parsed.data.orderId,
        status: parsed.data.status,
        courierName: parsed.data.courierName,
        courierPhone: parsed.data.courierPhone,
        estimatedDelivery: parsed.data.estimatedDelivery,
        trackingNote: parsed.data.trackingNote,
      });
      if (!res.success || !res.order) {
        return NextResponse.json(
          { success: false, error: res.error || 'Order not found.' },
          { status: 404 }
        );
      }

      const notifyEnabled = parsed.data.notifyCustomer !== false;
      let notification: Awaited<ReturnType<typeof dispatchCustomerDeliveryUpdateNotifications>> = {
        emailStatus: 'disabled',
        emailDetail: 'Customer notification skipped.',
        smsStatus: 'disabled',
        smsDetail: 'Customer notification skipped.',
      };

      if (notifyEnabled) {
        try {
          notification = await dispatchCustomerDeliveryUpdateNotifications({
            order: res.order,
            enabled: true,
          });
        } catch (err) {
          console.error('Customer delivery update dispatch warning:', err);
        }
      }

      return NextResponse.json({
        success: true,
        order: res.order,
        notification,
      });
    }

    if (!('status' in parsed.data)) {
      return NextResponse.json({ success: false, error: 'Status is required.' }, { status: 400 });
    }

    const res = await updateOrderStatus(parsed.data.orderId, parsed.data.status);
    if (!res.success) {
      return NextResponse.json({ success: false, error: res.error }, { status: 404 });
    }
    return NextResponse.json({ success: true, order: res.order });
  } catch (err) {
    await logRouteError('api/orders', err);
    return NextResponse.json({ success: false, error: 'Status update failed.' }, { status: 500 });
  }
}
