import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { NextRequest } from 'next/server';

const dataDir = mkdtempSync(path.join(tmpdir(), 'planethike-host-'));
process.env.PLANETHIKE_DATA_DIR = dataDir;
process.env.ADMIN_USER = 'admin';
process.env.ADMIN_PASSWORD = 'strong-admin-password';
process.env.ADMIN_NOTIFY_EMAIL = 'admin@example.invalid';

const { getDb, closeDb } = await import('../lib/db.ts');
const { issueHostToken } = await import('../lib/auth.ts');
const { getPublishedCity, getPendingDraft } = await import('../lib/cities.ts');
const { formatBeneficiaryAlertSubject, getCityBeneficiary } = await import('../lib/beneficiaries.ts');
const { POST: saveDraft } = await import('../app/api/host/[slug]/draft/route.ts');
const { POST: submitBeneficiary, PATCH: patchBeneficiary } = await import('../app/api/host/[slug]/beneficiary/route.ts');
const { GET: rosterGet } = await import('../app/api/host/[slug]/roster/route.ts');
const { POST: verifyBeneficiary } = await import('../app/api/admin/beneficiaries/[slug]/verify/route.ts');
const { flushBackgroundMail, setMailSenderForTests } = await import('../lib/mail.ts');

const sent = [];
const berlinToken = issueHostToken('berlin');
const londonToken = issueHostToken('london');

function adminHeader() {
  return `Basic ${Buffer.from('admin:strong-admin-password').toString('base64')}`;
}

function hostRequest(url, { method = 'GET', token, body, json } = {}) {
  const headers = {};
  if (token) headers['x-planethike-host-token'] = token;
  if (json) headers['content-type'] = 'application/json';
  return new NextRequest(url, {
    method,
    headers,
    body: json ? JSON.stringify(json) : body,
  });
}

test.beforeEach(() => {
  sent.length = 0;
  setMailSenderForTests(async (mail) => { sent.push(mail); });
});

test.after(async () => {
  await flushBackgroundMail();
  setMailSenderForTests(null);
  closeDb();
  rmSync(dataDir, { recursive: true, force: true });
});

test('host cannot edit status, global FAQs, or another city', async () => {
  const statusForm = new FormData();
  statusForm.set('status', 'confirmed');
  statusForm.set('meeting_point', 'Gate');
  const statusResponse = await saveDraft(
    hostRequest('http://localhost/api/host/berlin/draft', { method: 'POST', token: berlinToken, body: statusForm }),
    { params: Promise.resolve({ slug: 'berlin' }) },
  );
  assert.equal(statusResponse.status, 403);

  const faqForm = new FormData();
  faqForm.set('faq_shoes', 'Changed shoe rule');
  faqForm.set('faq_donations', 'Changed donations');
  faqForm.set('faq_registration', 'Changed registration');
  const faqResponse = await saveDraft(
    hostRequest('http://localhost/api/host/berlin/draft', { method: 'POST', token: berlinToken, body: faqForm }),
    { params: Promise.resolve({ slug: 'berlin' }) },
  );
  assert.equal(faqResponse.status, 403);

  const otherCity = new FormData();
  otherCity.set('meeting_point', 'Hijack');
  const otherResponse = await saveDraft(
    hostRequest('http://localhost/api/host/london/draft', { method: 'POST', token: berlinToken, body: otherCity }),
    { params: Promise.resolve({ slug: 'london' }) },
  );
  assert.equal(otherResponse.status, 401);
  assert.equal(getPublishedCity('london').meeting_point, null);
});

test('host draft accepts scoped fields and stays pending', async () => {
  const form = new FormData();
  form.set('org_name', 'Berlin Walk Crew');
  form.set('whatsapp_url', 'https://wa.me/4915112345678');
  form.set('meeting_point', 'Brandenburg Gate');
  form.set('route_details', 'River loop');
  form.set('faq_meeting', 'S-Bahn to the Gate');
  form.set('faq_route', 'Paved and step-free');
  form.set('faq_weather', 'Light rain is fine');
  const response = await saveDraft(
    hostRequest('http://localhost/api/host/berlin/draft', { method: 'POST', token: berlinToken, body: form }),
    { params: Promise.resolve({ slug: 'berlin' }) },
  );
  assert.equal(response.status, 200);
  const draft = getPendingDraft('berlin');
  assert.equal(draft.whatsapp_url, 'https://wa.me/4915112345678');
  assert.equal(getPublishedCity('berlin').whatsapp_url, null);
});

