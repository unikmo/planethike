import { redirect } from 'next/navigation';
import { getCity, getPendingDraft } from '../../../lib/cities';
import { hostSessionFromCookies } from '../../../lib/request-auth';
import { isSafeSlug } from '../../../lib/sanitize';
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
        <p className={styles.lead}>This portal is token-authenticated. Use the magic link issued by PlanetHike Super Admin.</p>
      </main>
    );
  }
  const city = getCity(slug)!;
  const draft = getPendingDraft(slug);
  return (
    <main className={styles.page}>
      <p>CITY HOST · {city.name.toUpperCase()}</p>
      <h1>Edit {city.name}</h1>
      <p className={styles.lead}>You can edit only this city’s organisation details, route information, photos and FAQ answers. City status, branding and shop links stay with Super Admin.</p>
      <section className={styles.card}>
        <HostEditor city={city} draft={draft} />
      </section>
    </main>
  );
}
