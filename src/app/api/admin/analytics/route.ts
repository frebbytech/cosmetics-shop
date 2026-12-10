import { NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth';
import { getSalesAnalytics, isUserAccountActive } from '@/lib/store-repo';

export async function GET() {
  const session = await getServerSession();
  if (!session || session.role !== 'admin' || !(await isUserAccountActive(session.userId))) {
    return NextResponse.json({ success: false, error: 'Admin access required.' }, { status: 403 });
  }

  try {
    const analytics = await getSalesAnalytics();
    return NextResponse.json({ success: true, analytics });
  } catch (err) {
    console.error('Failed generating sales analytics:', err);
    return NextResponse.json(
      { success: false, error: 'Could not load sales analytics.' },
      { status: 500 }
    );
  }
}
