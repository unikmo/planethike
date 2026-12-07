import type { Metadata } from 'next';
import MobileMenu from '../MobileMenu';
import PreregisterForm from '../PreregisterForm';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: 'Pre-register for The Chaos Walk | PlanetHike',
  description: 'Choose your city and pre-register free for The Chaos Walk on Sunday, 17 October 2027.',
  alternates: { canonical: '/join' },
  openGraph: { url: '/join', title: 'Pre-register for The Chaos Walk | PlanetHike' },
};

export default function Page() {
  return (
    <main className={`seoPage ${styles.page}`}>
      <header className="seoHeader">
        <a className="brand" href="/" aria-label="PlanetHike home">PLANET<span>HIKE</span></a>
        <nav aria-label="Primary navigation">
          <a href="/the-chaos-walk">The Walk</a><a href="/cities">Cities</a>
          <a href="/city-leads">City Leads</a><a href="/shop">Chaos Fan</a>
        </nav>
        <a className="seoHeaderCta" href="/cities">Explore cities</a>
        <MobileMenu />
      </header>
      <section className={styles.registration} aria-labelledby="registration-title">
        <div className={styles.intro}>
          <p className="seoEyebrow">SUNDAY, 17 OCTOBER 2027</p>
          <h1 id="registration-title">Pre-register for The Chaos Walk</h1>
          <p>Two different shoes. Free to join.</p>
        </div>
        <div className={styles.formCard}><PreregisterForm /></div>
      </section>
      <footer className={styles.footer}><a href="/faq">FAQ</a><a href="/privacy">Privacy</a><a href="/contact">Contact</a></footer>
    </main>
  );
}
