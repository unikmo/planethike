import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cityHasHostBlock, getPublishedCity, publishedFaq, statusLabel } from '../../../lib/cities';
import CityPageView from '../CityPageView';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const city = getPublishedCity(slug);
  if (!city) return { title: 'City not found | PlanetHike', robots: { index: false, follow: false } };
  return {
    title: `The Chaos Walk in ${city.name} | PlanetHike`,
    description: `Pre-register free for The Chaos Walk in ${city.name} on Sunday, 17 October 2027.`,
    alternates: { canonical: `/cities/${city.slug}` },
    robots: { index: true, follow: true },
  };
}

export default async function CityPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const city = getPublishedCity(slug);
  if (!city) notFound();
  const faq = publishedFaq(city);
  const photos = [city.photo1_path, city.photo2_path].filter(Boolean) as string[];

  return (
    <CityPageView
      city={{
        slug: city.slug,
        name: city.name,
        countryCode: city.country_code,
        statusLabel: statusLabel(city.status),
        orgName: cityHasHostBlock(city) ? city.org_name : null,
        orgLogoPath: city.org_logo_path,
        hostContact: city.host_contact,
        meetingPoint: city.meeting_point,
        routeDetails: city.route_details,
        cleftPartnerName: city.cleft_partner_name,
        cleftDonationUrl: city.cleft_donation_url,
        photos,
        faq,
      }}
    />
  );
}
