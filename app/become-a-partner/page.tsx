import type { Metadata } from 'next';
import SeoLanding from '../SeoLanding';

export const metadata: Metadata = {
  title: 'Become a Local Partner | PlanetHike',
  description: 'For local cleft organisations, schools, charities and community groups that want to host or co-host a PlanetHike walk.',
  alternates: { canonical: '/become-a-partner' },
};

export default function BecomeAPartnerPage() {
  return <SeoLanding
    eyebrow="FOR LOCAL ORGANISATIONS"
    title="Bring the Chaos Walk to your city"
    intro="Local cleft organisations, schools, charities and community groups can host or co-host a PlanetHike walk. You bring local knowledge and people; we bring the shared format, planning support and a clear cause commitment."
    bullets={['Host or co-host a city walk','Build a local volunteer crew','Choose a local organisation','Direct local donations']}
    sections={[
      {heading:'Choose your role',body:'A participating organisation can host the walk, co-host it with a local City Lead, contribute volunteers or venues, or simply help shape the local format. A cleft organisation can also be the named local beneficiary if that is agreed.'},
      {heading:'Supporting the cause',body:'Local hosts choose a local cleft-related organisation and share its direct donation details. PlanetHike does not collect or deduct from these voluntary local donations. Separately, PlanetHike directs 20% of qualifying Chaos Fan sales revenue to organisations it selects, mainly in Africa and Latin America.'},
      {heading:'What we need to agree',body:'Before a city is confirmed, we agree local roles, volunteer and safety responsibilities, accessibility needs, and how each organisation is named publicly. No organisation is listed as a partner without its agreement.'},
      {heading:'Direct local giving',body:'People who wish to donate do so directly to the local organisation chosen by the hosts. PlanetHike does not receive or deduct from these donations.'}
    ]}
    faq={[
      {q:'Do we have to host the walk to receive the donation?',a:'No. A local cleft organisation can be the beneficiary without hosting. Hosting, co-hosting and beneficiary roles are agreed separately for each city.'},
      {q:'Can we bring our own volunteers?',a:'Yes. Participating organisations may involve their own volunteers, subject to the agreed local roles, safeguarding and event-safety arrangements.'},
      {q:'How do local donations reach the beneficiary?',a:'People donate directly to the local organisation chosen by the hosts; PlanetHike is not an intermediary. Shop contributions are a separate arrangement.'}
    ]}
    ctaLabel="Ask about partnership"
    ctaHref="mailto:hello@planethike.org?subject=PlanetHike%20local%20partner%20enquiry"
    secondaryLabel="Read the cause commitment"
    secondaryHref="/the-cause"
  />;
}

