import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

const dataDir = mkdtempSync(path.join(tmpdir(), 'planethike-outbox-'));
process.env.PLANETHIKE_DATA_DIR = dataDir;
process.env.MAIL_TRANSPORT = 'smtp';
process.env.SMTP_USER = 'noreply@planethike.org';
process.env.SMTP_PASSWORD = 'secret-password';
process.env.SMTP_HOST = 'mail.planethike.org';
process.env.SMTP_PORT = '465';
process.env.SMTP_SECURE = 'true';
process.env.MAIL_OUTBOX_WORKER = '0';

const { getDb, closeDb } = await import('../lib/db.ts');
const {
  enqueueAndAttempt,
  tickMailOutbox,
  startMailOutboxWorker,
  stopMailOutboxWorker,
  mailOutboxWorkerStarted,
  getMailOutboxSummary,
} = await import('../lib/mail-outbox.ts');
const {
  setMailSenderForTests,
  setSmtpTransportFactoryForTests,
  setMailRetryForTests,
  resetSmtpConcurrencyForTests,
  smtpConcurrencyForTests,
} = await import('../lib/mail.ts');

test.afterEach(() => {
  setMailSenderForTests(null);
  setSmtpTransportFactoryForTests(null);
  setMailRetryForTests(null);
  resetSmtpConcurrencyForTests();
  stopMailOutboxWorker();
  delete process.env.SMTP_FALLBACK_HOST;
  delete process.env.SMTP_FALLBACK_PORT;
  delete process.env.SMTP_FALLBACK_SECURE;
  getDb().prepare(`DELETE FROM mail_outbox`).run();
});

test.after(() => {
  closeDb();
  rmSync(dataDir, { recursive: true, force: true });
});

test('a failed send is stored in the outbox and rescheduled', async () => {
  setMailSenderForTests(async () => {
    const error = new Error('socket hang up');
    error.code = 'ESOCKET';
    throw error;
  });

  const before = Date.now();
  await enqueueAndAttempt({
    to: 'walker@example.invalid',
    subject: 'Confirm your email',
    text: 'Open the link.',
  }, 'preregistration_verification');

  const row = getDb().prepare(`SELECT * FROM mail_outbox`).get();
  assert.equal(row.kind, 'preregistration_verification');
  assert.equal(row.attempts, 6);
  assert.equal(row.sent_at, null);
  assert.match(row.last_error, /^ESOCKET/);
  const next = Date.parse(row.next_attempt_at);
  assert.ok(next >= before + 110_000);
  assert.ok(next <= before + 130_000);
  const summary = getMailOutboxSummary();
  assert.equal(summary.pending, 1);
  assert.equal(summary.failed, 0);
  assert.equal(summary.failures[0].kind, 'preregistration_verification');
  assert.equal(summary.failures[0].code, 'ESOCKET');
});

test('a later tick sends a rescheduled outbox row', async () => {
  let sends = 0;
  setMailSenderForTests(async () => {
    sends += 1;
    if (sends <= 6) {
      const error = new Error('wrong version number');
      error.code = 'ESOCKET';
      throw error;
    }
  });

  await enqueueAndAttempt({
    to: 'walker@example.invalid',
    subject: 'Confirm your email',
    text: 'Open the link.',
  }, 'preregistration_verification');
  assert.equal(sends, 6);

  getDb().prepare(`UPDATE mail_outbox SET next_attempt_at = ?`).run(new Date(Date.now() - 1000).toISOString());
  const result = await tickMailOutbox();
  assert.equal(result.sent, 1);
  assert.equal(sends, 7);

  const row = getDb().prepare(`SELECT attempts, sent_at, last_error FROM mail_outbox`).get();
  assert.equal(row.attempts, 7);
  assert.ok(row.sent_at);
  assert.equal(row.last_error, null);
});

test('SMTP fallback 587 is used only after in-process backoff', async () => {
  process.env.SMTP_FALLBACK_PORT = '587';
  process.env.SMTP_FALLBACK_SECURE = 'false';

  const endpoints = [];
  setSmtpTransportFactoryForTests((options) => {
    endpoints.push({
      host: options.host,
      port: options.port,
      secure: options.secure,
      requireTLS: options.requireTLS === true,
    });
    return {
      async sendMail() {
        const error = new Error('421 Too many concurrent SMTP connections from this IP address');
        error.code = 'ESOCKET';
        throw error;
      },
      close() {},
    };
  });

  await enqueueAndAttempt({
    to: 'walker@example.invalid',
    subject: 'Confirm your email',
    text: 'Open the link.',
  }, 'admin_alert');

  getDb().prepare(`UPDATE mail_outbox SET next_attempt_at = ?`).run(new Date(Date.now() - 1000).toISOString());
  await tickMailOutbox();

  assert.equal(endpoints.length, 7);
  assert.deepEqual(endpoints.slice(0, 6).map((item) => item.port), [465, 465, 465, 465, 465, 465]);
  assert.equal(endpoints[6].host, 'mail.planethike.org');
  assert.equal(endpoints[6].port, 587);
  assert.equal(endpoints[6].secure, false);
  assert.equal(endpoints[6].requireTLS, true);
});

test('two simultaneous enqueues never open overlapping SMTP connections', async () => {
  resetSmtpConcurrencyForTests();
  setSmtpTransportFactoryForTests(() => ({
    async sendMail() {
      await new Promise((resolve) => setTimeout(resolve, 40));
    },
    close() {},
  }));

  await Promise.all([
    enqueueAndAttempt({
      to: 'walker@example.invalid',
      subject: 'Confirm your email',
      text: 'Open the link.',
    }, 'preregistration_verification'),
    enqueueAndAttempt({
      to: 'admin@example.invalid',
      subject: 'Admin alert',
      text: 'New registration.',
    }, 'admin_alert'),
  ]);

  assert.equal(smtpConcurrencyForTests().max, 1);
  const sent = getDb().prepare(`SELECT COUNT(*) AS count FROM mail_outbox WHERE sent_at IS NOT NULL`).get();
  assert.equal(sent.count, 2);
});

test('the mail outbox worker starts only once per process', () => {
  assert.equal(startMailOutboxWorker(), true);
  assert.equal(mailOutboxWorkerStarted(), true);
  assert.equal(startMailOutboxWorker(), false);
  assert.equal(mailOutboxWorkerStarted(), true);
});
