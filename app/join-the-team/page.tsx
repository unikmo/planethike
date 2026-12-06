import type {Metadata} from 'next';
import LegalPage from '../LegalPage';
import VolunteerForm from '../VolunteerForm';
export const metadata:Metadata={title:'Join the Team | PlanetHike',description:'Volunteer locally or remotely to help bring The Chaos Walk to life.',alternates:{canonical:'/join-the-team'}};
export default function Page(){return <LegalPage eyebrow="VOLUNTEER WITH PLANETHIKE" title="Behind every great walk is a great crew." intro="Help bring The Chaos Walk to life. Whether you have a few hours to spare or want to build something bigger, there is a place for you in our volunteer team." sections={[{heading:'Join the team',body:<><img src="/visuals/community.webp" alt="PlanetHike community walking together" style={{width:'100%',height:'auto',borderRadius:16,marginBottom:24}}/><VolunteerForm/></>},{heading:'Want to lead your city?',body:<p>For local event leadership, explore our <a href="/city-leads">City Lead programme</a>.</p>}]}/>;}
