export const roles = ['Global coordination','Marketing & social media','Partnerships','Local event support','Creative & digital','Community ambassador'] as const;
export function validateVolunteer(body: unknown) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;
  const field = (k: string) => typeof b[k] === 'string' ? (b[k] as string).trim() : '';
  const name=field('name'), email=field('email').toLowerCase(), country=field('country'), city=field('city'), availability=field('availability'), mode=field('mode'), skills=field('skills');
  const selected = b.roles;
  if (!name || name.length>100 || /[\x00-\x1f]/.test(name) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length>254 || !country || country.length>100 || !city || city.length>120 || skills.length>1000 || !['1–2 hours','3–5 hours','6+ hours','Flexible'].includes(availability) || !['Remote','Local','Both'].includes(mode) || !Array.isArray(selected) || selected.length<1 || selected.length>roles.length || !selected.every(x=>typeof x==='string' && roles.some(r=>r===x)) || new Set(selected).size!==selected.length || b.privacy_accepted!==true) return null;
  return {name,email,country,city,availability,mode,skills,roles:selected as string[]};
}
