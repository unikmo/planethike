import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  // Workers receive this existing public measurement ID at runtime. Use a
  // dynamic lookup so Next.js does not replace it at bundle-build time.
  const key = 'NEXT_PUBLIC_GA_MEASUREMENT_ID';
  const id = process.env[key]?.trim();
  const measurementId = /^G-[A-Z0-9]{6,20}$/.test(id ?? '') ? id : null;
  return NextResponse.json({ measurementId }, {
    headers: { 'Cache-Control': 'public, max-age=300' },
  });
}
