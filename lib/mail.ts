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

export type SmtpEndpoint = {
  user: string;
  password: string;
  host: string;
  port: number;
  secure: boolean;
  requireTLS: boolean;
  fallback: boolean;
};

export const MAIL_IN_PROCESS_BACKOFF_MS = [2000, 5000, 10000, 20000, 30000] as const;
export const MAIL_IN_PROCESS_ATTEMPTS = MAIL_IN_PROCESS_BACKOFF_MS.length + 1;

let testSender: MailSender | null = null;
let smtpTransportFactory: SmtpTransportFactory | null = null;
let dkimCache: { domainName: string; keySelector: string; privateKey: string } | null | undefined;
let inProcessBackoffMs: number[] = [...MAIL_IN_PROCESS_BACKOFF_MS];
let sleepFn: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let jitterEnabled = true;
const pending: Promise<unknown>[] = [];
let sendChain: Promise<unknown> = Promise.resolve();
let activeSmtpConnections = 0;
let maxSmtpConnections = 0;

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

function parseSecure(raw: string, fallback: boolean) {
  if (!raw) return fallback;
  return !['0', 'false', 'no', 'off'].includes(raw.toLowerCase());
}

function parsePort(raw: string, fallback: number) {
  const port = Number(raw || String(fallback));
  return Number.isFinite(port) && port > 0 ? port : fallback;
}

export function setMailSenderForTests(sender: MailSender | null) {
  testSender = sender;
}

export function setSmtpTransportFactoryForTests(factory: SmtpTransportFactory | null) {
  smtpTransportFactory = factory;
}

export function setMailRetryForTests(options: {
  delaysMs?: number[];
  sleep?: (ms: number) => Promise<void>;
  jitter?: boolean;
} | null) {
  inProcessBackoffMs = options?.delaysMs ?? (process.env.NODE_TEST_CONTEXT ? [0, 0, 0, 0, 0] : [...MAIL_IN_PROCESS_BACKOFF_MS]);
  sleepFn = options?.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  jitterEnabled = options?.jitter ?? !process.env.NODE_TEST_CONTEXT;
}

export function resetDkimCacheForTests() {
  dkimCache = undefined;
}

export function resetSmtpConcurrencyForTests() {
  activeSmtpConnections = 0;
  maxSmtpConnections = 0;
}

export function smtpConcurrencyForTests() {
  return { active: activeSmtpConnections, max: maxSmtpConnections };
}

export function withMailSendQueue<T>(work: () => Promise<T>): Promise<T> {
  const run = sendChain.then(work, work);
  sendChain = run.then(() => undefined, () => undefined);
  return run;
}

export function inProcessBackoffDelay(retryIndex: number) {
  const base = inProcessBackoffMs[retryIndex] ?? 0;
  if (!base || !jitterEnabled) return base;
  const spread = Math.max(1, Math.round(base * 0.2));
  return Math.max(0, base - spread + Math.floor(Math.random() * (spread * 2 + 1)));
}

export function sleepMail(ms: number) {
  return sleepFn(ms);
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
  const port = parsePort(firstEnv('SMTP_PORT', 'CONTACT_SMTP_PORT'), 465);
  const secure = parseSecure(env('SMTP_SECURE'), true);
  return { user, password, host, port, secure };
}

export function smtpFallbackConfigured() {
  return Boolean(env('SMTP_FALLBACK_HOST') || env('SMTP_FALLBACK_PORT'));
}

