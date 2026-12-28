import { NextRequest, NextResponse } from 'next/server';
import { rejectDraft } from '../../../../../../lib/cities';
import { requireAdmin } from '../../../../../../lib/request-auth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  if (!requireAdmin(request)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await context.params;
  const draftId = Number(id);
  if (!Number.isInteger(draftId) || draftId < 1) return NextResponse.json({ error: 'Draft not found.' }, { status: 404 });
  try {
    const body = await request.json().catch(() => ({}));
    rejectDraft(draftId, body?.note);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Could not reject draft.' }, { status: 400 });
  }
}
