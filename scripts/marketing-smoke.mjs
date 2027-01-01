import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import fs from 'node:fs/promises';

const BASE = process.env.SMOKE_BASE_URL || 'http://127.0.0.1:3000';
const browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {}) });
await fs.mkdir('smoke-artifacts', { recursive: true });

let passed = 0;
async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log('PASS:', name);
  } catch (error) {
    console.error('FAIL:', name, error);
    throw error;
  }
}

async function visit(viewport, name) {
  const context = await browser.newContext({ viewport, permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.goto(BASE, { waitUntil: 'networkidle' });
  const reject = page.getByRole('button', { name: 'Reject optional cookies', exact: true });
  if (await reject.isVisible()) await reject.click();
  await page.screenshot({ path: `smoke-artifacts/${name}.png`, fullPage: true });
  await check(`${name}: no horizontal overflow`, async () => {
    const dimensions = await page.evaluate(() => ({
      body: document.body.scrollWidth,
      html: document.documentElement.scrollWidth,
      viewport: window.innerWidth
    }));
    assert.ok(dimensions.html <= dimensions.viewport + 2, JSON.stringify(dimensions));
  });
  await check(`${name}: hero intro does not inherit the City Lead card geometry`, async () => {
    const lead = await page.locator('.luxHeroLead').boundingBox();
    assert.ok(lead && lead.height < 210, JSON.stringify(lead));
  });
  await check(`${name}: homepage no JavaScript exceptions`, async () => {
    assert.deepEqual(errors, []);
  });
  return { context, page, errors };
}

try {
  const desktop = await visit({ width: 1440, height: 900 }, 'desktop');
  const page = desktop.page;
  await check('hero signature and free signup CTA', async () => {
    await page.locator('.luxHero h1').getByText(/don’t match/i).waitFor();
    await page.getByText('10,000 steps. Zero normal.').first().waitFor();
    assert.ok(await page.getByRole('link', { name: /Join the chaos — free/i }).count() >= 1);
  });
  await check('homepage separates direct donations from merchandise', async () => {
    const cause = page.locator('.luxCause');
    assert.match(await cause.innerText(), /cleft awareness/i);
    assert.match(await cause.innerText(), /Donate directly to the local cleft organisation/i);
    assert.doesNotMatch(await page.locator('main').innerText(), /20%.*cleft organisation/i);
  });
  await check('the homepage shows the entire crowd hero', async () => {
    const hero = page.locator('.crowdHeroPicture img');
    assert.match(await hero.getAttribute('src'), /home-chaos-families\.webp/);
    const dimensions = await hero.evaluate(image => ({
      natural: image.naturalWidth / image.naturalHeight,
      rendered: image.clientWidth / image.clientHeight,
      loaded: image.complete && image.naturalWidth > 0
    }));
    assert.ok(dimensions.loaded);
    assert.ok(Math.abs(dimensions.natural - dimensions.rendered) < 0.02);
  });
  await check('hero fan CTA reaches optional collectible', async () => {
    await page.getByRole('link', { name: /Meet the Chaos Fan/i }).click();
    assert.equal(new URL(page.url()).hash, '#chaos-fan');
    await page.getByRole('heading', { name: /official accessory/i }).waitFor();
    await page.getByText(/Completely optional: the walk is free/i).waitFor();
  });
  await check('Shoe Police reacts to changes and can copy challenge', async () => {
    await page.getByRole('radio', { name: /One for work/i }).check();
    await page.getByText('Your shoes are no longer speaking.').first().waitFor();
    await page.getByRole('button', { name: 'Copy your challenge' }).click();
    await page.getByRole('button', { name: 'Challenge copied' }).waitFor();
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(clipboard, /planethike.org/);
    assert.match(clipboard, /Your shoes are no longer speaking/);
  });
  await check('registration keeps optional Fan checkbox separate and unchecked', async () => {
    assert.equal(await page.locator('input[name="first_name"]').count(), 0, 'signup is not on the homepage');
    await page.getByRole('link', { name: /Join the chaos — free/i }).first().click();
    await page.getByRole('heading', { name: /Pre-register for The Chaos Walk/i }).waitFor();
    assert.equal(new URL(page.url()).pathname, '/join');
    const merch = page.locator('input[name="merchandise_interest"]');
    const marketing = page.locator('input[name="marketing_consent"]');
    const privacy = page.locator('input[name="privacy_accepted"]');
    assert.equal(await merch.isChecked(), false);
    assert.equal(await marketing.isChecked(), false);
    assert.equal(await privacy.isChecked(), false);
    await page.getByText(/Email me when Chaos Fan orders open/i).waitFor();
  });
  await check('registration POST carries city and Fan opt-in, no live data writes', async () => {
    let recorded;
    await page.route('**/api/preregister', async route => {
      recorded = route.request().postDataJSON();
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, city_status: 'interest_only' }) });
    });
    const join = page.locator('form').filter({ has: page.locator('input[name="first_name"]') });
    await join.locator('input[name="first_name"]').fill('QA Test');
    await join.locator('input[name="email"]').fill('qa-test@example.invalid');
    await join.locator('select[name="country_code"]').selectOption('DE');
    await join.locator('select[name="city"]').selectOption('Berlin');
    await join.locator('input[name="merchandise_interest"]').check();
    await join.locator('input[name="privacy_accepted"]').check();
    await join.getByRole('button', { name: /Count me in — free/i }).click();
    await page.getByText('Check your email', { exact: true }).waitFor();
    assert.equal(recorded.country_code, 'DE');
    assert.equal(recorded.city, 'Berlin');
    assert.equal(recorded.merchandise_interest, 'on');
    assert.equal(recorded.marketing_consent, undefined);
    assert.equal(recorded.privacy_accepted, 'on');
    await page.getByText(/Fan sale alert stays on after you confirm/i).waitFor();
  });
  await check('shop: only Chaos Fan Edition 001 is marketed; no checkout or bundle catalogue', async () => {
    const shop = await desktop.context.newPage();
    const response = await shop.goto(`${BASE}/shop`, { waitUntil: 'networkidle' });
    assert.equal(response?.status(), 200);
    await shop.getByRole('heading', { name: /One Fan/i }).waitFor();
    await shop.getByRole('heading', { name: /The Fan. That.s the drop/i }).waitFor();
    assert.equal(await shop.locator('.commerceProduct').count(), 1);
    assert.equal(await shop.getByRole('heading', { name: /Chaos Fan Edition 001/i }).count(), 1);
    assert.equal(await shop.locator('.commerceBundles').count(), 0);
    assert.equal(await shop.getByRole('button', { name: /buy|add to cart|checkout/i }).count(), 0);
    await shop.getByText(/Sales are not open/i).first().waitFor().catch(async () => {
      await shop.getByText(/Sales are not open; price and delivery availability/i).waitFor();
    });
    await shop.getByRole('link', { name: /Get the Fan launch alert/i }).first().click();
    await shop.waitForURL(/\/join#fan-updates$/);
    assert.equal(new URL(shop.url()).pathname, '/join');
    assert.equal(new URL(shop.url()).hash, '#fan-updates');
    await shop.getByRole('button', { name: /Count me in — free/i }).waitFor();
    await shop.close();
  });
  await check('Fan detail page: first-access only, target price not represented as final', async () => {
    const detail = await desktop.context.newPage();
    const response = await detail.goto(`${BASE}/shop/chaos-fan`, { waitUntil: 'networkidle' });
    assert.equal(response?.status(), 200);
    await detail.getByText(/Target price €19.99/i).waitFor();
    await detail.locator('summary').filter({ hasText: 'When can I buy Edition 001?' }).click();
    await detail.getByText(/Orders are not yet open/i).waitFor();
    await detail.close();
  });
  await check('response security headers are present and CSP is enforced', async () => {
    const response = await page.request.get(`${BASE}/shop`);
    assert.equal(response.status(), 200);
    const h = response.headers();
    assert.equal(h['x-content-type-options'], 'nosniff');
    assert.equal(h['x-frame-options'], 'DENY');
    assert.equal(h['referrer-policy'], 'strict-origin-when-cross-origin');
    assert.match(h['permissions-policy'], /camera=\(\)/);
    assert.match(h['content-security-policy'], /frame-ancestors 'none'/);
    assert.match(h['content-security-policy'], /object-src 'none'/);
  });
  await check('city directory: Germany 100 and independent international listings', async () => {
    const cities = await desktop.context.newPage();
    await cities.goto(`${BASE}/cities`, { waitUntil: 'domcontentloaded' });
    await cities.getByRole('status').filter({ hasText: '100 cities in Germany' }).waitFor();
    await cities.getByRole('searchbox', { name: /Search cities/i }).fill('Lunen');
    await cities.getByText('Lünen', { exact: true }).waitFor();
    await cities.getByRole('combobox', { name: 'Country' }).selectOption('CM');
    await cities.getByText('Douala', { exact: true }).waitFor();
    await cities.getByRole('searchbox', { name: /Search cities/i }).fill('Not a real city 789');
    await cities.getByText(/You can still add any city/i).waitFor();
    await cities.close();
  });
  await desktop.context.close();

  const mobile = await visit({ width: 375, height: 812 }, 'mobile');
  await check('mobile: crowd hero uses the small asset without cropping', async () => {
    const image = mobile.page.locator('.crowdHeroPicture img');
    const data = await image.evaluate(img => ({
      source: img.currentSrc, ratio: img.clientWidth / img.clientHeight, natural: img.naturalWidth / img.naturalHeight
    }));
    assert.match(data.source, /home-chaos-families-mobile\.webp/);
    assert.ok(Math.abs(data.ratio - data.natural) < 0.02);
  });
  await check('mobile: challenge and signup remain accessible', async () => {
    await mobile.page.getByRole('radio', { name: /Two entirely different shoes/i }).check();
    await mobile.page.getByText('Management has been notified.').first().waitFor();
    await mobile.page.getByRole('link', { name: /Meet the Chaos Fan/i }).waitFor();
    await mobile.page.goto(`${BASE}/?from=mobile#join`, { waitUntil: 'domcontentloaded' });
    await mobile.page.waitForURL(/\/join\?from=mobile$/);
    await mobile.page.getByRole('button', { name: /Count me in — free/i }).waitFor();
  });
  await check('mobile: Fan-only shop has no overflow and shows only one featured product', async () => {
    const shop = await mobile.context.newPage();
    await shop.goto(`${BASE}/shop`, { waitUntil: 'networkidle' });
    const width = await shop.evaluate(() => ({ viewport: window.innerWidth, html: document.documentElement.scrollWidth }));
    assert.ok(width.html <= width.viewport + 2, JSON.stringify(width));
    assert.equal(await shop.locator('.commerceProduct').count(), 1);
    await shop.getByRole('link', { name: /Get the Fan launch alert/i }).first().waitFor();
    await shop.close();
  });
  await mobile.context.close();
  console.log(`SUCCESS: ${passed} smoke assertions passed`);
} finally {
  await browser.close();
}
