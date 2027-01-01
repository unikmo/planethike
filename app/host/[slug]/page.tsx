import { redirect } from 'next/navigation';
import { getCityBeneficiary } from '../../../lib/beneficiaries';
import { getCity, getPendingDraft } from '../../../lib/cities';
import { hostSessionFromCookies } from '../../../lib/request-auth';
import { cityRoster } from '../../../lib/roster';
import { isSafeSlug } from '../../../lib/sanitize';
import HostBeneficiary from './HostBeneficiary';
import HostEditor from './HostEditor';
import styles from '../host.module.css';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function HostPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  if (!isSafeSlug(slug) || !getCity(slug)) {
    return <main className={styles.page}><h1>Host portal unavailable</h1></main>;
  }
  if (query.token) {
    redirect(`/api/host/${slug}/login?token=${encodeURIComponent(query.token)}`);
  }
  const session = await hostSessionFromCookies(slug);
  if (!session) {
    return (
      <main className={styles.page}>
        <h1>City Host portal</h1>
        <p className={styles.lead}>Use the private magic link issued by PlanetHike Super Admin.</p>
      </main>
    );
  }
  const city = getCity(slug)!;
  const draft = getPendingDraft(slug);
  const beneficiary = getCityBeneficiary(slug);
  const roster = cityRoster(slug);
  return (
    <main className={styles.page}>
      <p>CITY HOST · {city.name.toUpperCase()}</p>
      <h1>Edit {city.name}</h1>
      <p className={styles.lead}>WhatsApp, route, local FAQ, photos. Status, branding, and shop stay with Super Admin.</p>
      <section className={styles.card}>
        <HostEditor city={city} draft={draft} />
      </section>
      <section className={styles.card}>
        <h2>Local Cleft Beneficiary</h2>
        <HostBeneficiary slug={slug} beneficiary={beneficiary} />
      </section>
      <section className={styles.card}>
        <h2>Participant roster</h2>
        <p className={styles.lead}>First names and roles only. Emails stay private.</p>
        <p><strong>Total headcount {roster.total_headcount}</strong> · Walk {roster.counts.Walk} · Group {roster.counts.Group} · Volunteer {roster.counts.Volunteer}</p>
        {roster.participants.length === 0 ? <p>No verified registrants yet.</p> : (
          <ul className={styles.roster}>
            {roster.participants.map((row, index) => (
              <li key={`${row.first_name}-${row.role}-${index}`}>{row.first_name} · {row.role}</li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
