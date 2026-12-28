import { NextRequest, NextResponse } from 'next/server';
import { issueHostToken, revokeHostTokens } from '../../../../../../lib/auth';
import { getCity } from '../../../../../../lib/cities';
import { requireAdmin } from '../../../../../../lib/request-auth';
import { isSafeSlug } from '../../../../../../lib/sanitize';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  if (!requireAdmin(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { slug } = await context.params;
  if (!isSafeSlug(slug) || !getCity(slug)) return NextResponse.json({ error: 'City not found.' }, { status: 404 });
  const token = issueHostToken(slug);
  const origin = process.env.PLANETHIKE_PUBLIC_ORIGIN?.replace(/\/$/, '') || 'https://planethike.org';
  return NextResponse.json({
    ok: true,
    token,
    magic_link: `${origin}/host/${slug}?token=${encodeURIComponent(token)}`,
  });
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  if (!requireAdmin(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { slug } = await context.params;
  if (!isSafeSlug(slug) || !getCity(slug)) return NextResponse.json({ error: 'City not found.' }, { status: 404 });
  revokeHostTokens(slug);
  return NextResponse.json({ ok: true });
}
