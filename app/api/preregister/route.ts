import { NextRequest, NextResponse } from 'next/server';
import { countryByCode } from '../../locations';
import { sendRegistrationConfirmation } from '../../registration-email';
import { getPublishedCity } from '../../../lib/cities';
import { getDb, utcNow } from '../../../lib/db';
import { isSafeSlug, sanitizePlainText } from '../../../lib/sanitize';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OTHER_CITY = 'City not yet listed';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const firstName = sanitizePlainText(body.first_name, 80);
    const email = String(body.email || '').trim().toLowerCase();
    const countryCode = String(body.country_code || '').trim().toUpperCase();
    const listedCity = sanitizePlainText(body.city, 80);
    const customCity = sanitizePlainText(body.custom_city, 80);
    const interest = String(body.interest || 'walker').trim();
    const company = String(body.company || '').trim();
    const privacyAccepted = body.privacy_accepted === true || body.privacy_accepted === 'on';
    const marketingConsent = body.marketing_consent === true || body.marketing_consent === 'on';
    const merchandiseInterest = body.merchandise_interest === true || body.merchandise_interest === 'on';
    const requestedSlug = sanitizePlainText(body.city_slug, 80).toLowerCase();

    if (company) return NextResponse.json({ ok: true });

    if (!firstName) {
      return NextResponse.json({ error: 'Please enter your first name.' }, { status: 400 });
    }
    if (!emailPattern.test(email) || email.length > 254) {
      return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
    }
    if (!privacyAccepted) {
      return NextResponse.json({ error: 'Please accept the privacy notice to join the first-access list.' }, { status: 400 });
    }

    let city = '';
    let citySlug: string | null = null;
    let country = countryByCode[countryCode];

    if (requestedSlug) {
      if (!isSafeSlug(requestedSlug)) {
        return NextResponse.json({ error: 'Please choose a valid city page.' }, { status: 400 });
      }
      const published = getPublishedCity(requestedSlug);
      if (!published) {
        return NextResponse.json({ error: 'Please choose a valid city page.' }, { status: 400 });
      }
      city = published.name;
      citySlug = published.slug;
      country = countryByCode[published.country_code] ?? {
        code: published.country_code,
        name: published.country,
        commerce: false,
        cities: [published.name],
      };
    } else {
      if (!country) {
        return NextResponse.json({ error: 'Please choose an available participation country.' }, { status: 400 });
      }
      if (!listedCity || !country.cities.includes(listedCity)) {
        return NextResponse.json({ error: 'Please choose a city from the list.' }, { status: 400 });
      }
      city = listedCity === OTHER_CITY ? customCity : listedCity;
    }

    if (!city || city.length > 80) {
      return NextResponse.json({ error: 'Please enter your city.' }, { status: 400 });
    }
    const location = `${city}, ${country.name}`;
    if (location.length > 120) {
      return NextResponse.json({ error: 'Please use a shorter city name.' }, { status: 400 });
    }
    if (!['walker', 'host', 'volunteer', 'team'].includes(interest)) {
      return NextResponse.json({ error: 'Please choose a valid interest.' }, { status: 400 });
    }

    const now = utcNow();
    try {
      getDb().prepare(`
        INSERT INTO preregistrations (
          first_name, email, country_code, country, city, city_slug, location, commerce_eligible,
          interest, source, privacy_accepted_at, marketing_consent, marketing_consent_at,
          merchandise_interest, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'planethike.org', ?, ?, ?, ?, ?, ?)
      `).run(
        firstName, email, country.code, country.name, city, citySlug, location, country.commerce ? 1 : 0,
        interest, now, marketingConsent ? 1 : 0, marketingConsent ? now : null,
        merchandiseInterest ? 1 : 0, now, now,
      );
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === 'SQLITE_CONSTRAINT_UNIQUE') {
        return NextResponse.json({ ok: true, already_registered: true });
      }
      console.error('Preregistration save error');
      return NextResponse.json({ error: 'We could not save your first-access registration. Please try again.' }, { status: 500 });
    }

    const confirmationEmail = await sendRegistrationConfirmation({
      email, firstName, city, fanInterest: merchandiseInterest,
    });
    if (confirmationEmail === 'failed') {
      console.error('Registration saved but confirmation email delivery request failed');
    }
    return NextResponse.json({
      ok: true, commerce_eligible: country.commerce, city_status: 'interest_only',
      confirmation_email: confirmationEmail === 'sent' ? 'sent' : 'not_sent',
      confirmation_email_reason: confirmationEmail === 'sent' ? undefined : confirmationEmail,
    });
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
}
