import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { NextRequest } from 'next/server';

const dataDir = mkdtempSync(path.join(tmpdir(), 'planethike-mail-'));
process.env.PLANETHIKE_DATA_DIR = dataDir;
process.env.PLANETHIKE_PUBLIC_ORIGIN = 'https://planethike.org';
process.env.ADMIN_NOTIFY_EMAIL = 'admin@example.invalid';
process.env.ADMIN_USER = 'admin';
process.env.ADMIN_PASSWORD = 'strong-admin-password';

const { getDb, closeDb } = await import('../lib/db.ts');
const { POST: preregister } = await import('../app/api/preregister/route.ts');
const { POST: cityLead } = await import('../app/api/city-leads/route.ts');
const { GET: verifyApi } = await import('../app/api/verify/route.ts');
const { GET: exportPreregistrations } = await import('../app/api/admin/preregistrations/route.ts');
const { formatAdminAlertSubject } = await import('../lib/admin-alerts.ts');
const { consumeVerificationToken } = await import('../lib/email-verification.ts');
const { hashToken } = await import('../lib/auth.ts');
const { flushBackgroundMail, setMailSenderForTests } = await import('../lib/mail.ts');
const { countVerifiedPreregistrations, listVerifiedPreregistrations } = await import('../lib/registrations.ts');

const sent = [];

function jsonRequest(url, body) {
  return new NextRequest(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

function tokenFromMail(mail) {
  const match = String(mail.text).match(/token=([A-Za-z0-9_-]+)/);
  assert.ok(match, 'verification token missing from email');
  return match[1];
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

test('admin alert subject uses the required format', () => {
  assert.equal(
    formatAdminAlertSubject('Pre-registration', 'Mina', 'mina@example.invalid'),
    '[PlanetHike] New Pre-registration: Mina (mina@example.invalid)',
  );
});

test('pre-registration stays unverified until the email link is used', async () => {
  const response = await preregister(jsonRequest('http://localhost/api/preregister', {
    first_name: 'Mina',
    email: 'mina@example.invalid',
    country_code: 'DE',
    city: 'Berlin',
    privacy_accepted: true,
    interest: 'walker',
  }));
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.ok, true);
  assert.equal(payload.confirmation_email, undefined);
  await flushBackgroundMail();

  const row = getDb().prepare(`SELECT email_verified_at, verification_token_hash FROM preregistrations WHERE email = ?`).get('mina@example.invalid');
  assert.equal(row.email_verified_at, null);
  assert.ok(row.verification_token_hash);
  assert.equal(countVerifiedPreregistrations(), 0);

  const verification = sent.find((mail) => mail.to === 'mina@example.invalid');
  const alert = sent.find((mail) => mail.to === 'admin@example.invalid');
  assert.ok(verification);
  assert.ok(alert);
  assert.equal(alert.subject, '[PlanetHike] New Pre-registration: Mina (mina@example.invalid)');
  assert.match(alert.text, /Europe\/Tallinn/);
  assert.match(alert.text, /Saved as unverified; verification email sent/);
  assert.equal(row.verification_token_hash, hashToken(tokenFromMail(verification)));
  assert.notEqual(row.verification_token_hash, tokenFromMail(verification));

  const token = tokenFromMail(verification);
  const verified = consumeVerificationToken(token);
  assert.equal(verified.status, 'verified');
  assert.equal(countVerifiedPreregistrations(), 1);
  assert.equal(listVerifiedPreregistrations()[0].email, 'mina@example.invalid');

  const api = await verifyApi(new NextRequest(`http://localhost/api/verify?token=${token}`));
  assert.equal(api.status, 200);
  const apiBody = await api.json();
  assert.equal(apiBody.status, 'already_verified');
});

test('duplicate unverified email resends verification without leaking existence', async () => {
  const first = await preregister(jsonRequest('http://localhost/api/preregister', {
    first_name: 'Jonas',
    email: 'jonas@example.invalid',
    country_code: 'DE',
    city: 'Berlin',
    privacy_accepted: true,
  }));
  assert.equal(first.status, 200);
  await flushBackgroundMail();
  const firstToken = tokenFromMail(sent.find((mail) => mail.to === 'jonas@example.invalid'));

  sent.length = 0;
  const second = await preregister(jsonRequest('http://localhost/api/preregister', {
    first_name: 'Jonas',
    email: 'jonas@example.invalid',
    country_code: 'DE',
    city: 'Berlin',
    privacy_accepted: true,
  }));
  const secondBody = await second.json();
  assert.equal(second.status, 200);
  assert.equal(secondBody.ok, true);
  assert.equal(secondBody.already_registered, undefined);
  await flushBackgroundMail();
  const resent = sent.filter((mail) => mail.to === 'jonas@example.invalid');
  assert.equal(resent.length, 1);
  const secondToken = tokenFromMail(resent[0]);
  assert.notEqual(secondToken, firstToken);
  assert.equal(consumeVerificationToken(firstToken).status, 'invalid');
  assert.equal(consumeVerificationToken(secondToken).status, 'verified');
});

test('city lead applications also require verification before they count', async () => {
  const response = await cityLead(jsonRequest('http://localhost/api/city-leads', {
    first_name: 'Amina',
    last_name: 'Khan',
    email: 'amina@example.invalid',
    country_code: 'DE',
    city: 'Hamburg',
    current_role: 'Club organiser',
    local_network: 'some',
    crew_status: 'one_or_two',
    organizing_experience: 'Ran community walks.',
    motivation: 'Bring the walk here.',
    route_permit_ack: true,
    safety_accessibility_ack: true,
    privacy_accepted: true,
  }));
  assert.equal(response.status, 200);
  await flushBackgroundMail();
  const row = getDb().prepare(`SELECT email_verified_at FROM city_lead_applications WHERE email = ?`).get('amina@example.invalid');
  assert.equal(row.email_verified_at, null);
  const token = tokenFromMail(sent.find((mail) => mail.to === 'amina@example.invalid'));
  assert.equal(consumeVerificationToken(token).status, 'verified');
  const verified = getDb().prepare(`SELECT email_verified_at FROM city_lead_applications WHERE email = ?`).get('amina@example.invalid');
  assert.ok(verified.email_verified_at);
});

test('mail failure does not fail the pre-registration request', async () => {
  let release;
  const blocked = new Promise((resolve) => { release = resolve; });
  setMailSenderForTests(async () => {
    await blocked;
    throw new Error('smtp down');
  });
  const started = Date.now();
  const response = await preregister(jsonRequest('http://localhost/api/preregister', {
    first_name: 'Noor',
    email: 'noor@example.invalid',
    country_code: 'DE',
    city: 'Berlin',
    privacy_accepted: true,
  }));
  assert.equal(response.status, 200);
  assert.ok(Date.now() - started < 1000);
  const saved = getDb().prepare(`SELECT id FROM preregistrations WHERE email = ?`).get('noor@example.invalid');
  assert.ok(saved);
  release();
  await flushBackgroundMail();
});

test('admin export lists verified pre-registrations only', async () => {
  const auth = Buffer.from('admin:strong-admin-password').toString('base64');
  const response = await exportPreregistrations(new NextRequest('http://localhost/api/admin/preregistrations', {
    headers: { authorization: `Basic ${auth}` },
  }));
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.ok(body.records.every((row) => row.email_verified_at));
  assert.equal(body.records.some((row) => row.email === 'noor@example.invalid'), false);
});
