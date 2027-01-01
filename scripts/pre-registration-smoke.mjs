import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.SMOKE_BASE_URL ?? 'http://127.0.0.1:3041';
const browser = await chromium.launch({
  headless: true,
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  args: ['--no-sandbox'],
});
const cookieKey = 'planethike_analytics_consent';
const banner = page => page.getByRole('complementary', { name: 'Cookie and privacy preferences' });
const heading = page => page.getByRole('heading', { name: 'Pre-register for The Chaos Walk' });
const analytics = '**/gtag/js?**';

try {
  for (const [label, viewport] of [
    ['desktop', { width: 1440, height: 900 }],
    ['mobile', { width: 390, height: 844 }],
  ]) {
    const context = await browser.newContext({ viewport, hasTouch: label === 'mobile', isMobile: label === 'mobile' });
    let googleLoads = 0;
    await context.route(analytics, route => {
      googleLoads++;
      return route.fulfill({ contentType: 'application/javascript', body: '/* QA: analytics blocked */' });
    });
    let posted;
    await context.route('**/api/preregister', route => {
      posted = route.request().postDataJSON();
      return route.fulfill({ json: { success: true, confirmation_email: 'sent' } });
    });
    const page = await context.newPage();
    await page.goto(base);
    assert.equal(await page.locator('form').count(), 0, 'homepage must not contain signup form');
    await banner(page).getByRole('button', { name: 'Reject optional cookies', exact: true }).click();
    await banner(page).waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(k => localStorage.getItem(k), cookieKey), 'denied');
    const homeCta = page.getByRole('link', { name: 'Join the chaos — free' }).filter({ visible: true }).first();
    await Promise.all([page.waitForURL(/\/join$/), homeCta.click()]);
    await heading(page).waitFor();
    assert.equal(await banner(page).count(), 0, 'rejection persists on a different document');
    assert.equal(googleLoads, 0, 'reject and default must not load analytics');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2), 'no horizontal overflow');
    await page.getByRole('textbox', { name: 'First name' }).fill('QA Sample');
    await page.getByRole('textbox', { name: 'Email' }).fill('qa@example.invalid');
    await page.getByRole('combobox', { name: 'Country' }).selectOption('DE');
    const city = page.getByRole('combobox', { name: 'Your city' });
    assert.ok((await city.locator('option').allTextContents()).includes('Berlin'));
    const filter = page.getByRole('searchbox', { name: 'Filter cities' });
    if (await filter.isVisible()) {
      await city.selectOption('Berlin');
      await filter.fill('zzzznomatch');
      assert.deepEqual(await city.locator('option').allTextContents(), ['Select city', 'Berlin', 'City not yet listed']);
      assert.equal(await city.inputValue(), 'Berlin');
      await filter.press('Enter');
      assert.equal(posted, undefined, 'search must not submit the form');
      await page.getByRole('combobox', { name: 'Country' }).selectOption('SG');
      await page.getByRole('combobox', { name: 'Country' }).selectOption('DE');
      assert.equal(await filter.inputValue(), '');
      assert.equal(await city.inputValue(), '');
    }
    await city.selectOption('City not yet listed');
    await page.getByRole('textbox', { name: 'Tell us your city' }).fill('QA Town');
    const required = page.getByRole('checkbox', { name: /I’ve read the privacy notice/i });
    assert.equal(await page.getByRole('checkbox', { name: /Chaos Fan/i }).isChecked(), false);
    assert.equal(await page.getByRole('checkbox', { name: /occasional/i }).isChecked(), false);
    await required.check();
    await page.getByRole('button', { name: 'Count me in — free' }).click();
    await page.getByText('Check your email', { exact: true }).waitFor();
    assert.equal(posted.country_code, 'DE');
    assert.equal(posted.city, 'City not yet listed');
    assert.equal(posted.custom_city, 'QA Town');
    assert.equal(posted.privacy_accepted, 'on');
    assert.equal(posted.merchandise_interest, undefined);
    assert.equal(posted.marketing_consent, undefined);
    assert.equal(Object.keys(posted).some(key => /query|filter/i.test(key)), false);
    assert.equal(googleLoads, 0);
    await page.goto(base + '/?utm_source=legacy-smoke#join');
    await page.waitForURL(/\/join\?utm_source=legacy-smoke$/);
    await heading(page).waitFor();
    await context.close();
    console.log(`PASS ${label}: no embedded form, reject persists, standalone and legacy navigation, city fallback and consent payload`);
  }

  for (const [label, choice, expected] of [
    ['accept', 'Accept optional cookies', 'granted'],
    ['close', 'Close and reject optional cookies', 'denied'],
    ['unavailable storage', 'Reject optional cookies', null],
  ]) {
    const context = await browser.newContext();
    let googleLoads = 0;
    await context.route(analytics, route => {
      googleLoads++;
      return route.fulfill({ contentType: 'application/javascript', body: '/* QA: analytics blocked */' });
    });
    if (expected === null) {
      await context.addInitScript(() => Object.defineProperty(window, 'localStorage', {
        configurable: true, get() { throw new DOMException('QA storage blocked', 'SecurityError'); },
      }));
    }
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    await page.goto(base + '/join');
    if (expected === 'granted') assert.equal(googleLoads, 0, 'optional analytics loads only after acceptance');
    await banner(page).getByRole('button', { name: choice, exact: true }).click();
    await banner(page).waitFor({ state: 'hidden' });
    if (expected !== null) assert.equal(await page.evaluate(k => localStorage.getItem(k), cookieKey), expected);
    if (expected === 'granted') {
      await page.locator('script[src*="googletagmanager.com/gtag/js"]').waitFor({ state: 'attached' });
      await page.waitForFunction(() => typeof window.gtag === 'function');
      assert.equal(googleLoads, 1);
    } else assert.equal(googleLoads, 0);
    assert.deepEqual(pageErrors, []);
    await context.close();
    console.log(`PASS: ${label}`);
  }
} finally {
  await browser.close();
}
