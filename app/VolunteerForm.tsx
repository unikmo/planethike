'use client';
import {useState,type FormEvent} from 'react';
import {roles} from './volunteer-validation';
import styles from './CityLeadApplicationForm.module.css';
export default function VolunteerForm(){
 const [state,setState]=useState<'idle'|'sending'|'success'|'error'>('idle');
 const [error,setError]=useState('');
 async function submit(e:FormEvent<HTMLFormElement>){
  e.preventDefault(); if(state==='sending')return;
  const f=new FormData(e.currentTarget);
  if(!f.getAll('roles').length){setError('Please choose at least one contribution area.');setState('error');return;}
  setState('sending');setError('');
  try{
   const res=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({purpose:'volunteer',name:f.get('name'),email:f.get('email'),company:f.get('company'),privacy_accepted:f.get('privacy_accepted')==='on',message:['Country: '+f.get('country'),'City: '+f.get('city'),'Contribution areas: '+f.getAll('roles').join(', '),'Availability: '+f.get('availability'),'Work mode: '+f.get('mode'),'Skills / motivation: '+f.get('skills'),'Privacy notice acknowledged.'].join('\\n')})});
   const data=await res.json();if(!res.ok||data.ok!==true)throw new Error(data.error||'Unable to submit.');
   setState('success');
  }catch(err){setError(err instanceof Error?err.message:'Unable to submit.');setState('error');}
 }
 if(state==='success')return <div className={styles.success} role="status"><h2>Thank you for stepping forward.</h2><p>We will review your application and contact you by email.</p></div>;
 return <form className={styles.form} onSubmit={submit}>
 <div className={styles.row}><label>Full name<input name="name" autoComplete="name" required maxLength={100}/></label><label>Email<input name="email" type="email" autoComplete="email" required maxLength={254}/></label></div>
 <div className={styles.row}><label>Country<input name="country" autoComplete="country-name" required maxLength={100}/></label><label>City<input name="city" autoComplete="address-level2" required maxLength={120}/></label></div>
 <fieldset className={styles.checks}><legend>How would you like to help? (Choose at least one)</legend>{roles.map(role=><label key={role} className={styles.checkLabel}><input type="checkbox" name="roles" value={role}/><span>{role}</span></label>)}</fieldset>
 <div className={styles.row}><label>Availability per week<select name="availability" required defaultValue=""><option value="" disabled>Choose availability</option>{['1–2 hours','3–5 hours','6+ hours','Flexible'].map(x=><option key={x}>{x}</option>)}</select></label><label>Where can you help?<select name="mode" required defaultValue=""><option value="" disabled>Choose preference</option>{['Remote','Local','Both'].map(x=><option key={x}>{x}</option>)}</select></label></div>
 <label>Skills or motivation (optional)<textarea name="skills" maxLength={1000}/></label>
 <p className={styles.note}>Please do not include sensitive medical information or other confidential details.</p>
 <label className={styles.checkLabel}><input name="privacy_accepted" type="checkbox" required/><span>I have read the <a href="/privacy">privacy notice</a> and understand how my volunteer application will be processed.</span></label>
 <input className={styles.honeypot} name="company" tabIndex={-1} autoComplete="off" aria-hidden="true"/>
 <button className={styles.submit} disabled={state==='sending'}>{state==='sending'?'Submitting…':'Join the PlanetHike team'}</button>
 {state==='error'&&<p role="alert" className={styles.error}>{error}</p>}
 </form>;
}
