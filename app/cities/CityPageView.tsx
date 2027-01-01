import type { ReactNode } from 'react';
import MobileMenu from '../MobileMenu';
import PreregisterForm from '../PreregisterForm';
import styles from './city.module.css';

export type CityPageFaqItem = {
  question: string;
  answer: string;
};

export type CityPageContent = {
  slug: string;
  name: string;
  countryCode: string;
  statusLabel: string;
  orgName: string | null;
  orgLogoPath: string | null;
  hostContact: string | null;
  whatsappUrl: string | null;
  meetingPoint: string | null;
  routeDetails: string | null;
  cleftPartnerName: string | null;
  cleftDonationUrl: string | null;
  beneficiaryVerified?: boolean;
  photos: string[];
  photoAlts?: string[];
  faq: CityPageFaqItem[];
};

function WhatsAppButton({ href }: { href: string }) {
  return (
    <a className={styles.whatsappBtn} href={href} target="_blank" rel="noopener noreferrer">
      Contact Host on WhatsApp →
    </a>
  );
}

export default function CityPageView({
  city,
  banner,
  formPreview = false,
  formNote,
  variant = 'live',
}: {
  city: CityPageContent;
  banner?: ReactNode;
  formPreview?: boolean;
  formNote?: string;
  variant?: 'live' | 'sample';
}) {
  const sample = variant === 'sample';
  const showHostBlock = Boolean(city.orgName) && !sample;

  return (
    <main className={styles.page}>
      <header className="seoHeader">
        <a className="brand" href="/">PLANET<span>HIKE</span></a>
        <nav>
          <a href="/the-chaos-walk">The Walk</a>
          <a href="/cities">Cities</a>
          <a href="/city-leads">City Leads</a>
          <a href="/shop">Chaos Fan</a>
        </nav>
        <a className="seoHeaderCta" href="/join">Pre-register free</a>
        <MobileMenu />
      </header>
      {banner}
      <div className={styles.wrap}>
        {sample ? (
          <div className={styles.sampleHero}>
            <div className={styles.sampleHeroCopy}>
              <span className={styles.badge}>CONFIRMED · SUN, 17 OCT 2027</span>
              <h1>{city.name}</h1>
              <p className={styles.sampleSubline}>The Chaos Walk · 10,000 steps · Free entry</p>
            </div>
            {city.orgName && (
              <aside className={styles.cohostCard}>
                <p className={styles.cohostLabel}>LOCAL CO-HOST</p>
                {city.orgLogoPath && (
                  <img className={styles.cohostLogo} src={city.orgLogoPath} alt="Co-host logo" />
                )}
                <p className={styles.cohostName}>Organized by Wakapipo</p>
                {city.whatsappUrl && <WhatsAppButton href={city.whatsappUrl} />}
                <p className={styles.cohostNote}>City Hosts manage local route & FAQ details and see registrant first names & headcounts (emails remain private).</p>
              </aside>
            )}
          </div>
        ) : (
          <>
            <span className={styles.badge}>{city.statusLabel}</span>
            <h1>{city.name}</h1>
            <p className={styles.lead}>The Chaos Walk · Sunday, 17 October 2027 · 10,000 steps · free pre-registration.</p>
          </>
        )}

        {showHostBlock && (
          <section className={styles.block}>
            <h2>Organized by {city.orgName}</h2>
            {city.orgLogoPath && <img className={styles.logo} src={city.orgLogoPath} alt={`${city.orgName} logo`} />}
            {city.whatsappUrl ? (
              <WhatsAppButton href={city.whatsappUrl} />
            ) : city.hostContact ? (
              <p>Host contact for local participant questions: {city.hostContact}</p>
            ) : null}
          </section>
        )}

        <section className={styles.block}>
          <h2>Route and meeting point</h2>
          <p>{city.meetingPoint || 'The meeting point will be published when this city is ready.'}</p>
          <p>{city.routeDetails || 'Route details will be published with the confirmed local walk.'}</p>
        </section>

        <section className={styles.block}>
          <h2>{sample ? 'Beneficiary' : 'Local Cleft Awareness Partner'}</h2>
          {city.cleftPartnerName ? (
            <>
              {city.beneficiaryVerified && (
                <p className={styles.lockBadge}>VERIFIED & LOCKED BY PLANETHIKE</p>
              )}
              <p>{city.cleftPartnerName}</p>
              {city.cleftDonationUrl && (
                <p>
                  <a className={styles.donateBtn} href={city.cleftDonationUrl} target="_blank" rel="noopener noreferrer">Donate →</a>
                </p>
              )}
              <p>PlanetHike never collects donations.</p>
            </>
          ) : (
            <p>A local cleft awareness partner will be named when this city is ready. PlanetHike never collects donations.</p>
          )}
        </section>

        {city.photos.length > 0 && (
          <section className={styles.block}>
            <h2>City photos</h2>
            <div className={styles.photos}>
              {city.photos.map((src, index) => (
                <img
                  key={src}
                  src={src}
                  alt={city.photoAlts?.[index] || `${city.name} Chaos Walk`}
                />
              ))}
            </div>
          </section>
        )}

        {city.faq.length > 0 && (
          <section className={`${styles.block} ${styles.faq}`}>
            <h2>City FAQ</h2>
            {city.faq.map((item) => (
              <details key={item.question}>
                <summary>{item.question}</summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </section>
        )}

        <section className={styles.block}>
          <h2>{sample ? 'Example sign-up' : 'Pre-register free'}</h2>
          {formNote && <p className={styles.formNote}>{formNote}</p>}
          <PreregisterForm
            lockedCity={{ slug: city.slug, name: city.name, countryCode: city.countryCode }}
            preview={formPreview}
          />
        </section>
      </div>
    </main>
  );
}
