import fs from 'node:fs';
import nodemailer from 'nodemailer';

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
};

export type MailSender = (message: MailMessage) => Promise<void>;

type MailTransportName = 'smtp' | 'resend' | 'mailgun';

type SmtpTransport = {
  sendMail: (message: Record<string, unknown>) => Promise<unknown>;
  close?: () => void;
};

type SmtpTransportFactory = (options: Record<string, unknown>) => SmtpTransport;

let testSender: MailSender | null = null;
let smtpTransportFactory: SmtpTransportFactory | null = null;
let retryDelaysMs = [1000, 3000];
let sleepFn: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let dkimCache: { domainName: string; keySelector: string; privateKey: string } | null | undefined;
const pending: Promise<unknown>[] = [];

function env(name: string) {
  return process.env[name]?.trim() || '';
}

function firstEnv(...names: string[]) {
  for (const name of names) {
    const value = env(name);
    if (value) return value;
  }
  return '';
}

export function setMailSenderForTests(sender: MailSender | null) {
  testSender = sender;
}

export function setSmtpTransportFactoryForTests(factory: SmtpTransportFactory | null) {
  smtpTransportFactory = factory;
}

export function setMailRetryForTests(options: { delaysMs?: number[]; sleep?: (ms: number) => Promise<void> } | null) {
  retryDelaysMs = options?.delaysMs ?? [1000, 3000];
  sleepFn = options?.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
}

export function resetDkimCacheForTests() {
  dkimCache = undefined;
}

export function mailFrom() {
  return env('MAIL_FROM') || 'PlanetHike <noreply@planethike.org>';
}

export function mailTransportName(): MailTransportName {
  const value = (env('MAIL_TRANSPORT') || 'smtp').toLowerCase();
  if (value === 'resend' || value === 'mailgun' || value === 'smtp') return value;
  return 'smtp';
}

export function smtpConfig() {
  const user = firstEnv('SMTP_USER', 'TITAN_SMTP_USER', 'CONTACT_SMTP_USER');
  const password = firstEnv('SMTP_PASSWORD', 'TITAN_SMTP_PASSWORD', 'CONTACT_SMTP_PASSWORD');
  const host = firstEnv('SMTP_HOST', 'TITAN_SMTP_HOST', 'CONTACT_SMTP_HOST') || 'mail.planethike.org';
  const port = Number(firstEnv('SMTP_PORT', 'CONTACT_SMTP_PORT') || '465');
  const secureRaw = env('SMTP_SECURE');
  const secure = secureRaw ? !['0', 'false', 'no', 'off'].includes(secureRaw.toLowerCase()) : true;
  return { user, password, host, port: Number.isFinite(port) && port > 0 ? port : 465, secure };
}

export function mailConfigured() {
  const transport = mailTransportName();
  if (transport === 'resend') return Boolean(env('RESEND_API_KEY'));
  if (transport === 'mailgun') return Boolean(env('MAILGUN_API_KEY') && env('MAILGUN_DOMAIN'));
  const smtp = smtpConfig();
  return Boolean(smtp.user && smtp.password);
}

export function logMailEvent(event: string, extra: Record<string, string | number> = {}) {
  console.error(JSON.stringify({ event, transport: mailTransportName(), ...extra }));
}

function classifyMailError(error: unknown) {
  const failure = error as { code?: unknown; responseCode?: unknown; message?: unknown };
  const code = typeof failure?.code === 'string' && /^[A-Z0-9_]{2,40}$/.test(failure.code) ? failure.code : 'UNKNOWN';
  const responseCode = typeof failure?.responseCode === 'number' ? failure.responseCode : 0;
  const message = typeof failure?.message === 'string' ? failure.message : '';
  return { code, responseCode, message };
}

export function isTransientMailError(error: unknown) {
  const { code, responseCode, message } = classifyMailError(error);
  if (['ESOCKET', 'ETIMEDOUT', 'ECONNRESET', 'ECONNECTION', 'ETIMEDOUT', 'ESOCKETTIMEDOUT'].includes(code)) return true;
  if (responseCode >= 400 && responseCode < 500) return true;
  const haystack = `${code} ${message}`.toLowerCase();
  return /wrong version number|tls|ssl|handshake|eproto/.test(haystack);
}

