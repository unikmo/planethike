import { cookies } from 'next/headers';
import { NextRequest } from 'next/server';
import {
  HOST_SESSION_COOKIE,
  findActiveToken,
  readHostSession,
  verifyAdminBasicHeader,
} from './auth';

export function requireAdmin(request: NextRequest) {
  return verifyAdminBasicHeader(request.headers.get('authorization'));
}

export async function hostSessionFromCookies(citySlug: string) {
  const jar = await cookies();
  return readHostSession(jar.get(HOST_SESSION_COOKIE)?.value, citySlug);
}

export function hostSessionFromRequest(request: NextRequest, citySlug: string) {
  const cookie = request.cookies.get(HOST_SESSION_COOKIE)?.value;
  const session = readHostSession(cookie, citySlug);
  if (session) return session;
  const token = request.nextUrl.searchParams.get('token') || request.headers.get('x-planethike-host-token');
  if (!token) return null;
  const active = findActiveToken(citySlug, token);
  if (!active) return null;
  return { id: 'token', city_slug: citySlug, token_id: active.id, expires_at: '', revoked_at: null };
}
