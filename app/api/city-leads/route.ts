import { NextRequest, NextResponse } from 'next/server';
import { countryByCode } from '../../locations';
import { queueAdminAlert } from '../../../lib/admin-alerts';
import { getDb, utcNow } from '../../../lib/db';
import {
  createVerificationSecret,
  queueVerificationEmail,
  refreshCityLeadVerification,
} from '../../../lib/email-verification';
import { sanitizePlainText } from '../../../lib/sanitize';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const firstName = sanitizePlainText(body.first_name, 80);
    const lastName = sanitizePlainText(body.last_name, 80);
    const email = String(body.email || '').trim().toLowerCase();
    const countryCode = String(body.country_code || '').trim().toUpperCase();
    const city = sanitizePlainText(body.city, 120);
    const currentRole = sanitizePlainText(body.current_role, 160);
    const localNetwork = String(body.local_network || '').trim();
    const crewStatus = String(body.crew_status || '').trim();
    const organizingExperience = sanitizePlainText(body.organizing_experience, 1800);
    const motivation = sanitizePlainText(body.motivation, 1800);
    const company = String(body.company || '').trim();
    const routePermitAck = body.route_permit_ack === true || body.route_permit_ack === 'on';
    const safetyAccessibilityAck = body.safety_accessibility_ack === true || body.safety_accessibility_ack === 'on';
    const privacyAccepted = body.privacy_accepted === true || body.privacy_accepted === 'on';
    const marketingConsent = body.marketing_consent === true || body.marketing_consent === 'on';

    if (company) return NextResponse.json({ ok: true });

    if (!firstName || !lastName) {
      return NextResponse.json({ error: 'Please enter your first and last name.' }, { status: 400 });
    }
    if (!emailPattern.test(email) || email.length > 254) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }
    const country = countryByCode[countryCode];
    if (!country) return NextResponse.json({ error: 'Please choose a valid country.' }, { status: 400 });
    if (!city) return NextResponse.json({ error: 'Please enter the city you want to lead.' }, { status: 400 });
    if (!currentRole) return NextResponse.json({ error: 'Please describe your current role or community connection.' }, { status: 400 });
    if (!['small', 'some', 'strong'].includes(localNetwork)) return NextResponse.json({ error: 'Please choose your local-network level.' }, { status: 400 });
    if (!['need_recruit', 'one_or_two', 'crew_ready'].includes(crewStatus)) return NextResponse.json({ error: 'Please choose your crew-readiness level.' }, { status: 400 });
    if (!organizingExperience || !motivation) {
      return NextResponse.json({ error: 'Please complete the experience and motivation fields.' }, { status: 400 });
    }
    if (!routePermitAck || !safetyAccessibilityAck) {
      return NextResponse.json({ error: 'Please acknowledge the route, permission, safety and accessibility requirements.' }, { status: 400 });
    }
    if (!privacyAccepted) {
      return NextResponse.json({ error: 'Please accept the privacy notice to submit your application.' }, { status: 400 });
    }

    const now = utcNow();
    const secret = createVerificationSecret();
    try {
      getDb().prepare(`
        INSERT INTO city_lead_applications (
          first_name, last_name, email, country_code, country, city, role_context, local_network, crew_status,
          organizing_experience, motivation, route_permit_ack, safety_accessibility_ack, privacy_accepted_at,
          marketing_consent, marketing_consent_at, source, status, email_verified_at, verification_token_hash,
          verification_expires_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?, ?, 'planethike.org', 'new', NULL, ?, ?, ?, ?)
      `).run(
        firstName, lastName, email, country.code, country.name, city, currentRole, localNetwork, crewStatus,
        organizingExperience, motivation, now, marketingConsent ? 1 : 0, marketingConsent ? now : null,
        secret.hash, secret.expiresAt, now, now,
      );
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === 'SQLITE_CONSTRAINT_UNIQUE') {
        const refreshed = refreshCityLeadVerification(email, city);
        if (refreshed) {
          queueVerificationEmail({
            to: refreshed.email,
            firstName: refreshed.first_name,
            rawToken: refreshed.rawToken,
            kind: 'city_lead',
          });
        }
        return NextResponse.json({ ok: true });
      }
      console.error('City Lead application save error');
      return NextResponse.json({ error: 'We could not save your application. Please try again.' }, { status: 500 });
    }

    queueVerificationEmail({
      to: email,
      firstName,
      rawToken: secret.raw,
      kind: 'city_lead',
    });
    queueAdminAlert({
      eventType: 'City Lead application',
      userName: `${firstName} ${lastName}`.trim(),
      userEmail: email,
      details: [
        { label: 'City', value: city },
        { label: 'Country', value: country.name },
        { label: 'Role', value: currentRole },
        { label: 'Network', value: localNetwork },
        { label: 'Crew', value: crewStatus },
        { label: 'Experience', value: organizingExperience },
        { label: 'Motivation', value: motivation },
      ],
      actionTaken: 'Saved as unverified; verification email sent',
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
}
