import type { Metadata } from 'next';
import CityPageView from '../../cities/CityPageView';
import styles from '../../cities/city.module.css';
import { SAMPLE_CITY } from './sampleCity';

export const metadata: Metadata = {
  title: 'Sample partner preview — Douala | PlanetHike',
  description: 'Fictional example of a PlanetHike city page with a local co-host.',
  robots: { index: false, follow: true },
};

export default function SamplePartnerPage() {
  return (
    <CityPageView
      city={SAMPLE_CITY}
      variant="sample"
      formPreview
      formNote="Live pages accept free registrations."
      banner={(
        <aside className={styles.sampleBar} role="note">
          <p>SAMPLE PARTNER PREVIEW (FICTIONAL EXAMPLE)</p>
          <a href="/city-leads">← Back to application</a>
        </aside>
      )}
    />
  );
}
