import { NextRequest, NextResponse } from 'next/server';
import { createCity, listAllCities, listPendingDrafts } from '../../../../lib/cities';
import { requireAdmin } from '../../../../lib/request-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  if (!requireAdmin(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json({ cities: listAllCities(), drafts: listPendingDrafts() });
}

export async function POST(request: NextRequest) {
  if (!requireAdmin(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    const body = await request.json();
    const city = createCity({
      slug: String(body.slug || ''),
      name: String(body.name || ''),
      country_code: String(body.country_code || ''),
      country: String(body.country || ''),
    });
    return NextResponse.json({ ok: true, city });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Could not create city.' }, { status: 400 });
  }
}
