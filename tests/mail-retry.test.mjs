import assert from 'node:assert/strict';
import test from 'node:test';

process.env.MAIL_TRANSPORT = 'smtp';
process.env.SMTP_USER = 'noreply@planethike.org';
process.env.SMTP_PASSWORD = 'secret-password';
process.env.SMTP_HOST = 'mail.planethike.org';

const {
  sendMail,
  setMailSenderForTests,
  setSmtpTransportFactoryForTests,
  setMailRetryForTests,
} = await import('../lib/mail.ts');

test.afterEach(() => {
  setMailSenderForTests(null);
  setSmtpTransportFactoryForTests(null);
  setMailRetryForTests(null);
});

test('SMTP retries a transient failure on a fresh transport and then succeeds', async () => {
  let created = 0;
  let sends = 0;
  setMailRetryForTests({ delaysMs: [0, 0], sleep: async () => {} });
  setSmtpTransportFactoryForTests(() => {
    created += 1;
    return {
      async sendMail() {
        sends += 1;
        if (sends === 1) {
          const error = new Error('socket hang up');
          error.code = 'ESOCKET';
          throw error;
        }
      },
      close() {},
    };
  });

  await sendMail({
    to: 'walker@example.invalid',
    subject: 'Confirm your email',
    text: 'Open the link.',
  });

  assert.equal(sends, 2);
  assert.equal(created, 2);
});
