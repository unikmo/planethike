'use client';

import Script from 'next/script';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getAnalyticsConsent, saveAnalyticsConsent, type Consent } from './analytics';
import styles from './AnalyticsConsent.module.css';

export default function AnalyticsConsent() {
  const [measurementId, setMeasurementId] = useState(process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? null);
  const [consent, setConsent] = useState<Consent>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const current = getAnalyticsConsent();
    setConsent(current);
    setReady(true);
    // The deployed Worker receives the ID at runtime, but the client bundle
    // may not have had it at build time. Do not fetch any optional analytics
    // script until explicit consent; this same-origin endpoint only returns
    // the public configuration, never any cookie or account details.
    if (measurementId || current === 'denied') return;
    const controller = new AbortController();
    fetch('/api/cookie-preferences', { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((config) => {
        if (typeof config?.measurementId === 'string' && /^G-[A-Z0-9]{6,20}$/.test(config.measurementId)) {
          setMeasurementId(config.measurementId);
        }
      })
      .catch(() => { /* An unavailable config keeps optional analytics off. */ });
    return () => controller.abort();
  }, [measurementId]);

  if (!measurementId || !ready) return null;

  function choose(value: Exclude<Consent, null>) {
    setConsent(value);
    saveAnalyticsConsent(value);
  }

  return (
    <>
      {consent === 'granted' && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`} strategy="afterInteractive" />
          <Script id="planethike-ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config',${JSON.stringify(measurementId)},{anonymize_ip:true});`}
          </Script>
        </>
      )}

      {consent === null && (
        <aside
          className={styles.banner}
          aria-label="Cookie and privacy preferences"
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.stopPropagation();
              choose('denied');
            }
          }}
        >
          <button type="button" className={styles.close} aria-label="Close and reject optional cookies" onClick={() => choose('denied')}><X size={21} aria-hidden="true" /></button>
          <p>Optional cookies help us understand site use. Rejecting them won’t limit the site. <a href="/privacy">Privacy &amp; Cookie Policy</a>.</p>
          <div className={styles.actions}>
            <button type="button" onClick={() => choose('denied')}>Reject optional cookies</button>
            <button type="button" onClick={() => choose('granted')}>Accept optional cookies</button>
          </div>
        </aside>
      )}
    </>
  );
}
