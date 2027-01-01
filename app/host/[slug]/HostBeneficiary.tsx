'use client';

import { FormEvent, useState } from 'react';
import styles from '../host.module.css';

type Beneficiary = {
  org_name: string;
  website_url: string;
  donation_url: string;
  status: 'pending' | 'verified' | 'rejected';
};

export default function HostBeneficiary({ slug, beneficiary }: { slug: string; beneficiary: Beneficiary | null }) {
  const locked = beneficiary?.status === 'verified';
  const pending = beneficiary?.status === 'pending';
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/host/${slug}/beneficiary`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        org_name: form.get('org_name'),
        website_url: form.get('website_url'),
        donation_url: form.get('donation_url'),
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(data.error || 'Could not submit beneficiary.');
      return;
    }
    setMessage('Pending PlanetHike Verification');
    window.location.reload();
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      {locked && <p className={styles.lockBadge}>Verified & Locked</p>}
      {pending && <p className={styles.note}>Pending PlanetHike Verification</p>}
      {beneficiary?.status === 'rejected' && <p className={styles.error}>Rejected. Submit once more.</p>}
      <label>Organisation name
        <input name="org_name" defaultValue={beneficiary?.org_name ?? ''} maxLength={160} readOnly={locked || pending} required />
      </label>
      <label>Official website
        <input name="website_url" defaultValue={beneficiary?.website_url ?? ''} maxLength={500} placeholder="https://" readOnly={locked || pending} required />
      </label>
      <label>Direct donation URL
        <input name="donation_url" defaultValue={beneficiary?.donation_url ?? ''} maxLength={500} placeholder="https://" readOnly={locked || pending} required />
      </label>
      {!locked && !pending && <button type="submit">Submit beneficiary</button>}
      {message && <p className={styles.ok} role="status">{message}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
    </form>
  );
}
