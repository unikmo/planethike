'use client';

import { useMemo, useState } from 'react';
import { cityDirectory, participationCountries } from '../locations';
import styles from './directory.module.css';
import cityStyles from './city.module.css';

const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const countFormat = new Intl.NumberFormat('en');

export type FeaturedCity = {
  slug: string;
  name: string;
  country: string;
  country_code: string;
  status: 'interest_open' | 'confirmed';
};

export default function CityDirectory({ featuredCities }: { featuredCities: FeaturedCity[] }) {
  const [country, setCountry] = useState('DE');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(24);
  const hits = (cityDirectory[country] ?? []).filter(({ name }) => normalize(name).includes(normalize(query.trim())));
  const countryName = participationCountries.find(({ code }) => code === country)?.name ?? '';
  const slugByCountryName = useMemo(() => {
    const map = new Map<string, string>();
    for (const city of featuredCities) {
      map.set(`${city.country_code}:${normalize(city.name)}`, city.slug);
    }
    return map;
  }, [featuredCities]);

  return (
    <>
      <section className={cityStyles.featured} aria-labelledby="city-pages-heading">
        <p className={styles.chip}>CITY PAGES</p>
        <h2 id="city-pages-heading">Open a city page</h2>
        <p>Each published city has its own page. Local details appear only after Super Admin approval.</p>
        <ul className={cityStyles.featuredList}>
          {featuredCities.map((city) => (
            <li key={city.slug}>
              <a href={`/cities/${city.slug}`}>
                <strong>{city.name}</strong>
                <span>{city.status === 'confirmed' ? 'Confirmed — 17 Oct 2027' : 'Interest Open'}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <section className={styles.directory} aria-labelledby="cities-heading">
        <div className={styles.chip}>INTEREST LIST · NOT CONFIRMED WALKS</div>
        <h2 id="cities-heading">Find your city</h2>
        <p>Browse 54 participating countries. Germany lists 100 cities, including all 56 with 150,000 or more residents in the official 2024 count.</p>
        <div className={styles.filters}>
          <label><span>Country</span><select value={country} onChange={(e) => { setCountry(e.target.value); setQuery(''); setShown(24); }}>
            {participationCountries.map(({ code, name }) => <option key={code} value={code}>{name}</option>)}
          </select></label>
          <label><span>Search cities</span><input type="search" value={query} placeholder="Enter a city name" onChange={(e) => { setQuery(e.target.value); setShown(24); }} /></label>
        </div>
        <p className={styles.summary} role="status">{hits.length} {hits.length === 1 ? 'city' : 'cities'} in {countryName}</p>
        {hits.length === 0 ? <p>No match. You can still add any city when you pre-register.</p> :
          <ul className={styles.list}>
            {hits.slice(0, shown).map(({ name, population }) => {
              const slug = slugByCountryName.get(`${country}:${normalize(name)}`);
              return (
                <li key={name}>
                  {slug ? <a className={cityStyles.list} href={`/cities/${slug}`}><strong>{name}</strong></a> : <strong>{name}</strong>}
                  <span>{countFormat.format(population)}{country !== 'DE' && country !== 'SG' ? ' est.' : ''}</span>
                </li>
              );
            })}
          </ul>
        }
        {hits.length > shown && <button className={styles.more} type="button" onClick={() => setShown((amount) => amount + 24)}>Show more cities</button>}
        <p className={styles.sources}>
          Cities are suggestions, not event confirmations. Population sources: <a href="https://www.destatis.de/DE/Themen/Laender-Regionen/Regionales/Gemeindeverzeichnis/Administrativ/05-staedte.html">Destatis</a>, <a href="https://www.geonames.org/export/">GeoNames (estimates)</a> and <a href="https://www.singstat.gov.sg/publication-resources/population-trends-2026">Singapore Department of Statistics</a>.
        </p>
      </section>
    </>
  );
}
