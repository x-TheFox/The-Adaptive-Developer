import { NextRequest, NextResponse } from 'next/server';
import { getAnalyticsSummary } from '@/lib/cms';
import { requireAdminSession } from '@/lib/cms/route-helpers';

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdminSession();
    if (!auth.ok) return auth.response;

    const daysParam = request.nextUrl.searchParams.get('days');
    const parsedDays = daysParam ? Number(daysParam) : 30;
    const windowDays =
      Number.isFinite(parsedDays) && parsedDays > 0 ? Math.floor(parsedDays) : 30;

    const summary = await getAnalyticsSummary(windowDays);
    return NextResponse.json({ success: true, data: summary });
  } catch (error) {
    console.error('Error fetching analytics summary:', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch analytics summary' },
      { status: 500 }
    );
  }
}
