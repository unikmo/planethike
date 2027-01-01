import { generateRawToken, hashToken } from './auth';
import { getDb, utcNow } from './db';
import { escapeHtml, sanitizeMailField, sendMailInBackground } from './mail';

export const VERIFICATION_TTL_MS = 48 * 60 * 60 * 1000;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{20,128}$/;

export type VerificationKind = 'preregistration' | 'city_lead';

export type VerificationResult =
  | { status: 'verified'; kind: VerificationKind }
  | { status: 'already_verified'; kind: VerificationKind }
  | { status: 'expired' }
  | { status: 'invalid' };

type TokenRow = {
  id: number;
  email_verified_at: string | null;
  verification_expires_at: string | null;
};

export function publicOrigin() {
  return (process.env.PLANETHIKE_PUBLIC_ORIGIN?.trim() || 'https://planethike.org').replace(/\/$/, '');
}

export function createVerificationSecret() {
  const raw = generateRawToken();
  return {
    raw,
    hash: hashToken(raw),
    expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS).toISOString(),
  };
}

export function verificationUrl(rawToken: string) {
  return `${publicOrigin()}/verify?token=${encodeURIComponent(rawToken)}`;
}

export function verificationEmail(input: {
  firstName: string;
  rawToken: string;
  kind: VerificationKind;
}) {
  const name = sanitizeMailField(input.firstName, 80) || 'there';
  const url = verificationUrl(input.rawToken);
  const cityLead = input.kind === 'city_lead';
  const subject = cityLead ? 'Confirm your City Lead application' : 'Confirm your email';
  const line = cityLead
    ? 'Open this link within 48 hours to confirm the application.'
    : 'Open this link within 48 hours to join the first-access list.';
  const text = [`Hi ${name},`, '', line, url, '', 'PlanetHike'].join('\n');
  const html = `<p>Hi ${escapeHtml(name)},</p><p>${escapeHtml(line)}</p><p><a href="${escapeHtml(url)}">${escapeHtml(url)}</a></p><p>PlanetHike</p>`;
  return { subject, text, html };
}

export function queueVerificationEmail(input: {
  to: string;
  firstName: string;
  rawToken: string;
  kind: VerificationKind;
}) {
  const mail = verificationEmail(input);
  sendMailInBackground({
    to: input.to,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
  }, input.kind === 'city_lead' ? 'city_lead_verification' : 'preregistration_verification');
}

function lookup(table: 'preregistrations' | 'city_lead_applications', tokenHash: string) {
  return getDb().prepare(`
    SELECT id, email_verified_at, verification_expires_at
    FROM ${table}
    WHERE verification_token_hash = ?
  `).get(tokenHash) as TokenRow | undefined;
}

function markVerified(table: 'preregistrations' | 'city_lead_applications', id: number) {
  getDb().prepare(`
    UPDATE ${table}
    SET email_verified_at = ?, updated_at = ?
    WHERE id = ? AND email_verified_at IS NULL
  `).run(utcNow(), utcNow(), id);
}

export function consumeVerificationToken(rawToken: string): VerificationResult {
  const token = String(rawToken || '').trim();
  if (!TOKEN_PATTERN.test(token)) return { status: 'invalid' };
  const tokenHash = hashToken(token);

  const prereg = lookup('preregistrations', tokenHash);
  if (prereg) {
    if (prereg.email_verified_at) return { status: 'already_verified', kind: 'preregistration' };
    if (!prereg.verification_expires_at || Date.parse(prereg.verification_expires_at) <= Date.now()) {
      return { status: 'expired' };
    }
    markVerified('preregistrations', prereg.id);
    return { status: 'verified', kind: 'preregistration' };
  }

  const lead = lookup('city_lead_applications', tokenHash);
  if (lead) {
    if (lead.email_verified_at) return { status: 'already_verified', kind: 'city_lead' };
    if (!lead.verification_expires_at || Date.parse(lead.verification_expires_at) <= Date.now()) {
      return { status: 'expired' };
    }
    markVerified('city_lead_applications', lead.id);
    return { status: 'verified', kind: 'city_lead' };
  }

  return { status: 'invalid' };
}

export function refreshPreregistrationVerification(email: string) {
  const row = getDb().prepare(`
    SELECT id, first_name, email, email_verified_at FROM preregistrations WHERE email = ?
  `).get(email) as { id: number; first_name: string; email: string; email_verified_at: string | null } | undefined;
  if (!row || row.email_verified_at) return null;
  const secret = createVerificationSecret();
  getDb().prepare(`
    UPDATE preregistrations
    SET verification_token_hash = ?, verification_expires_at = ?, updated_at = ?
    WHERE id = ?
  `).run(secret.hash, secret.expiresAt, utcNow(), row.id);
  return { ...row, rawToken: secret.raw };
}

export function refreshCityLeadVerification(email: string, city: string) {
  const row = getDb().prepare(`
    SELECT id, first_name, last_name, email, city, email_verified_at
    FROM city_lead_applications WHERE email = ? AND city = ?
  `).get(email, city) as {
    id: number; first_name: string; last_name: string; email: string; city: string; email_verified_at: string | null;
  } | undefined;
  if (!row || row.email_verified_at) return null;
  const secret = createVerificationSecret();
  getDb().prepare(`
    UPDATE city_lead_applications
    SET verification_token_hash = ?, verification_expires_at = ?, updated_at = ?
    WHERE id = ?
  `).run(secret.hash, secret.expiresAt, utcNow(), row.id);
  return { ...row, rawToken: secret.raw };
}
