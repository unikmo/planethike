import type { Metadata } from 'next';
import { consumeVerificationToken } from '../../lib/email-verification';
import styles from './verify.module.css';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export const metadata: Metadata = {
  title: 'Confirm email | PlanetHike',
  robots: { index: false, follow: false, nocache: true, noarchive: true },
};

function copyFor(result: ReturnType<typeof consumeVerificationToken> | { status: 'missing' }) {
  if (result.status === 'verified' && result.kind === 'city_lead') {
    return { title: 'Application confirmed', body: 'We can now review it.' };
  }
  if (result.status === 'verified') {
    return { title: 'Email confirmed', body: 'You are on the first-access list.' };
  }
  if (result.status === 'already_verified' && result.kind === 'city_lead') {
    return { title: 'Already confirmed', body: 'This application is already on file.' };
  }
  if (result.status === 'already_verified') {
    return { title: 'Already confirmed', body: 'This email is already on the list.' };
  }
  if (result.status === 'expired') {
    return { title: 'Link expired', body: 'Submit the form again for a new link.' };
  }
  return { title: 'Link invalid', body: 'Submit the form again for a new link.' };
}

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const result = token ? consumeVerificationToken(token) : { status: 'missing' as const };
  const copy = copyFor(result);

  return (
    <main className={styles.page}>
      <section className={styles.card}>
        <p className={styles.eyebrow}>PLANETHIKE</p>
        <h1>{copy.title}</h1>
        <p>{copy.body}</p>
        <a href="/">Back to home</a>
      </section>
    </main>
  );
}
