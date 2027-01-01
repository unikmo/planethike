import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import sharp from 'sharp';

const dataDir = mkdtempSync(path.join(tmpdir(), 'planethike-test-'));
process.env.PLANETHIKE_DATA_DIR = dataDir;
process.env.ADMIN_USER = 'admin';
process.env.ADMIN_PASSWORD = 'strong-admin-password';

const { getDb, closeDb } = await import('../lib/db.ts');
const { SEED_CITIES } = await import('../lib/seed-cities.ts');
const {
  getPublishedCity,
  saveHostDraft,
  approveDraft,
  rejectDraft,
  getPendingDraft,
  createCity,
  updateAdminCityFields,
} = await import('../lib/cities.ts');
const { issueHostToken, findActiveToken, hashToken, createHostSession, readHostSession } = await import('../lib/auth.ts');
const { detectImageKind, reencodeImage, stageCityImage, imageHasExif, MAX_UPLOAD_BYTES } = await import('../lib/uploads.ts');
const { sanitizePlainText } = await import('../lib/sanitize.ts');
const robots = (await import('../app/robots.ts')).default;

test.after(() => {
  closeDb();
  rmSync(dataDir, { recursive: true, force: true });
  rmSync(path.join(process.cwd(), 'public', 'uploads', 'cities', 'berlin'), { recursive: true, force: true });
});

test('schema seeds the eight launch cities and required tables', () => {
  const db = getDb();
  const tables = db.prepare(`SELECT name FROM sqlite_master WHERE type='table'`).all().map((row) => row.name);
  for (const name of ['cities', 'city_drafts', 'host_tokens', 'host_sessions', 'preregistrations', 'city_lead_applications', 'city_beneficiaries', 'mail_outbox']) {
    assert.ok(tables.includes(name), name);
  }
  const outboxColumns = db.prepare(`PRAGMA table_info(mail_outbox)`).all().map((row) => row.name);
  for (const name of ['id', 'kind', 'to', 'subject', 'text', 'html', 'attempts', 'next_attempt_at', 'last_error', 'sent_at', 'created_at']) {
    assert.ok(outboxColumns.includes(name), name);
  }
  const cityColumns = db.prepare(`PRAGMA table_info(cities)`).all().map((row) => row.name);
  assert.ok(cityColumns.includes('whatsapp_url'));
  const draftColumns = db.prepare(`PRAGMA table_info(city_drafts)`).all().map((row) => row.name);
  assert.ok(draftColumns.includes('whatsapp_url'));
  const slugs = db.prepare(`SELECT slug FROM cities ORDER BY slug`).all().map((row) => row.slug);
  assert.deepEqual(slugs, [...SEED_CITIES.map((city) => city.slug)].sort());
  const columns = db.prepare(`PRAGMA table_info(preregistrations)`).all().map((row) => row.name);
  assert.ok(columns.includes('city_slug'));
  assert.ok(columns.includes('email_verified_at'));
  assert.ok(columns.includes('verification_token_hash'));
  assert.ok(columns.includes('verification_expires_at'));
  const leadColumns = db.prepare(`PRAGMA table_info(city_lead_applications)`).all().map((row) => row.name);
  assert.ok(leadColumns.includes('email_verified_at'));
});

test('admin can create a city and flip confirmed status', () => {
  const city = createCity({ slug: 'hamburg', name: 'Hamburg', country_code: 'DE', country: 'Germany' });
  assert.equal(city.slug, 'hamburg');
  const updated = updateAdminCityFields('hamburg', { status: 'confirmed', cleft_partner_name: 'Local Cleft Org', cleft_donation_url: 'https://example.org/donate' });
  assert.equal(updated.status, 'confirmed');
  assert.equal(updated.cleft_donation_url, 'https://example.org/donate');
});

test('host tokens are hashed, city-scoped, and isolated', () => {
  const berlin = issueHostToken('berlin');
  const london = issueHostToken('london');
  const db = getDb();
  const stored = db.prepare(`SELECT token_hash FROM host_tokens WHERE city_slug='berlin' AND revoked_at IS NULL`).get();
  assert.equal(stored.token_hash, hashToken(berlin));
  assert.notEqual(stored.token_hash, berlin);
  assert.ok(findActiveToken('berlin', berlin));
  assert.equal(findActiveToken('london', berlin), undefined);
  assert.ok(findActiveToken('london', london));
  const session = createHostSession('berlin', findActiveToken('berlin', berlin).id);
  assert.ok(readHostSession(session.id, 'berlin'));
  assert.equal(readHostSession(session.id, 'london'), null);
});

test('host saves stay pending and never publish themselves', () => {
  const before = getPublishedCity('berlin');
  saveHostDraft('berlin', {
    org_name: 'Berlin Walk Crew',
    whatsapp_url: 'https://wa.me/4915112345678',
    meeting_point: 'Brandenburg Gate',
    route_details: 'A 10,000-step loop with step-free options.',
    faq_meeting: 'Meet at the Gate and take the S-Bahn.',
    faq_route: 'About 10,000 steps on paved paths.',
    faq_weather: 'Walk goes ahead in light rain.',
  }, {});
  const pending = getPendingDraft('berlin');
  assert.equal(pending.review_status, 'pending');
  const after = getPublishedCity('berlin');
  assert.equal(after.org_name, before.org_name);
  assert.equal(after.meeting_point, before.meeting_point);
});

