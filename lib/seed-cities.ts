export const SEED_CITIES = [
  { slug: 'berlin', name: 'Berlin', country_code: 'DE', country: 'Germany' },
  { slug: 'london', name: 'London', country_code: 'GB', country: 'United Kingdom' },
  { slug: 'paris', name: 'Paris', country_code: 'FR', country: 'France' },
  { slug: 'malaga', name: 'Málaga', country_code: 'ES', country: 'Spain' },
  { slug: 'new-york', name: 'New York', country_code: 'US', country: 'United States' },
  { slug: 'cape-town', name: 'Cape Town', country_code: 'ZA', country: 'South Africa' },
  { slug: 'sydney', name: 'Sydney', country_code: 'AU', country: 'Australia' },
  { slug: 'dubai', name: 'Dubai', country_code: 'AE', country: 'United Arab Emirates' },
] as const;

export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
