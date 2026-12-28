import fs from 'node:fs';
import { getDb, utcNow } from './db';
import { CITY_FAQ_FIELDS, type CityFaqKey } from './faq';
import { isSafeSlug, sanitizeHttpsUrl, sanitizePlainText } from './sanitize';
import { SLUG_PATTERN } from './seed-cities';
import {
  deleteIfExists,
  publicFileFromUrl,
  publishStagedImage,
  stagingFilePath,
} from './uploads';

export type CityStatus = 'interest_open' | 'confirmed';

export type PublishedCity = {
  slug: string;
  name: string;
  country_code: string;
  country: string;
  status: CityStatus;
  published: number;
  org_name: string | null;
  org_logo_path: string | null;
  host_contact: string | null;
  meeting_point: string | null;
  route_details: string | null;
  cleft_partner_name: string | null;
  cleft_donation_url: string | null;
  photo1_path: string | null;
  photo2_path: string | null;
  faq_meeting: string | null;
  faq_route: string | null;
  faq_shoes: string | null;
  faq_weather: string | null;
  faq_donations: string | null;
  faq_registration: string | null;
  created_at: string;
  updated_at: string;
};

export type CityDraft = {
  id: number;
  city_slug: string;
  review_status: 'pending' | 'approved' | 'rejected';
  org_name: string | null;
  org_logo_staging: string | null;
  host_contact: string | null;
  meeting_point: string | null;
  route_details: string | null;
  photo1_staging: string | null;
  photo2_staging: string | null;
  faq_meeting: string | null;
  faq_route: string | null;
  faq_shoes: string | null;
  faq_weather: string | null;
  faq_donations: string | null;
  faq_registration: string | null;
  submitted_at: string;
  reviewed_at: string | null;
  review_note: string | null;
};

export type HostDraftInput = {
  org_name?: unknown;
  host_contact?: unknown;
  meeting_point?: unknown;
  route_details?: unknown;
  faq_meeting?: unknown;
  faq_route?: unknown;
  faq_shoes?: unknown;
  faq_weather?: unknown;
  faq_donations?: unknown;
  faq_registration?: unknown;
};

const TEXT_LIMITS: Record<string, number> = {
  org_name: 160,
  host_contact: 200,
  meeting_point: 400,
  route_details: 2000,
  faq_meeting: 1200,
  faq_route: 1200,
  faq_shoes: 1200,
  faq_weather: 1200,
  faq_donations: 1200,
  faq_registration: 1200,
  cleft_partner_name: 160,
};

export function statusLabel(status: CityStatus) {
  return status === 'confirmed' ? 'Confirmed — 17 Oct 2027' : 'Interest Open';
}

export function listPublishedCities() {
  return getDb().prepare(`
    SELECT * FROM cities WHERE published = 1 ORDER BY name COLLATE NOCASE
  `).all() as PublishedCity[];
}

export function listAllCities() {
  return getDb().prepare(`SELECT * FROM cities ORDER BY name COLLATE NOCASE`).all() as PublishedCity[];
}

export function getCity(slug: string) {
  if (!isSafeSlug(slug)) return null;
  return (getDb().prepare(`SELECT * FROM cities WHERE slug = ?`).get(slug) as PublishedCity | undefined) ?? null;
}

export function getPublishedCity(slug: string) {
  const city = getCity(slug);
  if (!city || city.published !== 1) return null;
  return city;
}

export function createCity(input: {
  slug: string;
  name: string;
  country_code: string;
  country: string;
}) {
  const slug = sanitizePlainText(input.slug, 80).toLowerCase();
  const name = sanitizePlainText(input.name, 80);
  const countryCode = sanitizePlainText(input.country_code, 2).toUpperCase();
  const country = sanitizePlainText(input.country, 100);
  if (!SLUG_PATTERN.test(slug)) throw new Error('Use a lowercase city slug such as new-york.');
  if (!name) throw new Error('City name is required.');
  if (!/^[A-Z]{2}$/.test(countryCode) || !country) throw new Error('Country is required.');
  if (getCity(slug)) throw new Error('That city slug already exists.');
  const stamp = utcNow();
  getDb().prepare(`
    INSERT INTO cities (slug, name, country_code, country, status, published, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'interest_open', 1, ?, ?)
  `).run(slug, name, countryCode, country, stamp, stamp);
  return getCity(slug);
}