test('beneficiary submits once, alerts admin, locks after verify, and returns 403', async () => {
  const first = await submitBeneficiary(
    hostRequest('http://localhost/api/host/berlin/beneficiary', {
      method: 'POST',
      token: berlinToken,
      json: {
        org_name: 'Berlin Cleft Care',
        website_url: 'https://example.org',
        donation_url: 'https://example.org/donate',
      },
    }),
    { params: Promise.resolve({ slug: 'berlin' }) },
  );
  assert.equal(first.status, 200);
  assert.equal(getCityBeneficiary('berlin').status, 'pending');
  await flushBackgroundMail();
  assert.equal(sent.at(-1).subject, '[PlanetHike] New Beneficiary Submission: Berlin Cleft Care (berlin)');
  assert.equal(formatBeneficiaryAlertSubject('Berlin Cleft Care', 'berlin'), sent.at(-1).subject);

  const second = await submitBeneficiary(
    hostRequest('http://localhost/api/host/berlin/beneficiary', {
      method: 'POST',
      token: berlinToken,
      json: {
        org_name: 'Other Org',
        website_url: 'https://example.org',
        donation_url: 'https://example.org/donate',
      },
    }),
    { params: Promise.resolve({ slug: 'berlin' }) },
  );
  assert.equal(second.status, 409);

  const verified = await verifyBeneficiary(
    new NextRequest('http://localhost/api/admin/beneficiaries/berlin/verify', {
      method: 'POST',
      headers: { authorization: adminHeader(), 'content-type': 'application/json' },
      body: JSON.stringify({}),
    }),
    { params: Promise.resolve({ slug: 'berlin' }) },
  );
  assert.equal(verified.status, 200);
  assert.equal(getCityBeneficiary('berlin').status, 'verified');
  assert.equal(getPublishedCity('berlin').cleft_partner_name, 'Berlin Cleft Care');
  assert.equal(getPublishedCity('berlin').cleft_donation_url, 'https://example.org/donate');

  const locked = await patchBeneficiary(
    hostRequest('http://localhost/api/host/berlin/beneficiary', {
      method: 'PATCH',
      token: berlinToken,
      json: {
        org_name: 'Hacked Org',
        website_url: 'https://evil.example',
        donation_url: 'https://evil.example/donate',
      },
    }),
    { params: Promise.resolve({ slug: 'berlin' }) },
  );
  assert.equal(locked.status, 403);
  assert.equal(getCityBeneficiary('berlin').org_name, 'Berlin Cleft Care');
});

test('roster JSON has first name and role only', async () => {
  const db = getDb();
  db.prepare(`
    INSERT INTO preregistrations (
      first_name, email, country_code, country, city, city_slug, location, commerce_eligible,
      interest, source, privacy_accepted_at, created_at, updated_at, email_verified_at
    ) VALUES (?, ?, 'DE', 'Germany', 'Berlin', 'berlin', 'Mitte', 1, ?, 'planethike.org', ?, ?, ?, ?)
  `).run('Mina', 'mina@example.invalid', 'walker', '2027-01-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z');
  db.prepare(`
    INSERT INTO preregistrations (
      first_name, email, country_code, country, city, city_slug, location, commerce_eligible,
      interest, source, privacy_accepted_at, created_at, updated_at, email_verified_at
    ) VALUES (?, ?, 'DE', 'Germany', 'Berlin', 'berlin', 'Kreuzberg', 1, ?, 'planethike.org', ?, ?, ?, ?)
  `).run('Omar', 'omar@example.invalid', 'team', '2027-01-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z');
  db.prepare(`
    INSERT INTO preregistrations (
      first_name, email, country_code, country, city, city_slug, location, commerce_eligible,
      interest, source, privacy_accepted_at, created_at, updated_at, email_verified_at
    ) VALUES (?, ?, 'DE', 'Germany', 'Berlin', 'berlin', 'Hidden', 1, ?, 'planethike.org', ?, ?, ?, NULL)
  `).run('Unverified', 'hidden@example.invalid', 'volunteer', '2027-01-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z');

  const response = await rosterGet(
    hostRequest('http://localhost/api/host/berlin/roster', { token: berlinToken }),
    { params: Promise.resolve({ slug: 'berlin' }) },
  );
  assert.equal(response.status, 200);
  const payload = await response.json();
  const raw = JSON.stringify(payload);
  assert.equal(raw.includes('@'), false);
  assert.equal(Object.hasOwn(payload, 'email'), false);
  assert.doesNotMatch(raw, /email|phone|last_name|location|mina@|omar@/i);
  assert.equal(payload.total_headcount, 2);
  assert.deepEqual(payload.participants, [
    { first_name: 'Mina', role: 'Walk' },
    { first_name: 'Omar', role: 'Group' },
  ]);

  const other = await rosterGet(
    hostRequest('http://localhost/api/host/london/roster', { token: berlinToken }),
    { params: Promise.resolve({ slug: 'london' }) },
  );
  assert.equal(other.status, 401);
  assert.ok(londonToken);
});
