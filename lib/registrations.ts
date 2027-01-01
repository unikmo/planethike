import { getDb } from './db';

export type VerifiedPreregistration = {
  id: number;
  first_name: string;
  email: string;
  country: string;
  city: string;
  interest: string;
  merchandise_interest: number;
  marketing_consent: number;
  email_verified_at: string;
  created_at: string;
};

export type VerifiedCityLead = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  country: string;
  city: string;
  status: string;
  email_verified_at: string;
  created_at: string;
};

export function countVerifiedPreregistrations() {
  const row = getDb().prepare(`
    SELECT COUNT(*) AS count FROM preregistrations WHERE email_verified_at IS NOT NULL
  `).get() as { count: number };
  return row.count;
}

export function countVerifiedCityLeads() {
  const row = getDb().prepare(`
    SELECT COUNT(*) AS count FROM city_lead_applications WHERE email_verified_at IS NOT NULL
  `).get() as { count: number };
  return row.count;
}

export function listVerifiedPreregistrations() {
  return getDb().prepare(`
    SELECT id, first_name, email, country, city, interest, merchandise_interest, marketing_consent, email_verified_at, created_at
    FROM preregistrations
    WHERE email_verified_at IS NOT NULL
    ORDER BY email_verified_at DESC, id DESC
  `).all() as VerifiedPreregistration[];
}

export function listVerifiedCityLeads() {
  return getDb().prepare(`
    SELECT id, first_name, last_name, email, country, city, status, email_verified_at, created_at
    FROM city_lead_applications
    WHERE email_verified_at IS NOT NULL
    ORDER BY email_verified_at DESC, id DESC
  `).all() as VerifiedCityLead[];
}

function csvEscape(value: unknown) {
  const text = String(value ?? '');
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function verifiedPreregistrationsCsv() {
  const rows = listVerifiedPreregistrations();
  const header = ['id', 'first_name', 'email', 'country', 'city', 'interest', 'merchandise_interest', 'marketing_consent', 'email_verified_at', 'created_at'];
  return [header.join(','), ...rows.map((row) => header.map((key) => csvEscape(row[key as keyof VerifiedPreregistration])).join(','))].join('\n') + '\n';
}

export function verifiedCityLeadsCsv() {
  const rows = listVerifiedCityLeads();
  const header = ['id', 'first_name', 'last_name', 'email', 'country', 'city', 'status', 'email_verified_at', 'created_at'];
  return [header.join(','), ...rows.map((row) => header.map((key) => csvEscape(row[key as keyof VerifiedCityLead])).join(','))].join('\n') + '\n';
}