export function updateAdminCityFields(slug: string, input: {
  status?: unknown;
  cleft_partner_name?: unknown;
  cleft_donation_url?: unknown;
  published?: unknown;
}) {
  const city = getCity(slug);
  if (!city) throw new Error('City not found.');
  const status = input.status === undefined ? city.status : String(input.status);
  if (status !== 'interest_open' && status !== 'confirmed') {
    throw new Error('Status must be Interest Open or Confirmed.');
  }
  const partner = input.cleft_partner_name === undefined
    ? city.cleft_partner_name
    : sanitizePlainText(input.cleft_partner_name, TEXT_LIMITS.cleft_partner_name) || null;
  let donation = city.cleft_donation_url;
  if (input.cleft_donation_url !== undefined) {
    const raw = String(input.cleft_donation_url ?? '').trim();
    donation = raw ? sanitizeHttpsUrl(raw) : null;
    if (raw && !donation) throw new Error('Donation URL must be a direct https link.');
  }
  const published = input.published === undefined ? city.published : input.published ? 1 : 0;
  getDb().prepare(`
    UPDATE cities
    SET status = ?, cleft_partner_name = ?, cleft_donation_url = ?, published = ?, updated_at = ?
    WHERE slug = ?
  `).run(status, partner, donation, published, utcNow(), slug);
  return getCity(slug);
}

function sanitizeHostFields(input: HostDraftInput) {
  return {
    org_name: sanitizePlainText(input.org_name, TEXT_LIMITS.org_name) || null,
    host_contact: sanitizePlainText(input.host_contact, TEXT_LIMITS.host_contact) || null,
    meeting_point: sanitizePlainText(input.meeting_point, TEXT_LIMITS.meeting_point) || null,
    route_details: sanitizePlainText(input.route_details, TEXT_LIMITS.route_details) || null,
    faq_meeting: sanitizePlainText(input.faq_meeting, TEXT_LIMITS.faq_meeting) || null,
    faq_route: sanitizePlainText(input.faq_route, TEXT_LIMITS.faq_route) || null,
    faq_shoes: sanitizePlainText(input.faq_shoes, TEXT_LIMITS.faq_shoes) || null,
    faq_weather: sanitizePlainText(input.faq_weather, TEXT_LIMITS.faq_weather) || null,
    faq_donations: sanitizePlainText(input.faq_donations, TEXT_LIMITS.faq_donations) || null,
    faq_registration: sanitizePlainText(input.faq_registration, TEXT_LIMITS.faq_registration) || null,
  };
}

export function getPendingDraft(slug: string) {
  return (getDb().prepare(`
    SELECT * FROM city_drafts WHERE city_slug = ? AND review_status = 'pending' ORDER BY id DESC LIMIT 1
  `).get(slug) as CityDraft | undefined) ?? null;
}

export function listPendingDrafts() {
  return getDb().prepare(`
    SELECT d.*, c.name AS city_name
    FROM city_drafts d
    JOIN cities c ON c.slug = d.city_slug
    WHERE d.review_status = 'pending'
    ORDER BY d.submitted_at DESC
  `).all() as Array<CityDraft & { city_name: string }>;
}

function cleanupStaging(slug: string, names: Array<string | null | undefined>) {
  for (const name of names) {
    if (!name) continue;
    try {
      deleteIfExists(stagingFilePath(slug, name));
    } catch {
      // Ignore unsafe leftover names.
    }
  }
}

