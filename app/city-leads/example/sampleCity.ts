import { CITY_FAQ_FIELDS } from '../../../lib/faq';
import type { CityPageContent } from '../../cities/CityPageView';

export const SAMPLE_CITY: CityPageContent = {
  slug: 'douala-example',
  name: 'Douala',
  countryCode: 'CM',
  statusLabel: 'Confirmed — 17 Oct 2027',
  orgName: 'Wakapipo',
  orgLogoPath: '/visuals/sample/wakapipo-logo.svg',
  hostContact: 'Via the Wakapipo WhatsApp community (example)',
  meetingPoint: 'Bonanjo, in front of La Pagode, Douala',
  routeDetails: '10,000-step loop: Bonanjo → Boulevard de la Liberté → Akwa → Wouri riverfront → back to Bonanjo. Flat, mostly paved, stroller-friendly sections.',
  cleftPartnerName: 'Example Cleft Care Partner Cameroon',
  cleftDonationUrl: 'https://example.org/donate',
  photos: [
    '/visuals/sample/douala-bonanjo.webp',
    '/visuals/sample/douala-wouri.webp',
  ],
  faq: [
    {
      question: CITY_FAQ_FIELDS[0].question,
      answer: 'Meet in Bonanjo, in front of La Pagode. From Akwa, a shared taxi or a walk along Boulevard de la Liberté brings you to the square. Look for the white arched building and the palm trees.',
    },
    {
      question: CITY_FAQ_FIELDS[1].question,
      answer: 'The loop is about 10,000 steps: Bonanjo, Boulevard de la Liberté, Akwa, the Wouri riverfront, then back. It is mostly flat and paved, with stroller-friendly sections and a few kerbs near Akwa.',
    },
    {
      question: CITY_FAQ_FIELDS[2].question,
      answer: 'Wear two different shoes, one on each foot. Comfortable walking shoes are enough. Bring a spare pair only if you want them for the journey home.',
    },
    {
      question: CITY_FAQ_FIELDS[3].question,
      answer: 'Douala is warm and humid. The walk goes ahead in light rain. If a storm makes the riverfront unsafe, Wakapipo will share an updated plan with pre-registered walkers.',
    },
    {
      question: CITY_FAQ_FIELDS[4].question,
      answer: 'Giving is optional. If you wish to donate, give directly to Example Cleft Care Partner Cameroon. PlanetHike never collects participant donations.',
    },
    {
      question: CITY_FAQ_FIELDS[5].question,
      answer: 'Pre-register free on the live city page. Bring water, sun protection and two different shoes. Pre-registration is not a ticket.',
    },
  ],
};
