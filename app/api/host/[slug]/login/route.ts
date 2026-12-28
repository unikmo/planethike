import { NextRequest, NextResponse } from 'next/server';
import { HOST_SESSION_COOKIE, createHostSession, findActiveToken, hostCookieOptions } from '../../../../../lib/auth';
import { getCity } from '../../../../../lib/cities';
import { isSafeSlug } from '../../../../../lib/sanitize';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const token = request.nextUrl.searchParams.get('token') || '';
  if (!isSafeSlug(slug) || !getCity(slug) || !token) {
    return NextResponse.json({ error: 'Invalid host link.' }, { status: 401 });
  }
  const active = findActiveToken(slug, token);
  if (!active) return NextResponse.json({ error: 'Invalid host link.' }, { status: 401 });
  const session = createHostSession(slug, active.id);
  const redirect = new NextResponse(null, {
    status: 303,
    headers: {
      Location: `/host/${slug}`,
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
    },
  });
  redirect.cookies.set(HOST_SESSION_COOKIE, session.id, hostCookieOptions(new Date(session.expires)));
  return redirect;
}
