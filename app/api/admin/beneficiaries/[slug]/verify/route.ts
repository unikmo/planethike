import { NextRequest, NextResponse } from 'next/server';
import { verifyBeneficiary } from '../../../../../../lib/beneficiaries';
import { getCity } from '../../../../../../lib/cities';
import { errorStatus } from '../../../../../../lib/http-error';
import { requireAdmin } from '../../../../../../lib/request-auth';
import { isSafeSlug } from '../../../../../../lib/sanitize';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  if (!requireAdmin(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { slug } = await context.params;
  if (!isSafeSlug(slug) || !getCity(slug)) return NextResponse.json({ error: 'City not found.' }, { status: 404 });
  try {
    const body = await request.json().catch(() => ({}));
    const beneficiary = verifyBeneficiary(slug, process.env.ADMIN_USER || 'admin', body?.note);
    return NextResponse.json({ ok: true, beneficiary });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not verify beneficiary.' },
      { status: errorStatus(error) },
    );
  }
}
