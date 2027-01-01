import { NextRequest, NextResponse } from 'next/server';
import { getCity } from '../../../../../lib/cities';
import { hostSessionFromRequest } from '../../../../../lib/request-auth';
import { cityRoster } from '../../../../../lib/roster';
import { isSafeSlug } from '../../../../../lib/sanitize';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  if (!isSafeSlug(slug) || !getCity(slug) || !hostSessionFromRequest(request, slug)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.json(cityRoster(slug));
}
