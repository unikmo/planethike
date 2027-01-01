'use client';

import { FormEvent, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import styles from './PreregisterForm.module.css';
import { participationCountries } from './locations';
import { trackEvent } from './analytics';

const OTHER_CITY = 'City not yet listed';

function citySearchKey(value: string) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase('en');
}

export default function PreregisterForm({
  lockedCity,
  preview = false,
}: {
  lockedCity?: { slug: string; name: string; countryCode: string };
  preview?: boolean;
} = {}) {
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [countryCode, setCountryCode] = useState(lockedCity?.countryCode ?? '');
  const [citySelection, setCitySelection] = useState(lockedCity?.name ?? '');
  const [cityQuery, setCityQuery] = useState('');
  const [submittedInterest, setSubmittedInterest] = useState('walker');
  const [fanAlertRequested, setFanAlertRequested] = useState(false);
  const [confirmationEmailSent, setConfirmationEmailSent] = useState(false);
  const started = useRef(false);

  const selectedCountry = useMemo(
    () => participationCountries.find((country) => country.code === countryCode),
    [countryCode],
  );

  const matchingCities = useMemo(() => {
    const query = citySearchKey(cityQuery.trim());
    return (selectedCountry?.cities ?? []).filter((city) =>
      city !== OTHER_CITY && (!query || citySearchKey(city).includes(query)),
    );
  }, [selectedCountry, cityQuery]);

  const cityOptions = citySelection && citySelection !== OTHER_CITY && !matchingCities.includes(citySelection)
    ? [citySelection, ...matchingCities]
    : matchingCities;

  function markStarted() {
    if (preview || started.current) return;
    started.current = true;
    trackEvent('preregister_start');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (preview) return;
    const formElement = event.currentTarget;
    setStatus('loading');
    setMessage('');

    const form = new FormData(formElement);
    const payload = Object.fromEntries(form.entries()) as Record<string, FormDataEntryValue>;
    if (lockedCity) {
      payload.city_slug = lockedCity.slug;
      payload.country_code = lockedCity.countryCode;
      payload.city = lockedCity.name;
    }
    const interest = String(payload.interest || 'walker');
    const fanAlert = payload.merchandise_interest === 'on';

    try {
      const response = await fetch('/api/preregister', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Something went wrong.');

      setSubmittedInterest(interest);
      setFanAlertRequested(fanAlert);
      setConfirmationEmailSent(data.confirmation_email === 'sent');
      setStatus('success');
      setMessage('You’re pre-registered for Sunday, 17 October 2027. We’ll email your city details as they are announced.');
      trackEvent('preregister_submit', {
        interest,
        country_code: String(payload.country_code || ''),
        merchandise_interest: fanAlert,
      });
      formElement.reset();
      setCountryCode(lockedCity?.countryCode ?? '');
      setCitySelection(lockedCity?.name ?? '');
      setCityQuery('');
    } catch (error) {
      setStatus('error');
      setMessage(error instanceof Error ? error.message : 'Unable to pre-register right now.');
    }
  }

  if (status === 'success') {
    return (
      <div className={styles.success} role="status">
        <div className={styles.successIcon}><Check size={24} /></div>
        <strong>YOU’RE IN.</strong>
        <p>{message}</p>
        {confirmationEmailSent && <p className={styles.successNote}>Your registration confirmation email has been sent.</p>}
        {fanAlertRequested && <p className={styles.successNote}>You’ll also be first to hear when Chaos Fan Edition 001 goes on sale.</p>}
        <div className={styles.successActions}>
          <a href="/shop">See Chaos Fan Edition 001 <ArrowRight size={16} /></a>
          {submittedInterest === 'host' && <a href="/city-leads/apply">Complete City Lead application <ArrowRight size={16} /></a>}
        </div>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={submit} onFocusCapture={markStarted} data-preview={preview ? 'true' : undefined}>
      <fieldset className={styles.previewFields} disabled={preview}>
      <div className={styles.row}>
        <label>
          <span>First name</span>
          <input name="first_name" autoComplete="given-name" maxLength={80} placeholder="First name" required />
        </label>
        <label>
          <span>Email</span>
          <input name="email" type="email" autoComplete="email" maxLength={254} placeholder="you@email.com" required />
        </label>
      </div>

      {lockedCity ? (
        <div className={styles.row}>
          <label>
            <span>Country</span>
            <input value={selectedCountry?.name ?? lockedCity.countryCode} readOnly />
            <input type="hidden" name="country_code" value={lockedCity.countryCode} />
          </label>
          <label>
            <span>Your city</span>
            <input value={lockedCity.name} readOnly />
            <input type="hidden" name="city" value={lockedCity.name} />
            <input type="hidden" name="city_slug" value={lockedCity.slug} />
          </label>
        </div>
      ) : (
      <div className={styles.row}>
        <label>
          <span>Country</span>
          <select
            name="country_code"
            value={countryCode}
            onChange={(event) => {
              setCountryCode(event.target.value);
              setCitySelection('');
              setCityQuery('');
            }}
            required
          >
            <option value="" disabled>Select country</option>
            {participationCountries.map((country) => (
              <option key={country.code} value={country.code}>{country.name}</option>
            ))}
          </select>
        </label>
        <div className={styles.cityControls}>
          <label>
            <span>Your city</span>
            <select
              id="preregister-city"
              name="city"
              value={citySelection}
              onChange={(event) => setCitySelection(event.target.value)}
              disabled={!selectedCountry}
              required
            >
              <option value="" disabled>{selectedCountry ? 'Select city' : 'Choose country first'}</option>
              {cityOptions.map((city) => <option key={city} value={city}>{city}</option>)}
              {selectedCountry && <option value={OTHER_CITY}>{OTHER_CITY}</option>}
            </select>
          </label>
          {selectedCountry && selectedCountry.cities.length > 10 && (
            <div className={styles.citySearch}>
              <input
                type="search"
                aria-label="Filter cities"
                aria-controls="preregister-city"
                placeholder="Filter cities"
                value={cityQuery}
                onChange={(event) => setCityQuery(event.target.value)}
                onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }}
                maxLength={70}
              />
              <span className={styles.screenReaderStatus} role="status">{matchingCities.length} matching cities. You can always add another city.</span>
            </div>
          )}
        </div>
      </div>
      )}

      {citySelection === OTHER_CITY && (
        <label>
          <span>Tell us your city</span>
          <input
            name="custom_city"
            autoComplete="address-level2"
            maxLength={80}
            placeholder="Enter your city"
            required
          />
        </label>
      )}

      <label>
        <span>I want to</span>
        <select name="interest" defaultValue="walker">
          <option value="walker">Walk</option>
          <option value="team">Bring a group</option>
          <option value="volunteer">Volunteer</option>
          <option value="host">Lead my city</option>
        </select>
      </label>

      <fieldset className={styles.choiceGroup} id="fan-updates">
        <legend>Preferences</legend>
        <label className={styles.checkboxLabel}>
          <input name="privacy_accepted" type="checkbox" required />
          <span>I’ve read the <a href="/privacy">privacy notice</a> and agree to the processing needed for my pre-registration.</span>
        </label>
        <label className={styles.checkboxLabel}>
          <input name="merchandise_interest" type="checkbox" />
          <span>Email me when Chaos Fan orders open (optional).</span>
        </label>
        <label className={styles.checkboxLabel}>
          <input name="marketing_consent" type="checkbox" />
          <span>Email me occasional PlanetHike updates (optional; unsubscribe anytime).</span>
        </label>
      </fieldset>

      <input className={styles.honeypot} name="company" tabIndex={-1} autoComplete="off" aria-hidden="true" />

      <button className={styles.submit} type="submit" disabled={preview || status === 'loading'}>
        {status === 'loading' ? 'Registering…' : 'Count me in — free'}
        {status !== 'loading' && <ArrowRight size={18} />}
      </button>

      <p className={styles.microcopy}>
        No purchase needed. This is not a ticket. We’ll email local details when confirmed.
      </p>
      {status === 'error' && <p className={styles.error} role="alert">{message}</p>}
      </fieldset>
    </form>
  );
}
