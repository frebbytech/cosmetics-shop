import { NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import {
  buildOrdersExportBuffer,
  type ExportChannelFilter,
  type ExportFormat,
} from '@/lib/spreadsheet';
import { getOrdersList, isUserAccountActive } from '@/lib/store-repo';

export async function GET(req: Request) {
  const session = await getServerSession();
  if (!session || session.role !== 'admin' || !(await isUserAccountActive(session.userId))) {
    return NextResponse.json({ success: false, error: 'Admin access required.' }, { status: 403 });
  }

  try {
    const url = new URL(req.url);
    const formatParam = url.searchParams.get('format')?.toLowerCase();
    const format: ExportFormat = formatParam === 'xlsx' ? 'xlsx' : 'csv';

    const channelParam = url.searchParams.get('channel')?.toLowerCase();
    const channel: ExportChannelFilter =
      channelParam === 'pos' || channelParam === 'online' ? channelParam : 'all';

    const orders = await getOrdersList({
      channel: channel === 'all' ? undefined : channel,
      limit: 5000,
    });

    const buffer = await buildOrdersExportBuffer(orders, format, channel);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filePrefix =
      channel === 'all' ? 'beauten-orders-all' : `beauten-orders-${channel}`;
    const ext = format === 'xlsx' ? 'xlsx' : 'csv';
    const contentType =
      format === 'xlsx'
        ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        : 'text/csv; charset=utf-8';

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${filePrefix}-${dateStamp}.${ext}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('Failed exporting orders:', err);
    return NextResponse.json(
      { success: false, error: 'Could not export orders.' },
      { status: 500 }
    );
  }
}
