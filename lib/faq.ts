export const CITY_FAQ_FIELDS = [
  {
    key: 'faq_meeting',
    question: 'Where is the meeting point, and how do I get there by public transport?',
  },
  {
    key: 'faq_route',
    question: 'How long is the route, and is it accessible?',
  },
  {
    key: 'faq_shoes',
    question: 'What are the shoe rules for this city walk?',
  },
  {
    key: 'faq_weather',
    question: 'What is the weather plan if conditions change?',
  },
  {
    key: 'faq_donations',
    question: 'How do local cleft charity donations work in this city?',
  },
  {
    key: 'faq_registration',
    question: 'How do I register, and what should I bring?',
  },
] as const;

export type CityFaqKey = (typeof CITY_FAQ_FIELDS)[number]['key'];