export function smtpEndpointForAttempt(attempt: number): SmtpEndpoint {
  const primary = smtpConfig();
  const useFallback = smtpFallbackConfigured() && attempt > MAIL_IN_PROCESS_ATTEMPTS;
  if (!useFallback) {
    return {
      ...primary,
      requireTLS: !primary.secure,
      fallback: false,
    };
  }
  const host = env('SMTP_FALLBACK_HOST') || primary.host;
  const port = parsePort(env('SMTP_FALLBACK_PORT'), 587);
  const secure = parseSecure(env('SMTP_FALLBACK_SECURE'), port === 465);
  return {
    user: primary.user,
    password: primary.password,
    host,
    port,
    secure,
    requireTLS: !secure,
    fallback: true,
  };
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

export function classifyMailError(error: unknown) {
  const failure = error as { code?: unknown; responseCode?: unknown; message?: unknown };
  const code = typeof failure?.code === 'string' && /^[A-Z0-9_]{2,40}$/.test(failure.code) ? failure.code : 'UNKNOWN';
  const responseCode = typeof failure?.responseCode === 'number' ? failure.responseCode : 0;
  const message = typeof failure?.message === 'string' ? failure.message : '';
  return { code, responseCode, message };
}

export function redactMailSecrets(value: string) {
  const password = firstEnv('SMTP_PASSWORD', 'TITAN_SMTP_PASSWORD', 'CONTACT_SMTP_PASSWORD', 'RESEND_API_KEY', 'MAILGUN_API_KEY');
  let text = String(value ?? '');
  if (password) text = text.split(password).join('[redacted]');
  text = text.replace(/[A-Z0-9._%+-]+@/gi, '***@');
  text = text.replace(/(pass(word)?|secret|token|authorization|api[_-]?key)\s*[=:]\s*\S+/gi, '$1=[redacted]');
  return text.replace(/\s+/g, ' ').trim().slice(0, 180);
}

export function sanitizeMailError(error: unknown) {
  const { code, responseCode, message } = classifyMailError(error);
  const parts = [code];
  if (responseCode) parts.push(String(responseCode));
  const cleaned = redactMailSecrets(message);
  if (cleaned && cleaned !== code) parts.push(cleaned);
  return parts.join(' ').slice(0, 200);
}

export function mailErrorCode(lastError: string | null | undefined) {
  const match = String(lastError || '').match(/^[A-Z0-9_]{2,40}/);
  return match ? match[0] : 'UNKNOWN';
}

export function isTransientMailError(error: unknown) {
  const { code, responseCode, message } = classifyMailError(error);
  if (['ESOCKET', 'ETIMEDOUT', 'ECONNRESET', 'ECONNECTION', 'ESOCKETTIMEDOUT', 'EDNS', 'ENOTFOUND', 'UNKNOWN'].includes(code)) return true;
  if (responseCode === 421 || (responseCode >= 400 && responseCode < 500)) return true;
  const haystack = `${code} ${message}`.toLowerCase();
  return /wrong version number|too many concurrent|\b421\b|tls|ssl|handshake|eproto/.test(haystack);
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

function createSmtpTransport(attempt: number) {
  const smtp = smtpEndpointForAttempt(attempt);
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
  if (smtp.requireTLS) options.requireTLS = true;
  if (dkim) options.dkim = dkim;
  if (smtpTransportFactory) return smtpTransportFactory(options);
  return nodemailer.createTransport(options) as unknown as SmtpTransport;
}

async function sendSmtpOnce(message: MailMessage, attempt: number) {
  const smtp = smtpConfig();
  if (!smtp.user || !smtp.password) {
    logMailEvent('mail_not_configured', { context: 'smtp' });
    throw new Error('mail_not_configured');
  }
  const transporter = createSmtpTransport(attempt);
  activeSmtpConnections += 1;
  maxSmtpConnections = Math.max(maxSmtpConnections, activeSmtpConnections);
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
    activeSmtpConnections = Math.max(0, activeSmtpConnections - 1);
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

export async function sendMailOnce(message: MailMessage, options: { attempt?: number } = {}) {
  if (testSender) {
    activeSmtpConnections += 1;
    maxSmtpConnections = Math.max(maxSmtpConnections, activeSmtpConnections);
    try {
      await testSender(message);
    } finally {
      activeSmtpConnections = Math.max(0, activeSmtpConnections - 1);
    }
    return;
  }
  const attempt = options.attempt && options.attempt > 0 ? options.attempt : 1;
  const transport = mailTransportName();
  if (transport === 'resend') return sendResend(message);
  if (transport === 'mailgun') return sendMailgun(message);
  return sendSmtpOnce(message, attempt);
}

export async function sendMail(message: MailMessage, options: { attempt?: number } = {}) {
  return withMailSendQueue(() => sendMailOnce(message, options));
}

export function sendMailInBackground(message: MailMessage, context: string) {
  const run = (async () => {
    try {
      if (!testSender && !mailConfigured()) {
        logMailEvent('mail_not_configured', { context });
        return;
      }
      const outbox = await import('./mail-outbox');
      await outbox.enqueueAndAttempt(message, context);
    } catch (error) {
      const { code, responseCode } = classifyMailError(error);
      logMailEvent('mail_enqueue_failed', { context, code, responseCode });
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

if (process.env.NODE_TEST_CONTEXT) {
  inProcessBackoffMs = [0, 0, 0, 0, 0];
  jitterEnabled = false;
}

loadDkim();
