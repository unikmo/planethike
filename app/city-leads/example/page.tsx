import type { Metadata } from 'next';
import CityPageView from '../../cities/CityPageView';
import styles from '../../cities/city.module.css';
import { SAMPLE_CITY } from './sampleCity';

export const metadata: Metadata = {
  title: 'Sample partner page — Douala | PlanetHike',
  description: 'See how PlanetHike promotes a local co-host organisation on a city page. Wakapipo is a fictional example.',
  robots: { index: false, follow: true },
};

export default function SamplePartnerPage() {
  return (
    <CityPageView
      city={SAMPLE_CITY}
      formPreview
      formNote="Example form — on a live city page participants pre-register here for free."
      banner={(
        <aside className={styles.sampleBanner} role="note">
          <div className={styles.sampleBannerInner}>
            <p className={styles.sampleBannerKicker}>Sample partner page</p>
            <p className={styles.sampleBannerText}>
              Sample partner page — this is how PlanetHike promotes your organization as the local co-host. Wakapipo is a fictional example.
            </p>
            <div className={styles.sampleBannerActions}>
              <a className={styles.sampleBannerCta} href="/city-leads">Back to the city lead application</a>
              <a className={styles.sampleBannerLink} href="/city-leads/apply">Apply to lead your city</a>
            </div>
          </div>
        </aside>
      )}
    />
  );
}
