'use client';

import { FormEvent, useMemo, useState } from 'react';
import styles from './admin.module.css';

type City = {
  slug: string;
  name: string;
  country: string;
  country_code: string;
  status: 'interest_open' | 'confirmed';
  cleft_partner_name: string | null;
  cleft_donation_url: string | null;
};

type Draft = {
  id: number;
  city_slug: string;
  city_name: string;
  org_name: string | null;
  host_contact: string | null;
  meeting_point: string | null;
  route_details: string | null;
  submitted_at: string;
};

type Beneficiary = {
  city_slug: string;
  city_name: string;
  org_name: string;
  website_url: string;
  donation_url: string;
  submitted_at: string;
};

type VerifiedPreregistration = {
  id: number;
  first_name: string;
  email: string;
  city: string;
  country: string;
  interest: string;
  email_verified_at: string;
};

type VerifiedCityLead = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  city: string;
  country: string;
  email_verified_at: string;
};

type MailOutboxSummary = {
  pending: number;
  failed: number;
  failures: Array<{ kind: string; code: string }>;
};

export default function AdminConsole({
  cities,
  drafts,
  beneficiaries,
  verifiedPreregistrationCount,
  verifiedCityLeadCount,
  preregistrations,
  cityLeads,
  mailOutbox,
}: {
  cities: City[];
  drafts: Draft[];
  beneficiaries: Beneficiary[];
  verifiedPreregistrationCount: number;
  verifiedCityLeadCount: number;
  preregistrations: VerifiedPreregistration[];
  cityLeads: VerifiedCityLead[];
  mailOutbox: MailOutboxSummary;
}) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [issued, setIssued] = useState<{ slug: string; token: string; magic_link: string } | null>(null);
  const cityMap = useMemo(() => cities, [cities]);

  async function send(url: string, method: string, body?: unknown) {
    setError('');
    setMessage('');
    const response = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'include',
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Request failed.');
    return data;
  }

  async function createCity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      await send('/api/admin/cities', 'POST', Object.fromEntries(form.entries()));
      setMessage('City created.');
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create city.');
    }
  }

  async function updateCity(slug: string, payload: Record<string, unknown>) {
    try {
      await send(`/api/admin/cities/${slug}`, 'PATCH', payload);
      setMessage(`Updated ${slug}.`);
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update city.');
    }
  }

  async function issueToken(slug: string) {
    try {
      const data = await send(`/api/admin/cities/${slug}/token`, 'POST');
      setIssued({ slug, token: data.token, magic_link: data.magic_link });
      setMessage('Magic link issued. Copy it now; the raw token is not stored.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not issue token.');
    }
  }

  async function revokeToken(slug: string) {
    try {
      await send(`/api/admin/cities/${slug}/token`, 'DELETE');
      setIssued(null);
      setMessage(`Revoked host access for ${slug}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not revoke token.');
    }
  }

  async function review(id: number, action: 'approve' | 'reject') {
    try {
      await send(`/api/admin/drafts/${id}/${action}`, 'POST', action === 'reject' ? { note: 'Rejected by admin' } : undefined);
      setMessage(`Draft ${action}d.`);
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not review draft.');
    }
  }

  async function reviewBeneficiary(slug: string, action: 'verify' | 'reject') {
    try {
      await send(`/api/admin/beneficiaries/${slug}/${action}`, 'POST', action === 'reject' ? { note: 'Rejected by admin' } : undefined);
      setMessage(`Beneficiary ${action === 'verify' ? 'verified and locked' : 'rejected'}.`);
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not review beneficiary.');
    }
  }

  return (
    <div className={styles.grid}>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {message && <p className={styles.ok} role="status">{message}</p>}
      {issued && (
        <section className={styles.card}>
          <h2>New host magic link for {issued.slug}</h2>
          <p className={styles.muted}>Shown once. Store only the SHA-256 hash remains in the database.</p>
          <p className={styles.token}>{issued.magic_link}</p>
        </section>
      )}

      <section className={styles.card}>
        <h2>Mail outbox</h2>
        <p>Pending: {mailOutbox.pending} · Failed: {mailOutbox.failed}</p>
        <p className={styles.muted}>Failed rows exhausted delivery attempts. Recent failures show kind and error code only.</p>
        {mailOutbox.failures.length === 0 ? <p>No recent mail failures.</p> : mailOutbox.failures.map((row, index) => (
          <article className={styles.city} key={`${row.kind}-${row.code}-${index}`}>
            <strong>{row.kind}</strong> · {row.code}
          </article>
        ))}
      </section>

      <section className={styles.card}>
        <h2>Create city page</h2>
        <form className={styles.form} onSubmit={createCity}>
          <div className={styles.row}>
            <label>Slug<input name="slug" required placeholder="hamburg" /></label>
            <label>City name<input name="name" required placeholder="Hamburg" /></label>
            <label>Country code<input name="country_code" required maxLength={2} placeholder="DE" /></label>
            <label>Country<input name="country" required placeholder="Germany" /></label>
          </div>
          <button type="submit">Create /cities/&lt;slug&gt;</button>
        </form>
      </section>

      <section className={styles.card}>
        <h2>Verified pre-registrations ({verifiedPreregistrationCount})</h2>
        <p className={styles.muted}>Unverified records are excluded from counts and exports.</p>
        <p><a href="/api/admin/preregistrations?format=csv">Export verified CSV</a></p>
        {preregistrations.length === 0 ? <p>No verified pre-registrations.</p> : preregistrations.map((row) => (
          <article className={styles.city} key={row.id}>
            <strong>{row.first_name}</strong> · {row.email}
            <p className={styles.muted}>{row.city}, {row.country} · {row.interest} · {row.email_verified_at}</p>
          </article>
        ))}
      </section>

      <section className={styles.card}>
        <h2>Verified City Lead applications ({verifiedCityLeadCount})</h2>
        <p className={styles.muted}>Unverified applications are excluded from counts and exports.</p>
        <p><a href="/api/admin/city-leads?format=csv">Export verified CSV</a></p>
        {cityLeads.length === 0 ? <p>No verified City Lead applications.</p> : cityLeads.map((row) => (
          <article className={styles.city} key={row.id}>
            <strong>{row.first_name} {row.last_name}</strong> · {row.email}
            <p className={styles.muted}>{row.city}, {row.country} · {row.email_verified_at}</p>
          </article>
        ))}
      </section>

      <section className={styles.card}>
        <h2>Pending host drafts</h2>
        {drafts.length === 0 ? <p>No pending drafts.</p> : drafts.map((draft) => (
          <article className={styles.city} key={draft.id}>
            <strong>{draft.city_name}</strong> · {draft.submitted_at}
            <p>{draft.org_name || 'No organisation name yet'}</p>
            <p className={styles.muted}>{draft.meeting_point || 'No meeting point'} · {draft.route_details || 'No route details'}</p>
            <div className={styles.actions}>
              <button type="button" onClick={() => review(draft.id, 'approve')}>Approve and publish</button>
              <button type="button" className={styles.secondary} onClick={() => review(draft.id, 'reject')}>Reject</button>
            </div>
          </article>
        ))}
      </section>

      <section className={styles.card}>
        <h2>Pending beneficiaries</h2>
        {beneficiaries.length === 0 ? <p>No pending beneficiaries.</p> : beneficiaries.map((row) => (
          <article className={styles.city} key={row.city_slug}>
            <strong>{row.city_name}</strong> · {row.submitted_at}
            <p>{row.org_name}</p>
            <p className={styles.muted}>{row.website_url} · {row.donation_url}</p>
            <div className={styles.actions}>
              <button type="button" onClick={() => reviewBeneficiary(row.city_slug, 'verify')}>Verify and lock</button>
              <button type="button" className={styles.secondary} onClick={() => reviewBeneficiary(row.city_slug, 'reject')}>Reject</button>
            </div>
          </article>
        ))}
      </section>

      <section className={styles.card}>
        <h2>Cities</h2>
        {cityMap.map((city) => (
          <article className={styles.city} key={city.slug}>
            <div><strong>{city.name}</strong> · /cities/{city.slug}</div>
            <p className={styles.badge}>{city.status === 'confirmed' ? 'Confirmed — 17 Oct 2027' : 'Interest Open'}</p>
            <form className={styles.form} onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              updateCity(city.slug, {
                status: form.get('status'),
                cleft_partner_name: form.get('cleft_partner_name'),
                cleft_donation_url: form.get('cleft_donation_url'),
              });
            }}>
              <div className={styles.row}>
                <label>Status
                  <select name="status" defaultValue={city.status}>
                    <option value="interest_open">Interest Open</option>
                    <option value="confirmed">Confirmed — 17 Oct 2027</option>
                  </select>
                </label>
                <label>Cleft awareness partner
                  <input name="cleft_partner_name" defaultValue={city.cleft_partner_name ?? ''} />
                </label>
                <label>Direct donation URL
                  <input name="cleft_donation_url" defaultValue={city.cleft_donation_url ?? ''} placeholder="https://" />
                </label>
              </div>
              <div className={styles.actions}>
                <button type="submit">Save admin fields</button>
                <button type="button" className={styles.secondary} onClick={() => issueToken(city.slug)}>Issue host magic link</button>
                <button type="button" className={styles.secondary} onClick={() => revokeToken(city.slug)}>Revoke host tokens</button>
                <a href={`/cities/${city.slug}`}>View public page</a>
              </div>
            </form>
          </article>
        ))}
      </section>
    </div>
  );
}
