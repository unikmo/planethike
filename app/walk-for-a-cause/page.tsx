import type { Metadata } from 'next';
import SeoLanding from '../SeoLanding';

export const metadata: Metadata = {
  title: 'Walk for a Cause Without Fundraising Pressure | PlanetHike',
  description: 'Join The Chaos Walk free and discover how local giving and shop contributions support cleft-related organisations.',
  alternates: { canonical: '/walk-for-a-cause' },
};

export default function Page() {
  return <SeoLanding
    eyebrow="WALK FOR A CAUSE / WITHOUT THE GUILT TRIP"
    title="Walk for a cause. Keep the fun."
    intro="You should not need a sponsorship target to earn your place on the route. The Chaos Walk stays free, with direct local giving and separate support from shop sales."
    bullets={['Free participation','No pledge target','10,000-step social walk','Local donations go directly to the chosen organisation']}
    sections={[
      {heading:'No fundraising homework',body:'Pre-register, show up in two different shoes and walk. We are not asking every participant to chase friends for pledges before they can enjoy the event.'},
      {heading:'A product people actually want',body:'The Chaos Fan is designed to be part of the experience first: useful on the walk, obvious in photographs and collectible afterwards.'},
      {heading:'Then make the sale matter',body:'PlanetHike directs 20% of qualifying Chaos Fan sales revenue to organisations it selects, focusing mainly on cleft-related organisations in Africa and Latin America. Local hosts separately choose a local organisation to which people can donate directly.'},
      {heading:'Two separate ways to help',body:'Local donations go directly to the organisation selected by local hosts. PlanetHike receives shop sales revenue and makes its separate shop contribution.'}
    ]}
    ctaLabel="Pre-register free"
    ctaHref="/join"
    secondaryLabel="See the PlanetHike cause"
    secondaryHref="/the-cause"
  />;
}