export function saveHostDraft(slug: string, input: HostDraftInput, uploads: {
  org_logo_staging?: string | null;
  photo1_staging?: string | null;
  photo2_staging?: string | null;
}) {
  const city = getCity(slug);
  if (!city) throw new Error('City not found.');
  const fields = sanitizeHostFields(input);
  const existing = getPendingDraft(slug);
  const stamp = utcNow();
  const db = getDb();

  const nextLogo = uploads.org_logo_staging === undefined ? existing?.org_logo_staging ?? null : uploads.org_logo_staging;
  const nextPhoto1 = uploads.photo1_staging === undefined ? existing?.photo1_staging ?? null : uploads.photo1_staging;
  const nextPhoto2 = uploads.photo2_staging === undefined ? existing?.photo2_staging ?? null : uploads.photo2_staging;

  if (existing) {
    if (uploads.org_logo_staging && existing.org_logo_staging && existing.org_logo_staging !== uploads.org_logo_staging) {
      cleanupStaging(slug, [existing.org_logo_staging]);
    }
    if (uploads.photo1_staging && existing.photo1_staging && existing.photo1_staging !== uploads.photo1_staging) {
      cleanupStaging(slug, [existing.photo1_staging]);
    }
    if (uploads.photo2_staging && existing.photo2_staging && existing.photo2_staging !== uploads.photo2_staging) {
      cleanupStaging(slug, [existing.photo2_staging]);
    }
    db.prepare(`
      UPDATE city_drafts SET
        org_name = ?, org_logo_staging = ?, host_contact = ?, meeting_point = ?, route_details = ?,
        photo1_staging = ?, photo2_staging = ?,
        faq_meeting = ?, faq_route = ?, faq_shoes = ?, faq_weather = ?, faq_donations = ?, faq_registration = ?,
        submitted_at = ?
      WHERE id = ?
    `).run(
      fields.org_name, nextLogo, fields.host_contact, fields.meeting_point, fields.route_details,
      nextPhoto1, nextPhoto2,
      fields.faq_meeting, fields.faq_route, fields.faq_shoes, fields.faq_weather, fields.faq_donations, fields.faq_registration,
      stamp, existing.id,
    );
    return getPendingDraft(slug);
  }

  db.prepare(`
    INSERT INTO city_drafts (
      city_slug, review_status, org_name, org_logo_staging, host_contact, meeting_point, route_details,
      photo1_staging, photo2_staging, faq_meeting, faq_route, faq_shoes, faq_weather, faq_donations, faq_registration,
      submitted_at
    ) VALUES (?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    slug, fields.org_name, nextLogo, fields.host_contact, fields.meeting_point, fields.route_details,
    nextPhoto1, nextPhoto2,
    fields.faq_meeting, fields.faq_route, fields.faq_shoes, fields.faq_weather, fields.faq_donations, fields.faq_registration,
    stamp,
  );
  return getPendingDraft(slug);
}

function publishMaybe(slug: string, stagingName: string | null, publicName: string, currentUrl: string | null) {
  if (!stagingName) return currentUrl;
  const published = publishStagedImage(slug, stagingName, publicName);
  const previous = publicFileFromUrl(currentUrl);
  const next = publicFileFromUrl(published);
  if (previous && next && previous !== next) deleteIfExists(previous);
  return published;
}

export function approveDraft(draftId: number) {
  const db = getDb();
  const draft = db.prepare(`SELECT * FROM city_drafts WHERE id = ?`).get(draftId) as CityDraft | undefined;
  if (!draft || draft.review_status !== 'pending') throw new Error('Pending draft not found.');
  const city = getCity(draft.city_slug);
  if (!city) throw new Error('City not found.');

  const logo = publishMaybe(draft.city_slug, draft.org_logo_staging, 'logo.webp', city.org_logo_path);
  const photo1 = publishMaybe(draft.city_slug, draft.photo1_staging, 'photo-1.webp', city.photo1_path);
  const photo2 = publishMaybe(draft.city_slug, draft.photo2_staging, 'photo-2.webp', city.photo2_path);

  const apply = db.transaction(() => {
    db.prepare(`
      UPDATE cities SET
        org_name = ?, org_logo_path = ?, host_contact = ?, meeting_point = ?, route_details = ?,
        photo1_path = ?, photo2_path = ?,
        faq_meeting = ?, faq_route = ?, faq_shoes = ?, faq_weather = ?, faq_donations = ?, faq_registration = ?,
        updated_at = ?
      WHERE slug = ?
    `).run(
      draft.org_name, logo, draft.host_contact, draft.meeting_point, draft.route_details,
      photo1, photo2,
      draft.faq_meeting, draft.faq_route, draft.faq_shoes, draft.faq_weather, draft.faq_donations, draft.faq_registration,
      utcNow(), draft.city_slug,
    );
    db.prepare(`
      UPDATE city_drafts SET review_status = 'approved', reviewed_at = ?, org_logo_staging = NULL, photo1_staging = NULL, photo2_staging = NULL
      WHERE id = ?
    `).run(utcNow(), draftId);
  });
  apply();
  return getPublishedCity(draft.city_slug);
}

export function rejectDraft(draftId: number, note?: unknown) {
  const db = getDb();
  const draft = db.prepare(`SELECT * FROM city_drafts WHERE id = ?`).get(draftId) as CityDraft | undefined;
  if (!draft || draft.review_status !== 'pending') throw new Error('Pending draft not found.');
  cleanupStaging(draft.city_slug, [draft.org_logo_staging, draft.photo1_staging, draft.photo2_staging]);
  db.prepare(`
    UPDATE city_drafts
    SET review_status = 'rejected', reviewed_at = ?, review_note = ?, org_logo_staging = NULL, photo1_staging = NULL, photo2_staging = NULL
    WHERE id = ?
  `).run(utcNow(), sanitizePlainText(note, 400) || null, draftId);
}

export function publishedFaq(city: PublishedCity) {
  return CITY_FAQ_FIELDS.map((item) => ({
    question: item.question,
    answer: city[item.key as CityFaqKey] || '',
  })).filter((item) => item.answer);
}

export function cityHasHostBlock(city: PublishedCity) {
  return Boolean(city.org_name);
}

export function readPublicUpload(urlPath: string | null) {
  const file = publicFileFromUrl(urlPath);
  return file && fs.existsSync(file) ? urlPath : null;
}
