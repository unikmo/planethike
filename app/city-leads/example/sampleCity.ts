import { CITY_FAQ_FIELDS } from '../../../lib/faq';
import type { CityPageContent } from '../../cities/CityPageView';

export const SAMPLE_CITY: CityPageContent = {
  slug: 'douala-example',
  name: 'Douala',
  countryCode: 'CM',
  statusLabel: 'Confirmed — 17 Oct 2027',
  orgName: 'Wakapipo',
  orgLogoPath: '/visuals/sample/wakapipo-logo.svg',
  hostContact: 'Local WhatsApp community contact',
  meetingPoint: 'Bonanjo, in front of La Pagode, Douala',
  routeDetails: 'Loop via Boulevard de la Liberté, Akwa, and the Wouri riverfront.',
  cleftPartnerName: 'Example Cleft Care Partner Cameroon',
  cleftDonationUrl: 'https://example.org/donate',
  photos: [
    '/visuals/sample/douala-mismatched-crowd.webp',
    '/visuals/sample/douala-mismatched-walkers.webp',
  ],
  photoAlts: [
    'Joyful crowd walking in mismatched shoes',
    'Walkers on the waterfront in mismatched shoes',
  ],
  faq: [
    {
      question: CITY_FAQ_FIELDS[0].question,
      answer: 'Shared taxis from Akwa stop nearby.',
    },
    {
      question: CITY_FAQ_FIELDS[1].question,
      answer: 'Mostly flat and paved, with stroller-friendly stretches.',
    },
    {
      question: CITY_FAQ_FIELDS[2].question,
      answer: 'Two different shoes, one on each foot.',
    },
    {
      question: CITY_FAQ_FIELDS[3].question,
      answer: 'Goes ahead in light rain. Storm updates go to registered walkers.',
    },
    {
      question: CITY_FAQ_FIELDS[4].question,
      answer: 'Optional. Give directly to the local partner.',
    },
    {
      question: CITY_FAQ_FIELDS[5].question,
      answer: 'On a live page, register free. Bring water.',
    },
  ],
};
