import { NextRequest, NextResponse } from 'next/server';
import { consumeVerificationToken } from '../../../lib/email-verification';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function tokenFrom(request: NextRequest, bodyToken?: unknown) {
  const query = request.nextUrl.searchParams.get('token');
  if (typeof bodyToken === 'string' && bodyToken.trim()) return bodyToken.trim();
  return query?.trim() || '';
}

function payload(result: ReturnType<typeof consumeVerificationToken>) {
  if (result.status === 'verified' || result.status === 'already_verified') {
    return NextResponse.json({ ok: true, status: result.status, kind: result.kind });
  }
  return NextResponse.json({ ok: false, status: result.status }, { status: 400 });
}

export async function GET(request: NextRequest) {
  return payload(consumeVerificationToken(tokenFrom(request)));
}

export async function POST(request: NextRequest) {
  let bodyToken: unknown;
  try {
    const body = await request.json();
    bodyToken = body?.token;
  } catch {
    bodyToken = undefined;
  }
  return payload(consumeVerificationToken(tokenFrom(request, bodyToken)));
}
