import type { Metadata } from 'next';
import SeoLanding from '../SeoLanding';

export const metadata: Metadata = {
  title: 'Workplace Step Challenge | Corporate Walking Challenge | PlanetHike',
  description: 'Give your team a 10,000-step workplace challenge they will actually remember. Join The Chaos Walk on Sunday, 17 October 2027.',
  alternates: { canonical: '/companies' },
};

export default function Page() {
  return <SeoLanding
    eyebrow="FOR COMPANIES / TEAMS"
    title="A workplace step challenge people talk about afterwards"
    intro="Trade another anonymous leaderboard for a day your team can see, photograph and laugh about: around 10,000 steps, two different shoes, off colours and shared Chaos Drops."
    bullets={['Around 10,000 steps','Team-friendly','Free pre-registration','No race pace required']}
    sections={[
      {heading:'Make the team visible',body:'Everyone keeps their own style. The shared code is two different shoes and the Chaos Fan — enough to connect the group without putting employees in a matching event uniform.'},
      {heading:'Easy to explain',body:'Pre-register the team, choose the city, aim for around 10,000 steps and dress deliberately off. The event is social, not competitive.'},
      {heading:'One company, several cities',body:'Teams in different locations can join the same Sunday, 17 October 2027 edition. Each office can walk with its local city or create its own group.'},
      {heading:'Give the day another purpose',body:'Local hosts choose a cleft-related organisation for voluntary direct donations. Separately, PlanetHike directs 20% of qualifying Chaos Fan sales revenue to organisations it selects, mainly in Africa and Latin America.'}
    ]}
    ctaLabel="Pre-register my team"
    ctaHref="/join"
    secondaryLabel="How The Chaos Walk works"
    secondaryHref="/the-chaos-walk"
  />;
}

