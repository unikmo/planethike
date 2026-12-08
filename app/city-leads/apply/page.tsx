import type { Metadata } from 'next';
import CityLeadApplicationForm from '../../CityLeadApplicationForm';
import styles from '../cityLeads.module.css';

export const metadata: Metadata = {
  title: 'Apply to Become a City Lead | PlanetHike',
  description: 'Apply to bring The Chaos Walk to your city on Sunday, 17 October 2027.',
  alternates: { canonical: '/city-leads/apply' },
  robots: { index: false, follow: true },
};

export default function CityLeadApplyPage() {
  return (
    <main className={styles.application}>
      <header className={styles.header}>
        <a className="brand" href="/">PLANET<span>HIKE</span></a>
        <a className={styles.back} href="/city-leads">Back to City Leads</a>
      </header>

      <section className={styles.content} aria-labelledby="city-lead-application">
        <h1 id="city-lead-application">Apply to lead your city</h1>
        <CityLeadApplicationForm />

        <section className={styles.help} aria-labelledby="city-lead-next-steps">
          <h2 id="city-lead-next-steps">What happens next?</h2>
          <p>We’ll review your application and get in touch to talk through your local plan. We won’t announce your city until the plan is agreed.</p>
          <p>The Chaos Walk is on <time dateTime="2027-10-17">Sunday, 17 October 2027</time>. You don’t need to be a professional event organiser.</p>
          <p>Representing a school, charity, community group or cleft organisation? <a href="/become-a-partner">Explore hosting or co-hosting as a local partner</a>.</p>
        </section>
      </section>
    </main>
  );
}
