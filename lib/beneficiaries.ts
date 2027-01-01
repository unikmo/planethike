import { queueAdminAlert } from './admin-alerts';
import { getCity } from './cities';
import { getDb, utcNow } from './db';
import { HttpError } from './http-error';
import { sanitizeHttpsUrl, sanitizePlainText } from './sanitize';

export type BeneficiaryStatus = 'pending' | 'verified' | 'rejected';

export type CityBeneficiary = {
  city_slug: string;
  org_name: string;
  website_url: string;
  donation_url: string;
  status: BeneficiaryStatus;
  submitted_at: string;
  verified_at: string | null;
  verified_by: string | null;
  review_note: string | null;
};

const ORG_LIMIT = 160;

export function formatBeneficiaryAlertSubject(orgName: string, citySlug: string) {
  return `[PlanetHike] New Beneficiary Submission: ${sanitizePlainText(orgName, ORG_LIMIT)} (${sanitizePlainText(citySlug, 80)})`;
}

export function getCityBeneficiary(slug: string) {
  return (getDb().prepare(`SELECT * FROM city_beneficiaries WHERE city_slug = ?`).get(slug) as CityBeneficiary | undefined) ?? null;
}

export function listPendingBeneficiaries() {
  return getDb().prepare(`
    SELECT b.*, c.name AS city_name
    FROM city_beneficiaries b
    JOIN cities c ON c.slug = b.city_slug
    WHERE b.status = 'pending'
    ORDER BY b.submitted_at DESC
  `).all() as Array<CityBeneficiary & { city_name: string }>;
}

function sanitizeBeneficiaryInput(input: {
  org_name?: unknown;
  website_url?: unknown;
  donation_url?: unknown;
}) {
  const orgName = sanitizePlainText(input.org_name, ORG_LIMIT);
  const website = sanitizeHttpsUrl(input.website_url);
  const donation = sanitizeHttpsUrl(input.donation_url);
  if (!orgName) throw new HttpError('Organisation name is required.', 400);
  if (!website) throw new HttpError('Official website must be a direct https link.', 400);
  if (!donation) throw new HttpError('Donation URL must be a direct https link.', 400);
  return { org_name: orgName, website_url: website, donation_url: donation };
}

export function submitHostBeneficiary(slug: string, input: {
  org_name?: unknown;
  website_url?: unknown;
  donation_url?: unknown;
}) {
  const city = getCity(slug);
  if (!city) throw new HttpError('City not found.', 404);
  const existing = getCityBeneficiary(slug);
  if (existing?.status === 'verified') {
    throw new HttpError('Beneficiary is verified and locked.', 403);
  }
  if (existing?.status === 'pending') {
    throw new HttpError('A beneficiary submission is already pending verification.', 409);
  }
  const fields = sanitizeBeneficiaryInput(input);
  const stamp = utcNow();
  getDb().prepare(`
    INSERT INTO city_beneficiaries (
      city_slug, org_name, website_url, donation_url, status, submitted_at, verified_at, verified_by, review_note
    ) VALUES (?, ?, ?, ?, 'pending', ?, NULL, NULL, NULL)
    ON CONFLICT(city_slug) DO UPDATE SET
      org_name = excluded.org_name,
      website_url = excluded.website_url,
      donation_url = excluded.donation_url,
      status = 'pending',
      submitted_at = excluded.submitted_at,
      verified_at = NULL,
      verified_by = NULL,
      review_note = NULL
  `).run(slug, fields.org_name, fields.website_url, fields.donation_url, stamp);

  queueAdminAlert({
    eventType: 'Beneficiary Submission',
    userName: fields.org_name,
    userEmail: slug,
    subject: formatBeneficiaryAlertSubject(fields.org_name, slug),
    details: [
      { label: 'Host city', value: `${city.name} (${slug})` },
      { label: 'Organisation', value: fields.org_name },
      { label: 'Website', value: fields.website_url },
      { label: 'Donation URL', value: fields.donation_url },
    ],
    actionTaken: 'Pending PlanetHike Verification',
  }, 'beneficiary_alert');

  return getCityBeneficiary(slug);
}

export function verifyBeneficiary(slug: string, verifiedBy: string, note?: unknown) {
  const row = getCityBeneficiary(slug);
  if (!row || row.status !== 'pending') throw new HttpError('Pending beneficiary not found.', 404);
  const stamp = utcNow();
  const db = getDb();
  const apply = db.transaction(() => {
    db.prepare(`
      UPDATE city_beneficiaries
      SET status = 'verified', verified_at = ?, verified_by = ?, review_note = ?
      WHERE city_slug = ? AND status = 'pending'
    `).run(stamp, sanitizePlainText(verifiedBy, 80) || 'admin', sanitizePlainText(note, 400) || null, slug);
    db.prepare(`
      UPDATE cities
      SET cleft_partner_name = ?, cleft_donation_url = ?, updated_at = ?
      WHERE slug = ?
    `).run(row.org_name, row.donation_url, stamp, slug);
  });
  apply();
  return getCityBeneficiary(slug);
}

export function rejectBeneficiary(slug: string, note?: unknown) {
  const row = getCityBeneficiary(slug);
  if (!row || row.status !== 'pending') throw new HttpError('Pending beneficiary not found.', 404);
  getDb().prepare(`
    UPDATE city_beneficiaries
    SET status = 'rejected', review_note = ?, verified_at = NULL, verified_by = NULL
    WHERE city_slug = ? AND status = 'pending'
  `).run(sanitizePlainText(note, 400) || null, slug);
  return getCityBeneficiary(slug);
}

export function updateVerifiedBeneficiary(slug: string, input: {
  org_name?: unknown;
  website_url?: unknown;
  donation_url?: unknown;
}, verifiedBy: string) {
  const row = getCityBeneficiary(slug);
  if (!row || row.status !== 'verified') throw new HttpError('Verified beneficiary not found.', 404);
  const fields = sanitizeBeneficiaryInput({
    org_name: input.org_name ?? row.org_name,
    website_url: input.website_url ?? row.website_url,
    donation_url: input.donation_url ?? row.donation_url,
  });
  const stamp = utcNow();
  const db = getDb();
  const apply = db.transaction(() => {
    db.prepare(`
      UPDATE city_beneficiaries
      SET org_name = ?, website_url = ?, donation_url = ?, verified_by = ?, verified_at = ?
      WHERE city_slug = ? AND status = 'verified'
    `).run(fields.org_name, fields.website_url, fields.donation_url, sanitizePlainText(verifiedBy, 80) || 'admin', stamp, slug);
    db.prepare(`
      UPDATE cities
      SET cleft_partner_name = ?, cleft_donation_url = ?, updated_at = ?
      WHERE slug = ?
    `).run(fields.org_name, fields.donation_url, stamp, slug);
  });
  apply();
  return getCityBeneficiary(slug);
}

export function publicBeneficiaryView(city: { slug: string; cleft_partner_name: string | null; cleft_donation_url: string | null }) {
  const row = getCityBeneficiary(city.slug);
  if (row?.status === 'pending') {
    return { name: null, donationUrl: null, verified: false };
  }
  if (row?.status === 'verified') {
    return {
      name: city.cleft_partner_name || row.org_name,
      donationUrl: city.cleft_donation_url || row.donation_url,
      verified: true,
    };
  }
  return {
    name: city.cleft_partner_name,
    donationUrl: city.cleft_donation_url,
    verified: false,
  };
}
