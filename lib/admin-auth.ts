import { timingSafeEqual } from 'node:crypto';

export function adminCredentialsConfigured() {
  return Boolean(process.env.ADMIN_USER?.trim() && process.env.ADMIN_PASSWORD);
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) {
    timingSafeEqual(left, left);
    return false;
  }
  return timingSafeEqual(left, right);
}

export function verifyAdminBasicHeader(header: string | null) {
  const user = process.env.ADMIN_USER?.trim() ?? '';
  const password = process.env.ADMIN_PASSWORD ?? '';
  if (!user || !password) return false;
  if (!header || !header.startsWith('Basic ')) return false;
  let decoded = '';
  try {
    decoded = Buffer.from(header.slice(6), 'base64').toString('utf8');
  } catch {
    return false;
  }
  const split = decoded.indexOf(':');
  if (split < 0) return false;
  const givenUser = decoded.slice(0, split);
  const givenPassword = decoded.slice(split + 1);
  return safeEqual(givenUser, user) && safeEqual(givenPassword, password);
}