test('image validation rejects non-images and strips EXIF by re-encoding', async () => {
  assert.equal(detectImageKind(Buffer.from('not-an-image')), null);
  await assert.rejects(() => reencodeImage(Buffer.from('<svg></svg>')), /valid JPEG, PNG or WebP/);
  const jpeg = await sharp({ create: { width: 24, height: 24, channels: 3, background: '#cc3366' } })
    .jpeg()
    .withMetadata({ exif: { IFD0: { Copyright: 'secret-location', ImageDescription: 'gps' } } })
    .toBuffer();
  assert.equal(detectImageKind(jpeg), 'jpeg');
  assert.equal(await imageHasExif(jpeg), true);
  const cleaned = await reencodeImage(jpeg);
  assert.equal(detectImageKind(cleaned), 'webp');
  assert.equal(await imageHasExif(cleaned), false);
  const huge = Buffer.alloc(MAX_UPLOAD_BYTES + 10, 1);
  huge[0] = 0xff; huge[1] = 0xd8; huge[2] = 0xff;
  await assert.rejects(() => reencodeImage(huge), /3MB/);
});

test('admin approval publishes draft text and staged uploads', async () => {
  const jpeg = await sharp({ create: { width: 32, height: 32, channels: 3, background: '#2244aa' } }).jpeg().toBuffer();
  const staged = await stageCityImage('berlin', 'logo.jpg', jpeg);
  saveHostDraft('berlin', {
    org_name: 'Berlin Walk Crew',
    whatsapp_url: 'https://chat.whatsapp.com/ExampleInvite',
    meeting_point: 'Brandenburg Gate',
    route_details: 'Published route',
    faq_meeting: 'Meet at the Gate.',
    faq_route: '10,000 steps.',
    faq_weather: 'Rain plan published.',
  }, { org_logo_staging: staged });
  const draft = getPendingDraft('berlin');
  const published = approveDraft(draft.id);
  assert.equal(published.org_name, 'Berlin Walk Crew');
  assert.equal(published.meeting_point, 'Brandenburg Gate');
  assert.equal(published.whatsapp_url, 'https://chat.whatsapp.com/ExampleInvite');
  assert.equal(published.org_logo_path, '/uploads/cities/berlin/logo.webp');
  assert.equal(existsSync(path.join(process.cwd(), 'public', 'uploads', 'cities', 'berlin', 'logo.webp')), true);
  assert.equal(getPendingDraft('berlin'), null);
});

test('rejected drafts clean staged files and stay unpublished', async () => {
  const jpeg = await sharp({ create: { width: 16, height: 16, channels: 3, background: '#111111' } }).png().toBuffer();
  const staged = await stageCityImage('london', 'photo.png', jpeg);
  saveHostDraft('london', { org_name: 'Should Not Publish', meeting_point: 'Hidden' }, { photo1_staging: staged });
  const draft = getPendingDraft('london');
  rejectDraft(draft.id, 'no');
  assert.equal(getPublishedCity('london').org_name, null);
  assert.equal(existsSync(path.join(dataDir, 'staging', 'cities', 'london', staged)), false);
});

test('plain text sanitizer strips raw HTML and script handlers', () => {
  assert.equal(sanitizePlainText('<script>alert(1)</script>Hello', 80), 'Hello');
  assert.equal(sanitizePlainText('<img src=x onerror=alert(1)>Gate', 80), 'Gate');
});

test('robots allow-list blocks private routes by default', () => {
  const config = robots();
  const rule = Array.isArray(config.rules) ? config.rules[0] : config.rules;
  assert.deepEqual(rule.disallow, ['/', '/admin', '/host/', '/city-leads/manage', '/api/', '/verify']);
  for (const allowed of ['/$', '/cities', '/cities/', '/city-leads', '/join', '/chaos-fan', '/about', '/faq', '/privacy', '/terms', '/imprint', '/contact', '/sitemap.xml']) {
    assert.ok(rule.allow.includes(allowed), allowed);
  }
});

test('private routes send noindex headers and metadata', () => {
  const nextConfig = readFileSync('next.config.mjs', 'utf8');
  const middleware = readFileSync('middleware.ts', 'utf8');
  const htaccess = readFileSync('.htaccess', 'utf8');
  const adminLayout = readFileSync('app/admin/layout.tsx', 'utf8');
  const hostLayout = readFileSync('app/host/layout.tsx', 'utf8');
  assert.match(nextConfig, /X-Robots-Tag/);
  assert.match(nextConfig, /noindex, nofollow, noarchive/);
  assert.match(middleware, /X-Robots-Tag/);
  assert.match(htaccess, /X-Robots-Tag "noindex, nofollow, noarchive"/);
  assert.match(htaccess, /Require all denied/);
  assert.match(htaccess, /R=301/);
  assert.match(adminLayout, /index: false/);
  assert.match(hostLayout, /follow: false/);
  const verifyPage = readFileSync('app/verify/page.tsx', 'utf8');
  assert.match(verifyPage, /index: false/);
  assert.match(nextConfig, /source: '\/verify'/);
  assert.match(nextConfig, /source: '\/city-leads\/manage'/);
  const managePage = readFileSync('app/city-leads/manage/page.tsx', 'utf8');
  assert.match(managePage, /index: false/);
  assert.doesNotMatch(managePage, /<input/);
});

test('public legal pages no longer expose the operator mailbox', () => {
  for (const file of ['app/imprint/page.tsx', 'app/privacy/page.tsx', 'app/terms/page.tsx', 'app/about/page.tsx', 'app/become-a-partner/page.tsx']) {
    const text = readFileSync(file, 'utf8');
    assert.doesNotMatch(text, /hello@planethike\.org/);
    assert.doesNotMatch(text, /mailto:/);
  }
  const imprint = readFileSync('app/imprint/page.tsx', 'utf8');
  assert.match(imprint, /PlanetHike OÜ/);
  assert.match(imprint, /17233027/);
  assert.match(imprint, /Järvevana tee 9/);
  assert.match(imprint, /href="\/contact"/);
});
