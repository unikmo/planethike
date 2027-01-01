'use client';

import { FormEvent, useState } from 'react';
import { GLOBAL_FAQ_ITEMS, LOCAL_FAQ_FIELDS } from '../../../lib/faq';
import styles from '../host.module.css';

type City = {
  slug: string;
  name: string;
  org_name: string | null;
  whatsapp_url: string | null;
  meeting_point: string | null;
  route_details: string | null;
  faq_meeting: string | null;
  faq_route: string | null;
  faq_weather: string | null;
};

type Draft = Partial<City> | null;

export default function HostEditor({ city, draft }: { city: City; draft: Draft }) {
  const source = { ...city, ...draft };
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    const form = new FormData(event.currentTarget);
    const response = await fetch(`/api/host/${city.slug}/draft`, { method: 'POST', body: form, credentials: 'include' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(data.error || 'Could not save draft.');
      return;
    }
    setMessage('Draft saved. It stays private until Super Admin approves it.');
  }

  return (
    <form className={styles.form} onSubmit={submit}>
      <p className={styles.note}>Every save creates a pending draft. The public city page does not change until admin approval.</p>
      <label>Organising entity name<input name="org_name" defaultValue={source.org_name ?? ''} maxLength={160} /></label>
      <label>Organisation logo (.jpg, .png, .webp, max 3MB)<input name="org_logo" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" /></label>
      <label>WhatsApp contact or group URL<input name="whatsapp_url" defaultValue={source.whatsapp_url ?? ''} maxLength={500} placeholder="https://wa.me/..." /></label>
      <label>Meeting point<input name="meeting_point" defaultValue={source.meeting_point ?? ''} maxLength={400} /></label>
      <label>Route description<textarea name="route_details" defaultValue={source.route_details ?? ''} maxLength={2000} /></label>
      <label>City photo 1 (.jpg, .png, .webp, max 3MB)<input name="photo1" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" /></label>
      <label>City photo 2 (.jpg, .png, .webp, max 3MB)<input name="photo2" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" /></label>
      {LOCAL_FAQ_FIELDS.map((item) => (
        <label key={item.key}>{item.question}<textarea name={item.key} defaultValue={(source[item.key] as string | null) ?? ''} maxLength={1200} /></label>
      ))}
      <fieldset className={styles.readonly}>
        <legend>Global FAQ (read-only)</legend>
        {GLOBAL_FAQ_ITEMS.map((item) => (
          <label key={item.key}>{item.question}<textarea value={item.answer} readOnly /></label>
        ))}
      </fieldset>
      <button type="submit">Save pending draft</button>
      {message && <p className={styles.ok} role="status">{message}</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
    </form>
  );
}
