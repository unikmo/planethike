import { getDb } from './db';

export type RosterRole = 'Walk' | 'Group' | 'Volunteer';

export type RosterEntry = {
  first_name: string;
  role: RosterRole;
};

export type CityRoster = {
  participants: RosterEntry[];
  total_headcount: number;
  counts: Record<RosterRole, number>;
};

export function mapInterestToRole(interest: string): RosterRole | null {
  if (interest === 'walker') return 'Walk';
  if (interest === 'team') return 'Group';
  if (interest === 'volunteer' || interest === 'host') return 'Volunteer';
  return null;
}

export function cityRoster(citySlug: string): CityRoster {
  const rows = getDb().prepare(`
    SELECT first_name, interest
    FROM preregistrations
    WHERE city_slug = ? AND email_verified_at IS NOT NULL
    ORDER BY first_name COLLATE NOCASE, id ASC
  `).all(citySlug) as Array<{ first_name: string; interest: string }>;

  const counts: Record<RosterRole, number> = { Walk: 0, Group: 0, Volunteer: 0 };
  const participants: RosterEntry[] = [];
  for (const row of rows) {
    const role = mapInterestToRole(row.interest);
    if (!role) continue;
    counts[role] += 1;
    participants.push({ first_name: row.first_name, role });
  }
  return {
    participants,
    total_headcount: participants.length,
    counts,
  };
}
