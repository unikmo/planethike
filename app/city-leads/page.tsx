import type { Metadata } from 'next';
import { ArrowLeft, ArrowRight, FileText } from 'lucide-react';
import MobileMenu from '../MobileMenu';
import styles from './hostOverview.module.css';

export const metadata: Metadata = {
  title: 'Lead The Chaos Walk in your city | PlanetHike',
  description: 'Bring the free, 10,000-step Chaos Walk to your city on Sunday, 17 October 2027. Apply to lead or read the Host Partner Brief.',
  alternates: { canonical: '/city-leads' },
};

const partnerBrief = '/briefs/planethike-host-partner-brief-en.pdf';

function LeadActions() {
  return (
    <div className={styles.actions}>
      <a className={styles.apply} href="/city-leads/apply">
        Apply to lead your city <ArrowRight size={18} aria-hidden="true" />
      </a>
      <a className={styles.brief} href={partnerBrief}>
        <FileText size={18} aria-hidden="true" /> Host Partner Brief <span>(PDF)</span>
      </a>
    </div>
  );
}

export default function CityLeadsPage() {
  return (
    <main className={styles.page}>
      <header className={`subHeader ${styles.header}`}>
        <a className="brand" href="/">PLANET<span>HIKE</span></a>
        <a className={`textLink dark ${styles.back}`} href="/"><ArrowLeft size={15} aria-hidden="true" /> Back to Chaos Walk</a>
        <MobileMenu />
      </header>

      <section className={styles.hero} aria-labelledby="city-leads-title">
        <div className={styles.container}>
          <p className={styles.date}>Sunday, 17 October 2027</p>
          <h1 id="city-leads-title" className={styles.title}>Bring The Chaos Walk to your city.</h1>
          <p className={styles.intro}>
            Two shoes that don’t match. 10,000 steps. A free community walk to raise
            awareness of cleft lip and palate. Lead it yourself or team up with a local organisation.
          </p>
          <LeadActions />
        </div>
      </section>

      <section className={`${styles.container} ${styles.feature}`} aria-labelledby="city-leads-feature">
        <div className={styles.featureCopy}>
          <h2 id="city-leads-feature">See how your organization will be featured</h2>
          <p>Co-host partners get their own city page, with their name, logo and contact promoted as the local co-host.</p>
          <a className={styles.featureCta} href="/city-leads/example">
            View the sample partner page <ArrowRight size={18} aria-hidden="true" />
          </a>
        </div>
        <a className={styles.preview} href="/city-leads/example" aria-label="Open the sample Douala partner page">
          <span className={styles.previewBadge}>Confirmed — 17 Oct 2027</span>
          <strong>Douala</strong>
          <span className={styles.previewHost}>PlanetHike Douala 2027 — Organized by Wakapipo</span>
          <img className={styles.previewLogo} src="/visuals/sample/wakapipo-logo.svg" alt="" />
          <img className={styles.previewPhoto} src="/visuals/sample/douala-bonanjo.webp" alt="" />
        </a>
      </section>

      <section className={`${styles.container} ${styles.details}`} aria-label="What hosts and PlanetHike do">
        <article>
          <h2>What you do</h2>
          <p>Pick a route, like a loop through a city park or along the waterfront. Build a local crew and plan for permits, insurance, safety and accessibility.</p>
        </article>
        <article>
          <h2>What PlanetHike provides</h2>
          <p>Campaign materials, signage templates, a city page, online pre-registration and help recruiting local volunteers.</p>
        </article>
        <article>
          <h2>Where donations go</h2>
          <p>Joining the walk is free. If people wish to give, they donate directly to the local cleft organisation chosen by the host. PlanetHike doesn’t collect those donations.</p>
        </article>
      </section>

      <section className={`${styles.container} ${styles.next}`} aria-labelledby="city-leads-next">
        <h2 id="city-leads-next">Ready to lead?</h2>
        <p>Tell us about your city. We’ll talk through the plan together before anything is announced.</p>
        <LeadActions />
      </section>
    </main>
  );
}