function loadDkim() {
  if (dkimCache !== undefined) return dkimCache;
  const domainName = env('DKIM_DOMAIN');
  const keySelector = env('DKIM_SELECTOR');
  const keyPath = env('DKIM_PRIVATE_KEY_PATH');
  if (!domainName && !keySelector && !keyPath) {
    dkimCache = null;
    return dkimCache;
  }
  if (!domainName || !keySelector || !keyPath) {
    logMailEvent('dkim_incomplete');
    dkimCache = null;
    return dkimCache;
  }
  try {
    const privateKey = fs.readFileSync(keyPath, 'utf8');
    if (!privateKey.trim()) throw new Error('empty');
    dkimCache = { domainName, keySelector, privateKey };
  } catch {
    logMailEvent('dkim_key_unreadable');
    dkimCache = null;
  }
  return dkimCache;
}

function createSmtpTransport() {
  const smtp = smtpConfig();
  const dkim = loadDkim();
  const options: Record<string, unknown> = {
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    pool: false,
    auth: { user: smtp.user, pass: smtp.password },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  };
  if (dkim) options.dkim = dkim;
  if (smtpTransportFactory) return smtpTransportFactory(options);
  return nodemailer.createTransport(options) as unknown as SmtpTransport;
}

async function sendSmtpOnce(message: MailMessage) {
  const smtp = smtpConfig();
  if (!smtp.user || !smtp.password) {
    logMailEvent('mail_not_configured', { context: 'smtp' });
    throw new Error('mail_not_configured');
  }
  const transporter = createSmtpTransport();
  try {
    await transporter.sendMail({
      from: mailFrom(),
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
      replyTo: message.replyTo,
    });
  } finally {
    transporter.close?.();
  }
}

async function sendResend(message: MailMessage) {
  const key = env('RESEND_API_KEY');
  if (!key) {
    logMailEvent('mail_not_configured', { context: 'resend' });
    throw new Error('mail_not_configured');
  }
  const payload: Record<string, unknown> = {
    from: mailFrom(),
    to: [message.to],
    subject: message.subject,
    text: message.text,
  };
  if (message.html) payload.html = message.html;
  if (message.replyTo) payload.reply_to = message.replyTo;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const error = new Error('resend_rejected') as Error & { responseCode: number };
    error.responseCode = response.status;
    throw error;
  }
}

async function sendMailgun(message: MailMessage) {
  const key = env('MAILGUN_API_KEY');
  const domain = env('MAILGUN_DOMAIN');
  if (!key || !domain) {
    logMailEvent('mail_not_configured', { context: 'mailgun' });
    throw new Error('mail_not_configured');
  }
  const body = new URLSearchParams();
  body.set('from', mailFrom());
  body.set('to', message.to);
  body.set('subject', message.subject);
  body.set('text', message.text);
  if (message.html) body.set('html', message.html);
  if (message.replyTo) body.set('h:Reply-To', message.replyTo);
  const response = await fetch(`https://api.mailgun.net/v3/${encodeURIComponent(domain)}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`api:${key}`).toString('base64')}`,
    },
    body,
  });
  if (!response.ok) {
    const error = new Error('mailgun_rejected') as Error & { responseCode: number };
    error.responseCode = response.status;
    throw error;
  }
}

async function sendWithRetry(sendOnce: () => Promise<void>) {
  const attempts = retryDelaysMs.length + 1;
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      await sendOnce();
      return;
    } catch (error) {
      lastError = error;
      if (attempt >= attempts || !isTransientMailError(error)) throw error;
      await sleepFn(retryDelaysMs[attempt - 1] ?? 0);
    }
  }
  throw lastError;
}

export async function sendMail(message: MailMessage) {
  if (testSender) {
    await testSender(message);
    return;
  }
  const transport = mailTransportName();
  if (transport === 'resend') return sendWithRetry(() => sendResend(message));
  if (transport === 'mailgun') return sendWithRetry(() => sendMailgun(message));
  return sendWithRetry(() => sendSmtpOnce(message));
}

export function sendMailInBackground(message: MailMessage, context: string) {
  const run = (async () => {
    try {
      if (!testSender && !mailConfigured()) {
        logMailEvent('mail_not_configured', { context });
        return;
      }
      await sendMail(message);
    } catch (error) {
      const { code, responseCode } = classifyMailError(error);
      logMailEvent('mail_send_failed', { context, code, responseCode });
    }
  })();
  pending.push(run);
  return run;
}

export async function flushBackgroundMail() {
  const batch = pending.splice(0, pending.length);
  await Promise.allSettled(batch);
}

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function sanitizeMailField(value: unknown, maxLength = 200) {
  return String(value ?? '')
    .replace(/[\r\n\x00-\x1f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

loadDkim();
