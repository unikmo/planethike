import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import MobileMenu from '../../MobileMenu';
import PreregisterForm from '../../PreregisterForm';
import { cityHasHostBlock, getPublishedCity, publishedFaq, statusLabel } from '../../../lib/cities';
import styles from '../city.module.css';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const city = getPublishedCity(slug);
  if (!city) return { title: 'City not found | PlanetHike', robots: { index: false, follow: false } };
  return {
    title: `The Chaos Walk in ${city.name} | PlanetHike`,
    description: `Pre-register free for The Chaos Walk in ${city.name} on Sunday, 17 October 2027.`,
    alternates: { canonical: `/cities/${city.slug}` },
    robots: { index: true, follow: true },
  };
}

export default async function CityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const city = getPublishedCity(slug);
  if (!city) notFound();
  const faq = publishedFaq(city);
  const photos = [city.photo1_path, city.photo2_path].filter(Boolean) as string[];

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
      <div className={styles.wrap}>
        <span className={styles.badge}>{statusLabel(city.status)}</span>
        <h1>{city.name}</h1>
        <p className={styles.lead}>The Chaos Walk · Sunday, 17 October 2027 · 10,000 steps · free pre-registration.</p>

        {cityHasHostBlock(city) && (
          <section className={styles.block}>
            <h2>PlanetHike {city.name} 2027 — Organized by {city.org_name}</h2>
            {city.org_logo_path && <img className={styles.logo} src={city.org_logo_path} alt={`${city.org_name} logo`} />}
            {city.host_contact && <p>Host contact for local participant questions: {city.host_contact}</p>}
          </section>
        )}

        <section className={styles.block}>
          <h2>10,000-step route and meeting point</h2>
          <p>{city.meeting_point || 'The meeting point will be published when this city is ready.'}</p>
          <p>{city.route_details || 'Route details will be published with the confirmed local walk.'}</p>
        </section>

        <section className={styles.block}>
          <h2>Local Cleft Awareness Partner</h2>
          {city.cleft_partner_name ? (
            <>
              <p>{city.cleft_partner_name}</p>
              {city.cleft_donation_url && (
                <p>
                  Donate directly to the local organisation:{' '}
                  <a href={city.cleft_donation_url} rel="noopener noreferrer">{city.cleft_donation_url}</a>
                </p>
              )}
              <p>PlanetHike never collects participant donations.</p>
            </>
          ) : (
            <p>A local cleft awareness partner will be named when this city is ready. PlanetHike never collects participant donations.</p>
          )}
        </section>

        {photos.length > 0 && (
          <section className={styles.block}>
            <h2>City photos</h2>
            <div className={styles.photos}>
              {photos.map((src) => <img key={src} src={src} alt={`${city.name} Chaos Walk`} />)}
            </div>
          </section>
        )}

        {faq.length > 0 && (
          <section className={`${styles.block} ${styles.faq}`}>
            <h2>City FAQ</h2>
            {faq.map((item) => (
              <details key={item.question}>
                <summary>{item.question}</summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </section>
        )}

        <section className={styles.block}>
          <h2>Pre-register free for {city.name}</h2>
          <PreregisterForm lockedCity={{ slug: city.slug, name: city.name, countryCode: city.country_code }} />
        </section>
      </div>
    </main>
  );
}
