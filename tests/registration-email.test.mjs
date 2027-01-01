import test from 'node:test';
import assert from 'node:assert/strict';
import { verificationEmail } from '../lib/email-verification.ts';
import { sendMail, setMailSenderForTests } from '../lib/mail.ts';

test.afterEach(() => {
  setMailSenderForTests(null);
});

test('verification email asks for a 48-hour confirmation without repeating the city', () => {
  const mail = verificationEmail({
    firstName: 'Mina',
    rawToken: 'abcdefghijklmnopqrstuvwxyz1234567890ABCDE',
    kind: 'preregistration',
  });
  assert.equal(mail.subject, 'Confirm your email');
  assert.match(mail.text, /Hi Mina/);
  assert.match(mail.text, /48 hours/);
  assert.match(mail.text, /\/verify\?token=/);
  assert.doesNotMatch(mail.text, /Berlin/);
});

test('user-supplied names are stripped of embedded newlines', () => {
  const mail = verificationEmail({
    firstName: 'Mina\nInjected Subject:',
    rawToken: 'abcdefghijklmnopqrstuvwxyz1234567890ABCDE',
    kind: 'preregistration',
  });
  assert.doesNotMatch(mail.text, /Mina\nInjected Subject/);
});

test('mocked transport receives the verification message', async () => {
  let delivered;
  setMailSenderForTests(async (mail) => { delivered = mail; });
  const mail = verificationEmail({
    firstName: 'Mina',
    rawToken: 'abcdefghijklmnopqrstuvwxyz1234567890ABCDE',
    kind: 'city_lead',
  });
  await sendMail({ to: 'user@example.invalid', subject: mail.subject, text: mail.text, html: mail.html });
  assert.equal(delivered.to, 'user@example.invalid');
  assert.equal(delivered.subject, 'Confirm your City Lead application');
});
