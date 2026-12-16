import type { Metadata } from 'next';
import SeoLanding from '../SeoLanding';

export const metadata: Metadata = {
  title: 'The PlanetHike Cause | Fun That Gives Back',
  description: 'Learn how direct local donations and PlanetHike shop contributions support cleft-related organisations.',
  alternates: { canonical: '/the-cause' },
};

export default function Page() {
  return <SeoLanding
    eyebrow="THE CAUSE / FUN THAT GIVES BACK"
    title="A ridiculous walk. A serious impact."
    intro="The walk is free. Local donations go directly to the organisation chosen by local hosts. Separately, 20% of qualifying Chaos Fan sales revenue supports organisations selected by PlanetHike."
    bullets={['The walk stays free','Give directly to a local organisation','20% of shop sales supports the cause','Separate local and shop support']}
    sections={[
      {heading:'Why cleft organisations?',body:'Cleft lip and palate can affect feeding, hearing, speech and everyday participation. Families may also need practical information, peer connection and long-term specialist support. PlanetHike’s intended cause work is about supporting reputable organisations in that field; it does not provide medical advice or care.'},
      {heading:'Local hosts choose a cause',body:'Local hosts choose a suitable cleft-related organisation and share how people can donate directly to it. PlanetHike does not receive those voluntary local donations or deduct a share.'},
      {heading:'Shop sales support',body:'Separately from local donations, PlanetHike directs 20% of qualifying Chaos Fan sales revenue to organisations it selects, focusing mainly on cleft-related organisations in Africa and Latin America, where resources to organise a walk may be scarce. Qualifying revenue is the Fan item price excluding VAT and delivery charges, less refunds; it is not reduced for product, payment-processing, event or marketing costs.'},
      {heading:'Give directly to the local organisation',body:'If you choose to make a donation, give it to the local cleft organisation selected by your walk hosts. PlanetHike does not collect participant donations. The contribution from Chaos Fan sales is separate.'},
      {heading:'Two ways to support',body:'Shop purchases are sales to PlanetHike, not donations to the shop. The shop contribution and voluntary direct local donations are separate arrangements.'},
      {heading:'Local collaborators have a real role',body:'Schools, youth groups, charities and volunteer crews may help create a local walk. They can bring participants, volunteers, spaces or creative ideas. A cleft organisation can be a host, co-host or beneficiary; those roles are agreed locally and documented before the event.'},
      {heading:'Fun first. Impact visible.',body:'Nobody should need guilt to join The Chaos Walk. The event should earn attention on its own — and then turn some of that attention into transparent local support.'}
    ]}
    ctaLabel="Pre-register for The Chaos Walk"
    ctaHref="/join"
    secondaryLabel="Become a local partner"
    secondaryHref="/become-a-partner"
  />;
}

