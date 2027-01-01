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
} = await import('../lib/mail.ts');

test.afterEach(() => {
  setMailSenderForTests(null);
  setSmtpTransportFactoryForTests(null);
});

test('SMTP uses a fresh transport for a single attempt', async () => {
  let created = 0;
  let sends = 0;
  setSmtpTransportFactoryForTests(() => {
    created += 1;
    return {
      async sendMail() {
        sends += 1;
      },
      close() {},
    };
  });

  await sendMail({
    to: 'walker@example.invalid',
    subject: 'Confirm your email',
    text: 'Open the link.',
  });

  assert.equal(sends, 1);
  assert.equal(created, 1);
});
