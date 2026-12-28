import { createHash, randomBytes } from 'node:crypto';
import { getDb, utcNow } from './db';
import { adminCredentialsConfigured, verifyAdminBasicHeader } from './admin-auth';

export { adminCredentialsConfigured, verifyAdminBasicHeader };

export const HOST_SESSION_COOKIE = 'ph_host_session';
export const HOST_SESSION_HOURS = 12;

export function hashToken(token: string) {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function generateRawToken() {
  return randomBytes(32).toString('base64url');
}

export function generateSessionId() {
  return randomBytes(32).toString('hex');
}

export function issueHostToken(citySlug: string) {
  const db = getDb();
  const raw = generateRawToken();
  const tokenHash = hashToken(raw);
  const created = utcNow();
  db.prepare(`
    UPDATE host_tokens SET revoked_at = ? WHERE city_slug = ? AND revoked_at IS NULL
  `).run(created, citySlug);
  db.prepare(`
    INSERT INTO host_tokens (city_slug, token_hash, created_at) VALUES (?, ?, ?)
  `).run(citySlug, tokenHash, created);
  db.prepare(`DELETE FROM host_sessions WHERE city_slug = ?`).run(citySlug);
  return raw;
}

export function revokeHostTokens(citySlug: string) {
  const db = getDb();
  const revoked = utcNow();
  db.prepare(`
    UPDATE host_tokens SET revoked_at = ? WHERE city_slug = ? AND revoked_at IS NULL
  `).run(revoked, citySlug);
  db.prepare(`DELETE FROM host_sessions WHERE city_slug = ?`).run(citySlug);
}

export function findActiveToken(citySlug: string, rawToken: string) {
  const db = getDb();
  const tokenHash = hashToken(rawToken);
  return db.prepare(`
    SELECT id, city_slug, token_hash FROM host_tokens
    WHERE city_slug = ? AND token_hash = ? AND revoked_at IS NULL
  `).get(citySlug, tokenHash) as { id: number; city_slug: string; token_hash: string } | undefined;
}

export function createHostSession(citySlug: string, tokenId: number) {
  const db = getDb();
  const id = generateSessionId();
  const created = utcNow();
  const expires = new Date(Date.now() + HOST_SESSION_HOURS * 60 * 60 * 1000).toISOString();
  db.prepare(`
    INSERT INTO host_sessions (id, city_slug, token_id, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, citySlug, tokenId, expires, created);
  return { id, expires };
}

export function readHostSession(sessionId: string | undefined, citySlug: string) {
  if (!sessionId) return null;
  const db = getDb();
  const row = db.prepare(`
    SELECT s.id, s.city_slug, s.token_id, s.expires_at, t.revoked_at
    FROM host_sessions s
    JOIN host_tokens t ON t.id = s.token_id
    WHERE s.id = ?
  `).get(sessionId) as
    | { id: string; city_slug: string; token_id: number; expires_at: string; revoked_at: string | null }
    | undefined;
  if (!row) return null;
  if (row.city_slug !== citySlug) return null;
  if (row.revoked_at) return null;
  if (Date.parse(row.expires_at) <= Date.now()) {
    db.prepare(`DELETE FROM host_sessions WHERE id = ?`).run(sessionId);
    return null;
  }
  return row;
}

export function hostCookieOptions(expires: Date) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/',
    expires,
  };
}
