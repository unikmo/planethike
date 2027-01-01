import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '../../../../lib/request-auth';
import {
  countVerifiedCityLeads,
  listVerifiedCityLeads,
  verifiedCityLeadsCsv,
} from '../../../../lib/registrations';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  if (!requireAdmin(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (request.nextUrl.searchParams.get('format') === 'csv') {
    return new NextResponse(verifiedCityLeadsCsv(), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="verified-city-leads.csv"',
      },
    });
  }
  return NextResponse.json({
    verified_count: countVerifiedCityLeads(),
    records: listVerifiedCityLeads(),
  });
}
