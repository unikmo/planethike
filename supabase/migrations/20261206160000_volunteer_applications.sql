create table public.planethike_volunteer_applications (
 id uuid primary key default gen_random_uuid(),
 name text not null check(char_length(name) between 1 and 100),
 email text not null check(char_length(email) between 3 and 254),
 country text not null check(char_length(country) between 1 and 100),
 city text not null check(char_length(city) between 1 and 120),
 roles text[] not null check(cardinality(roles) between 1 and 6 and roles <@ array['Global coordination','Marketing & social media','Partnerships','Local event support','Creative & digital','Community ambassador']::text[]),
 availability text not null check(availability in ('1–2 hours','3–5 hours','6+ hours','Flexible')),
 mode text not null check(mode in ('Remote','Local','Both')),
 skills text not null default '' check(char_length(skills)<=1000),
 privacy_accepted_at timestamptz not null,
 privacy_version text not null,
 status text not null default 'new' check(status in ('new','reviewed','contacted','accepted','active','declined','withdrawn')),
 created_at timestamptz not null default now()
);
create unique index planethike_volunteer_email_uq on public.planethike_volunteer_applications(lower(email));
alter table public.planethike_volunteer_applications enable row level security;
revoke all on public.planethike_volunteer_applications from public, anon, authenticated;
grant select,insert,update,delete on public.planethike_volunteer_applications to service_role;
