import { NextRequest, NextResponse } from 'next/server';
import { validateVolunteer } from '../../volunteer-validation';
export const runtime = 'nodejs';
const fail=(error:string,status:number)=>NextResponse.json({error},{status,headers:{'Cache-Control':'no-store'}});
export async function POST(request:NextRequest){
  if (!(request.headers.get('content-type')||'').includes('application/json')) return fail('Invalid request.',415);
  const origin=request.headers.get('origin');
  if(origin && !['https://planethike.org','https://www.planethike.org',request.nextUrl.origin].includes(origin)) return fail('Invalid origin.',403);
  let body;
  try { const raw=await request.text(); if(raw.length>12000)return fail('Request too large.',413); body=JSON.parse(raw); } catch {return fail('Invalid request.',400);}
  if(body && typeof body.company==='string' && body.company.trim()) return NextResponse.json({ok:true});
  const data=validateVolunteer(body);
  if(!data)return fail('Please check your details and acknowledge the privacy notice.',400);
  const url=process.env.SUPABASE_URL, key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!url||!key)return fail('Applications are temporarily unavailable. Please try again later.',503);
  try{
    const response=await fetch(url+'/rest/v1/planethike_volunteer_applications',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({...data,privacy_accepted_at:new Date().toISOString(),privacy_version:'2026-12-06',status:'new'}),cache:'no-store',signal:AbortSignal.timeout(10000)});
    if(!response.ok && response.status!==409){console.error('Volunteer persistence failed',response.status);return fail('Unable to save application. Please try again later.',503);}
    return NextResponse.json({ok:true},{headers:{'Cache-Control':'no-store'}});
  }catch{return fail('Unable to save application. Please try again later.',503);}
}
