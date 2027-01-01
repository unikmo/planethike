const HTML_TAG = /<\/?[a-zA-Z][^>]*>/g;
const EVENT_HANDLER = /\bon[a-z]+\s*=/gi;
const JS_PROTOCOL = /javascript\s*:/gi;
const DATA_PROTOCOL = /data\s*:/gi;

export function sanitizePlainText(value: unknown, maxLength: number) {
  let text = String(value ?? '');
  text = text.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');
  text = text.replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '');
  text = text.replace(HTML_TAG, '');
  text = text.replace(EVENT_HANDLER, '');
  text = text.replace(JS_PROTOCOL, '');
  text = text.replace(DATA_PROTOCOL, '');
  text = text.replace(/[<>]/g, '');
  text = text.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  return text.trim().slice(0, maxLength);
}

export function sanitizeHttpsUrl(value: unknown, maxLength = 500) {
  const text = sanitizePlainText(value, maxLength);
  if (!text) return '';
  try {
    const url = new URL(text);
    if (url.protocol !== 'https:') return '';
    if (url.username || url.password) return '';
    return url.toString();
  } catch {
    return '';
  }
}

export function sanitizeWhatsAppUrl(value: unknown, maxLength = 500) {
  const href = sanitizeHttpsUrl(value, maxLength);
  if (!href) return '';
  try {
    const url = new URL(href);
    if (url.hostname !== 'wa.me' && url.hostname !== 'chat.whatsapp.com') return '';
    if (!url.pathname || url.pathname === '/') return '';
    return url.toString();
  } catch {
    return '';
  }
}

export function isSafeSlug(slug: string) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 80;
}
