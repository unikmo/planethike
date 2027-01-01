import { NextRequest, NextResponse } from 'next/server';
import { updateVerifiedBeneficiary } from '../../../../../lib/beneficiaries';
import { getCity } from '../../../../../lib/cities';
import { errorStatus } from '../../../../../lib/http-error';
import { requireAdmin } from '../../../../../lib/request-auth';
import { isSafeSlug } from '../../../../../lib/sanitize';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  if (!requireAdmin(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { slug } = await context.params;
  if (!isSafeSlug(slug) || !getCity(slug)) return NextResponse.json({ error: 'City not found.' }, { status: 404 });
  try {
    const body = await request.json();
    const beneficiary = updateVerifiedBeneficiary(slug, body, process.env.ADMIN_USER || 'admin');
    return NextResponse.json({ ok: true, beneficiary });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not update beneficiary.' },
      { status: errorStatus(error) },
    );
  }
}
