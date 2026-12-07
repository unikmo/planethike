'use client';

export type AnalyticsParams = Record<string, string | number | boolean | null | undefined>;
export type Consent = 'granted' | 'denied' | null;
const STORAGE_KEY = 'planethike_analytics_consent';
let pageConsent: Consent = null;

export function getAnalyticsConsent(): Consent {
  if (typeof window === 'undefined') return null;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'granted' || saved === 'denied') return saved;
  } catch {
    // When storage is blocked, the current page can still dismiss the banner.
  }
  return pageConsent;
}

export function saveAnalyticsConsent(value: Exclude<Consent, null>) {
  pageConsent = value;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // Do not turn a storage failure into a blocked registration.
  }
}

export function trackEvent(name: string, params: AnalyticsParams = {}) {
  if (typeof window === 'undefined' || getAnalyticsConsent() !== 'granted') return;
  const gtag = (window as Window & { gtag?: (...args: unknown[]) => void }).gtag;
  if (typeof gtag === 'function') gtag('event', name, params);
}
