import {
  ArrowRight,
  Fan,
  Footprints,
  Globe2,
  HeartHandshake,
  MapPin,
  Sparkles,
  Users,
} from 'lucide-react';
import MobileMenu from './MobileMenu';
import LegacyJoinRedirect from './LegacyJoinRedirect';
import homeJoin from './HomeJoinBanner.module.css';
import ShoeChallenge from './ShoeChallenge';

const cityLinks = [
  { name: 'Berlin', slug: 'berlin' },
  { name: 'London', slug: 'london' },
  { name: 'Paris', slug: 'paris' },
  { name: 'Málaga', slug: 'malaga' },
  { name: 'New York', slug: 'new-york' },
  { name: 'Cape Town', slug: 'cape-town' },
  { name: 'Sydney', slug: 'sydney' },
  { name: 'Dubai', slug: 'dubai' },
];

export default function Home() {
  return (
    <main className="luxHome">
      <LegacyJoinRedirect />
      <header className="luxHeader">
        <a className="luxBrand" href="#top" aria-label="PlanetHike home">PLANETHIKE</a>
        <nav className="luxNav" aria-label="Primary navigation">
          <a href="/the-chaos-walk">The Walk</a>
          <a href="/cities">Cities</a>
          <a href="/city-leads">City Leads</a><a href="/join-the-team">Join the Team</a>
          <a href="/shop">Chaos Fan</a>
          <a href="/about">About</a>
        </nav>
        <a className="luxHeaderCta" href="/join">Join the chaos — free</a>
        <MobileMenu />
      </header>

      <section className="luxHero luxHeroCrowd" id="top">
        <div className="crowdHeroIntro">
          <p className="luxEyebrow">THE CHAOS WALK · EDITION 001</p>
          <h1>The shoes <span>don’t match.</span></h1>
          <p className="luxCampaignLine">10,000 steps. Zero normal.</p>
        </div>
        <picture className="luxHeroMedia crowdHeroPicture">
          <img
            src="/visuals/chaos-walk-diverse-hero.png"
            alt="A diverse group walks and rolls together through a city in colourful outfits and mismatched shoes, with some carrying folding fans."
            width={1672}
            height={941}
            loading="eager"
            fetchPriority="high"
          />
        </picture>
        <div className="crowdHeroDetails">
          <p className="luxHeroLead">Pick two shoes that have no business together. Bring a friend and walk 10,000 steps for free.</p>
          <div className="luxHeroActions">
            <a className="luxButton luxButtonDark" href="/join">Join the chaos — free <ArrowRight size={17}/></a>
            <a className="luxButton luxButtonGhost" href="#shoe-challenge">How wrong are your shoes? <ArrowRight size={17}/></a>
          </div>
          <a className="luxFanHeroLink" href="#chaos-fan">Meet the Chaos Fan — Edition 001 <ArrowRight size={15}/></a>
          <p className="luxMeta">SUNDAY, 17 OCTOBER 2027 · local city status announced when confirmed</p>
        </div>
      </section>

      <section className="luxPathGrid" aria-label="Ways to take part">
        <a href="/join" className="luxPath">
          <span className="luxPathIcon"><Footprints size={23}/></span>
          <div><small>01 · PARTICIPATE</small><strong>Join the chaos</strong><p>Raise your hand for your city. Free first-access, no purchase.</p></div>
          <ArrowRight size={19}/>
        </a>
        <a href="/shop" className="luxPath">
          <span className="luxPathIcon luxPathIconBlue"><Fan size={23}/></span>
          <div><small>02 · THE ONLY YEAR 1 COLLECTIBLE</small><strong>Chaos Fan</strong><p>Edition 001. Get notified when ordering opens.</p></div>
          <ArrowRight size={19}/>
        </a>
        <a href="/city-leads" className="luxPath">
          <span className="luxPathIcon luxPathIconLilac"><Users size={23}/></span>
          <div><small>03 · LOCAL ACTION</small><strong>Lead your city</strong><p>Bring the walk to your community.</p></div>
          <ArrowRight size={19}/>
        </a>
      </section>

      <section className="luxSignature">
        <div className="luxSignatureCopy">
          <p className="luxEyebrow">THE SIGNATURE</p>
          <h2>One walk.<br/><em>No matching pairs.</em></h2>
          <p>A trainer and a boot. A loafer and a running shoe. The more obvious the mismatch, the better.</p>
          <a className="luxTextLink" href="/the-chaos-walk">See how The Chaos Walk works <ArrowRight size={16}/></a>
        </div>
        <div className="luxSignatureImage" role="img" aria-label="Five walkers in mismatched shoes and playful outfits, with an open Chaos Fan in the middle" />
      </section>

      <section className="luxNoUniform">
        <div className="luxNoUniformHead">
          <p className="luxEyebrow">THE SHOE RULE</p>
          <h2>Make the mismatch obvious.</h2>
          <p>Two different shoes. Plenty of ways to get it wrong on purpose.</p>
        </div>
        <div className="luxPrinciples">
          <article><span>01</span><h3>Start with your shoes.</h3><p>Pick two you’d never normally wear together.</p></article>
          <article><span>02</span><h3>Make it walkable.</h3><p>Different colours, shapes or styles all work. Choose shoes you can comfortably walk 10,000 steps in.</p></article>
          <article><span>03</span><h3>The fan is optional.</h3><p>The colourful hand fan is a shared object for those who want it — never a requirement to belong.</p></article>
        </div>
      </section>

      <section className="luxShoesDivorce" aria-labelledby="shoe-divorce-title">
        <div className="luxShoesDivorceInner">
          <p className="luxEyebrow">A PUBLIC SERVICE ANNOUNCEMENT</p>
          <h2 id="shoe-divorce-title">Your shoes have been together long enough.</h2>
          <p>They’ve matched for years. Attended meetings together. Survived weddings together. Endured airport security together.</p>
          <p>On the Chaos Walk, give them some space.</p>
          <strong>Two different shoes. Everyone invited.</strong>
          <a href="#shoe-challenge">Request your unofficial shoe inspection <ArrowRight size={17}/></a>
        </div>
      </section>

      <ShoeChallenge />

      <section className="luxFanSection" id="chaos-fan">
        <div className="luxFanMedia" role="img" aria-label="Two participants in mismatched shoes, one holding the colourful Chaos Fan" />
        <div className="luxFanCopy">
          <p className="luxEyebrow luxEyebrowLight">THE CHAOS FAN · EDITION 001</p>
          <h2>The official accessory<br/>of unofficial chaos.</h2>
          <p>One city. Thousands of mismatched shoes. One unmistakable Fan in the air. Chaos Fan Edition 001 is the collectible you’ll want in the group photo and long after the walk. Completely optional: the walk is free, with or without one.</p>
          <div className="luxStatus"><span className="luxStatusDot"/> The only Edition 001 collectible · Orders not open yet</div>
          <a className="luxButton luxButtonLight" href="/join#fan-updates">Get first access to Edition 001 <ArrowRight size={17}/></a>
          <a className="luxFanDetailsLink" href="/shop">Explore the Chaos Fan <ArrowRight size={15}/></a>
        </div>
      </section>

      <section className="luxCities">
        <div className="luxCitiesIntro">
          <p className="luxEyebrow">GLOBAL INTEREST · LOCAL READINESS</p>
          <h2>The Chaos Walk starts with people raising their hand.</h2>
          <p>These locations are examples of participant interest, not confirmed events. A city becomes confirmed only after local leadership and operating readiness are in place.</p>
        </div>
        <div className="luxCityNames" aria-label="Example interest locations">
          {cityLinks.map((city) => <a className="luxCityLink" key={city.slug} href={`/cities/${city.slug}`}>{city.name}</a>)}
          <a href="/join">Your city? <ArrowRight size={18}/></a>
        </div>
      </section>

      <section className="luxLead">
        <div className="luxLeadCopy">
          <p className="luxEyebrow">BE THE REASON IT HAPPENS</p>
          <h2>Lead your city.</h2>
          <p>City Leads build the local crew, help prepare the route and bring PlanetHike’s event protocol to life. They can work independently or alongside a local organisation, including a cleft organisation that chooses to host or co-host. Applying does not automatically confirm a city.</p>
          <div className="luxLeadPoints">
            <span><MapPin size={18}/> Local route + readiness</span>
            <span><Users size={18}/> Volunteer crew + local partners</span>
            <span><HeartHandshake size={18}/> Safe, accessible shared standard</span>
          </div>
          <a className="luxButton luxButtonDark" href="/city-leads/apply">Apply to lead your city <ArrowRight size={17}/></a>
          <a className="luxTextLink" href="/join-the-team">Volunteer with us <ArrowRight size={16}/></a>
        </div>
        <div className="luxLeadMedia" role="img" aria-label="PlanetHike community members with colourful hand fans" />
      </section>

      <section className="luxCause">
        <div><Sparkles size={27}/><strong>Free to join.</strong><p>Participation stays separate from merchandise.</p></div>
        <div><Globe2 size={27}/><strong>Global idea. Local proof.</strong><p>City status is published only when local readiness is real.</p></div>
        <div><HeartHandshake size={27}/><strong>Walk for cleft awareness.</strong><p>Want to give? Donate directly to the local cleft organisation your hosts choose. PlanetHike doesn’t collect participant donations. <a href="/the-cause">About the cause</a></p></div>
      </section>

      <section className={homeJoin.banner} id="join" aria-labelledby="homepage-join-title">
        <div className={homeJoin.inner}>
          <p className="luxEyebrow">SUNDAY, 17 OCTOBER 2027</p>
          <h2 id="homepage-join-title">The shoes don’t match.</h2>
          <p>Pick your city. We’ll email you when a local walk is confirmed.</p>
          <a className="luxButton luxButtonDark" href="/join">Pre-register free <ArrowRight size={17}/></a>
        </div>
      </section>

      <footer className="luxFooter">
        <div><a className="luxBrand luxFooterBrand" href="#top">PLANETHIKE</a><p>Two different shoes. 10,000 steps.</p></div>
        <div className="luxFooterLinks"><a href="/the-chaos-walk">The Walk</a><a href="/cities">Cities</a><a href="/city-leads">City Leads</a><a href="/join-the-team">Join the Team</a><a href="/shop">Chaos Fan</a><a href="/faq">FAQ</a><a href="/about">About</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/imprint">Imprint</a><a href="/contact">Contact</a></div>
        <small>© 2026 PlanetHike</small>
      </footer>
    </main>
  );
}

