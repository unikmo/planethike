import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {validateVolunteer} from '../app/volunteer-validation.ts';
const valid={name:'Test Volunteer',email:'qa@example.invalid',country:'Germany',city:'Bonn',roles:['Local event support'],availability:'Flexible',mode:'Both',skills:'',privacy_accepted:true};
test('valid application excludes unexpected personal fields and marketing',()=>{const result=validateVolunteer({...valid,marketing_consent:true,medical:'secret',status:'active'});assert.ok(result);for(const field of ['medical','marketing_consent','status','privacy_accepted'])assert.equal(Object.hasOwn(result,field),false)});
for(const [field,value] of [['privacy_accepted',false],['privacy_accepted','on'],['email','invalid'],['roles',[]],['roles',['unknown']],['roles',['Local event support','Local event support']],['skills','x'.repeat(1001)],['mode','unknown']])test('reject '+field+' '+String(value).slice(0,20),()=>assert.equal(validateVolunteer({...valid,[field]:value}),null));
test('database denies public access',()=>{const sql=readFileSync('supabase/migrations/20261206160000_volunteer_applications.sql','utf8');assert.match(sql,/enable row level security/i);assert.match(sql,/revoke all .* from public, anon, authenticated/i);assert.match(sql,/grant select,insert,update,delete .* to service_role/i)});
test('form uses privacy notice without analytics tracking',()=>{const s=readFileSync('app/VolunteerForm.tsx','utf8');assert.match(s,/href="\/privacy"/);assert.doesNotMatch(s,/trackEvent|marketing_consent/)});
