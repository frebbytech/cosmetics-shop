import { logRouteError } from '@/lib/logger';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerSession, verifyRequestOrigin } from '@/lib/auth';
import {
  getAdminAlerts,
  getNotificationSettings,
  isUserAccountActive,
  markAdminAlertsRead,
  triggerCodOrderAdminAlert,
  updateNotificationSettings,
} from '@/lib/store-repo';
import type { OrderDTO } from '@/lib/types';

const patchAlertsSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('update_settings'),
    emailEnabled: z.boolean().optional(),
    smsEnabled: z.boolean().optional(),
    customEmails: z.array(z.string().max(160)).max(25).optional(),
    customPhones: z.array(z.string().max(32)).max(25).optional(),
  }),
  z.object({
    action: z.literal('mark_read'),
    alertId: z.number().int().positive().optional(),
  }),
]);

const postAlertsSchema = z.object({
  action: z.literal('send_test'),
});

async function requireActiveAdmin() {
  const session = await getServerSession();
  if (!session || session.role !== 'admin' || !(await isUserAccountActive(session.userId))) {
    return null;
  }
  return session;
}

export async function GET() {
  const admin = await requireActiveAdmin();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Admin access required.' }, { status: 403 });
  }

  try {
    const [{ alerts, unreadCount }, settings] = await Promise.all([
      getAdminAlerts(),
      getNotificationSettings(),
    ]);
    return NextResponse.json({ success: true, alerts, unreadCount, settings });
  } catch (err) {
    await logRouteError('api/admin/alerts', err);
    return NextResponse.json(
      { success: false, error: 'Failed to load admin alerts and settings.' },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ success: false, error: 'Forbidden origin.' }, { status: 403 });
  }
  const admin = await requireActiveAdmin();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Admin access required.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = patchAlertsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Invalid alert payload.' },
        { status: 400 }
      );
    }

    if (parsed.data.action === 'mark_read') {
      await markAdminAlertsRead(parsed.data.alertId);
      const { alerts, unreadCount } = await getAdminAlerts();
      return NextResponse.json({ success: true, alerts, unreadCount });
    }

    const settings = await updateNotificationSettings({
      emailEnabled: parsed.data.emailEnabled,
      smsEnabled: parsed.data.smsEnabled,
      customEmails: parsed.data.customEmails,
      customPhones: parsed.data.customPhones,
    });

    return NextResponse.json({ success: true, settings });
  } catch (err) {
    await logRouteError('api/admin/alerts', err);
    return NextResponse.json(
      { success: false, error: 'Could not update notification settings.' },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ success: false, error: 'Forbidden origin.' }, { status: 403 });
  }
  const admin = await requireActiveAdmin();
  if (!admin) {
    return NextResponse.json({ success: false, error: 'Admin access required.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = postAlertsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid test alert request.' }, { status: 400 });
    }

    const testOrder: OrderDTO = {
      id: 0,
      orderNumber: `BT-TEST-${Math.floor(100 + Math.random() * 900)}`,
      userId: null,
      cashierId: null,
      cashierName: null,
      channel: 'online',
      status: 'pending',
      paymentMethod: 'cash',
      paymentStatus: 'pending',
      customerName: 'Abena Mensah (Test)',
      customerEmail: 'abena.test@example.com',
      customerPhone: '+233 24 000 0000',
      shippingAddress: 'Osu Oxford Street, Accra',
      notes: 'Test dispatch triggered from Admin Alerts',
      promoCode: null,
      subtotalCents: 18500,
      discountCents: 0,
      shippingCents: 0,
      totalCents: 18500,
      amountTenderedCents: 0,
      changeDueCents: 0,
      paymentReference: 'TEST-COD',
      createdAt: new Date().toISOString(),
      items: [
        {
          id: 0,
          variantId: null,
          productName: 'Silk Matte Lipstick',
          shadeName: 'Rosewood',
          sku: 'BT-LIP-001',
          quantity: 1,
          unitPriceCents: 18500,
          discountCents: 0,
          lineTotalCents: 18500,
        },
      ],
    };

    const alert = await triggerCodOrderAdminAlert(testOrder, true);
    const [{ alerts, unreadCount }, settings] = await Promise.all([
      getAdminAlerts(),
      getNotificationSettings(),
    ]);

    return NextResponse.json({
      success: true,
      alert,
      alerts,
      unreadCount,
      settings,
    });
  } catch (err) {
    await logRouteError('api/admin/alerts', err);
    return NextResponse.json(
      { success: false, error: 'Failed to dispatch test alert.' },
      { status: 500 }
    );
  }
}
