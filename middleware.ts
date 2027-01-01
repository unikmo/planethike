import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { adminCredentialsConfigured, verifyAdminBasicHeader } from './lib/admin-auth';

export const runtime = 'nodejs';

const NOINDEX = 'noindex, nofollow, noarchive';

function withNoIndex(response: NextResponse) {
  response.headers.set('X-Robots-Tag', NOINDEX);
  return response;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/') || pathname === '/api/admin' || pathname.startsWith('/api/admin/');
  const isHost = pathname === '/host' || pathname.startsWith('/host/');
  const isHostManage = pathname === '/city-leads/manage';
  const isVerify = pathname === '/verify' || pathname.startsWith('/verify/');

  if (isAdmin) {
    if (!adminCredentialsConfigured()) {
      return withNoIndex(new NextResponse('Admin is not configured.', { status: 503 }));
    }
    if (!verifyAdminBasicHeader(request.headers.get('authorization'))) {
      return withNoIndex(new NextResponse('Authentication required.', {
        status: 401,
        headers: { 'WWW-Authenticate': 'Basic realm="PlanetHike Admin"' },
      }));
    }
  }

  const response = NextResponse.next();
  if (isAdmin || isHost || isHostManage || isVerify) response.headers.set('X-Robots-Tag', NOINDEX);
  return response;
}

export const config = {
  matcher: ['/admin', '/admin/:path*', '/api/admin', '/api/admin/:path*', '/host', '/host/:path*', '/city-leads/manage', '/verify', '/verify/:path*'],
};
