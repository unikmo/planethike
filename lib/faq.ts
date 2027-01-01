export const LOCAL_FAQ_FIELDS = [
  {
    key: 'faq_meeting',
    question: 'Meeting point & transport',
  },
  {
    key: 'faq_route',
    question: 'Route accessibility',
  },
  {
    key: 'faq_weather',
    question: 'Weather plan',
  },
] as const;

export const GLOBAL_FAQ_ITEMS = [
  {
    key: 'faq_shoes',
    question: 'Shoe rule',
    answer: 'Wear two different shoes. Comfort and safe walking come first.',
  },
  {
    key: 'faq_donations',
    question: 'Charity donations',
    answer: 'Optional. Give directly to the local cleft partner. PlanetHike never collects donations.',
  },
  {
    key: 'faq_registration',
    question: 'Registration',
    answer: 'Pre-register free on the city page. Bring water.',
  },
] as const;

/** @deprecated Per-city global FAQ columns are ignored for display. */
export const CITY_FAQ_FIELDS = [
  ...LOCAL_FAQ_FIELDS,
  {
    key: 'faq_shoes',
    question: 'Shoe rule',
  },
  {
    key: 'faq_donations',
    question: 'Charity donations',
  },
  {
    key: 'faq_registration',
    question: 'Registration',
  },
] as const;

export type LocalFaqKey = (typeof LOCAL_FAQ_FIELDS)[number]['key'];
export type CityFaqKey = (typeof CITY_FAQ_FIELDS)[number]['key'];

export const HOST_FORBIDDEN_DRAFT_FIELDS = [
  'status',
  'published',
  'host_contact',
  'faq_shoes',
  'faq_donations',
  'faq_registration',
  'cleft_partner_name',
  'cleft_donation_url',
  'cleft_website_url',
] as const;

export function publishedCityFaq(city: {
  faq_meeting?: string | null;
  faq_route?: string | null;
  faq_weather?: string | null;
}) {
  const local = LOCAL_FAQ_FIELDS
    .map((item) => ({
      question: item.question,
      answer: city[item.key] || '',
    }))
    .filter((item) => item.answer);
  return [
    ...local,
    ...GLOBAL_FAQ_ITEMS.map((item) => ({ question: item.question, answer: item.answer })),
  ];
}
