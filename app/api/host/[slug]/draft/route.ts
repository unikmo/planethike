import { NextRequest, NextResponse } from 'next/server';
import { queueAdminAlert } from '../../../../../lib/admin-alerts';
import { getCity, getPendingDraft, saveHostDraft } from '../../../../../lib/cities';
import { HOST_FORBIDDEN_DRAFT_FIELDS } from '../../../../../lib/faq';
import { hostSessionFromRequest } from '../../../../../lib/request-auth';
import { isSafeSlug } from '../../../../../lib/sanitize';
import { stageCityImage } from '../../../../../lib/uploads';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function fileBuffer(value: FormDataEntryValue | null) {
  if (!value || typeof value === 'string') return null;
  const file = value as File;
  if (!file.size) return null;
  return { name: file.name, buffer: Buffer.from(await file.arrayBuffer()) };
}

function forbiddenField(form: FormData) {
  for (const field of HOST_FORBIDDEN_DRAFT_FIELDS) {
    if (form.has(field)) return field;
  }
  return null;
}

export async function GET(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  if (!isSafeSlug(slug) || !getCity(slug) || !hostSessionFromRequest(request, slug)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.json({ draft: getPendingDraft(slug), city: getCity(slug) });
}

export async function POST(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  if (!isSafeSlug(slug) || !getCity(slug) || !hostSessionFromRequest(request, slug)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const form = await request.formData();
    const blocked = forbiddenField(form);
    if (blocked) {
      return NextResponse.json({ error: 'City Hosts cannot edit that field.' }, { status: 403 });
    }
    const uploads: { org_logo_staging?: string | null; photo1_staging?: string | null; photo2_staging?: string | null } = {};
    const logo = await fileBuffer(form.get('org_logo'));
    const photo1 = await fileBuffer(form.get('photo1'));
    const photo2 = await fileBuffer(form.get('photo2'));
    if (logo) uploads.org_logo_staging = await stageCityImage(slug, logo.name, logo.buffer);
    if (photo1) uploads.photo1_staging = await stageCityImage(slug, photo1.name, photo1.buffer);
    if (photo2) uploads.photo2_staging = await stageCityImage(slug, photo2.name, photo2.buffer);

    const draft = saveHostDraft(slug, {
      org_name: form.get('org_name'),
      whatsapp_url: form.get('whatsapp_url'),
      meeting_point: form.get('meeting_point'),
      route_details: form.get('route_details'),
      faq_meeting: form.get('faq_meeting'),
      faq_route: form.get('faq_route'),
      faq_weather: form.get('faq_weather'),
    }, uploads);

    const city = getCity(slug);
    queueAdminAlert({
      eventType: 'City Host draft',
      userName: draft?.org_name || city?.name || slug,
      userEmail: 'unspecified',
      details: [
        { label: 'City', value: city?.name || slug },
        { label: 'Organisation', value: draft?.org_name || '' },
        { label: 'WhatsApp', value: draft?.whatsapp_url || '' },
        { label: 'Meeting point', value: draft?.meeting_point || '' },
        { label: 'Route', value: draft?.route_details || '' },
      ],
      actionTaken: 'Draft pending admin approval',
    }, 'host_alert');

    return NextResponse.json({ ok: true, draft, live: false });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Could not save draft.' }, { status: 400 });
  }
}
