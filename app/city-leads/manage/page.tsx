import type { Metadata } from 'next';
import styles from '../../host/host.module.css';

export const metadata: Metadata = {
  title: 'City Host access | PlanetHike',
  robots: { index: false, follow: false, nocache: true, noarchive: true },
};

export default function CityLeadsManagePage() {
  return (
    <main className={styles.page}>
      <h1>City Host access</h1>
      <p className={styles.lead}>Confirmed City Hosts use the private magic link issued by PlanetHike Super Admin.</p>
    </main>
  );
}
