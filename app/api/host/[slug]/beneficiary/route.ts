import { NextRequest, NextResponse } from 'next/server';
import { getCityBeneficiary, submitHostBeneficiary } from '../../../../../lib/beneficiaries';
import { getCity } from '../../../../../lib/cities';
import { errorStatus } from '../../../../../lib/http-error';
import { hostSessionFromRequest } from '../../../../../lib/request-auth';
import { isSafeSlug } from '../../../../../lib/sanitize';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  if (!isSafeSlug(slug) || !getCity(slug) || !hostSessionFromRequest(request, slug)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.json({ beneficiary: getCityBeneficiary(slug) });
}

export async function POST(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  if (!isSafeSlug(slug) || !getCity(slug) || !hostSessionFromRequest(request, slug)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const contentType = request.headers.get('content-type') || '';
    const body = contentType.includes('application/json')
      ? await request.json()
      : Object.fromEntries((await request.formData()).entries());
    const beneficiary = submitHostBeneficiary(slug, body);
    return NextResponse.json({ ok: true, beneficiary });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not submit beneficiary.' },
      { status: errorStatus(error) },
    );
  }
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  return POST(request, context);
}
