import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: [
        '/$',
        '/cities',
        '/cities/',
        '/city-leads',
        '/join',
        '/chaos-fan',
        '/about',
        '/faq',
        '/privacy',
        '/terms',
        '/imprint',
        '/contact',
        '/sitemap.xml',
      ],
      disallow: ['/', '/admin', '/host/', '/city-leads/manage', '/api/', '/verify'],
    },
    sitemap: 'https://planethike.org/sitemap.xml',
    host: 'https://planethike.org',
  };
}
