-- PlanetHike local SQLite schema (Host Europe)
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS cities (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  country_code TEXT NOT NULL,
  country TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'interest_open' CHECK (status IN ('interest_open', 'confirmed')),
  published INTEGER NOT NULL DEFAULT 1 CHECK (published IN (0, 1)),
  org_name TEXT,
  org_logo_path TEXT,
  host_contact TEXT,
  whatsapp_url TEXT,
  meeting_point TEXT,
  route_details TEXT,
  cleft_partner_name TEXT,
  cleft_donation_url TEXT,
  photo1_path TEXT,
  photo2_path TEXT,
  faq_meeting TEXT,
  faq_route TEXT,
  faq_shoes TEXT,
  faq_weather TEXT,
  faq_donations TEXT,
  faq_registration TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS city_drafts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  city_slug TEXT NOT NULL REFERENCES cities(slug) ON DELETE CASCADE,
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'approved', 'rejected')),
  org_name TEXT,
  org_logo_staging TEXT,
  host_contact TEXT,
  whatsapp_url TEXT,
  meeting_point TEXT,
  route_details TEXT,
  photo1_staging TEXT,
  photo2_staging TEXT,
  faq_meeting TEXT,
  faq_route TEXT,
  faq_shoes TEXT,
  faq_weather TEXT,
  faq_donations TEXT,
  faq_registration TEXT,
  submitted_at TEXT NOT NULL,
  reviewed_at TEXT,
  review_note TEXT
);

CREATE INDEX IF NOT EXISTS city_drafts_pending_idx
  ON city_drafts (review_status, submitted_at DESC);

CREATE TABLE IF NOT EXISTS host_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  city_slug TEXT NOT NULL REFERENCES cities(slug) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE INDEX IF NOT EXISTS host_tokens_city_idx
  ON host_tokens (city_slug, revoked_at);

CREATE TABLE IF NOT EXISTS host_sessions (
  id TEXT PRIMARY KEY,
  city_slug TEXT NOT NULL REFERENCES cities(slug) ON DELETE CASCADE,
  token_id INTEGER NOT NULL REFERENCES host_tokens(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS preregistrations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  first_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  country_code TEXT NOT NULL,
  country TEXT NOT NULL,
  city TEXT NOT NULL,
  city_slug TEXT,
  location TEXT NOT NULL,
  commerce_eligible INTEGER NOT NULL DEFAULT 0,
  interest TEXT NOT NULL CHECK (interest IN ('walker', 'host', 'volunteer', 'team')),
  source TEXT NOT NULL DEFAULT 'planethike.org',
  privacy_accepted_at TEXT NOT NULL,
  marketing_consent INTEGER NOT NULL DEFAULT 0,
  marketing_consent_at TEXT,
  merchandise_interest INTEGER NOT NULL DEFAULT 0,
  fan_launch_notified_at TEXT,
  email_verified_at TEXT,
  verification_token_hash TEXT,
  verification_expires_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS preregistrations_city_slug_idx
  ON preregistrations (city_slug);

CREATE TABLE IF NOT EXISTS city_lead_applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT NOT NULL,
  country_code TEXT NOT NULL,
  country TEXT NOT NULL,
  city TEXT NOT NULL,
  role_context TEXT NOT NULL,
  local_network TEXT NOT NULL CHECK (local_network IN ('small', 'some', 'strong')),
  crew_status TEXT NOT NULL CHECK (crew_status IN ('need_recruit', 'one_or_two', 'crew_ready')),
  organizing_experience TEXT NOT NULL,
  motivation TEXT NOT NULL,
  route_permit_ack INTEGER NOT NULL,
  safety_accessibility_ack INTEGER NOT NULL,
  privacy_accepted_at TEXT NOT NULL,
  marketing_consent INTEGER NOT NULL DEFAULT 0,
  marketing_consent_at TEXT,
  source TEXT NOT NULL DEFAULT 'planethike.org',
  status TEXT NOT NULL DEFAULT 'new',
  email_verified_at TEXT,
  verification_token_hash TEXT,
  verification_expires_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (email, city)
);

CREATE TABLE IF NOT EXISTS city_beneficiaries (
  city_slug TEXT PRIMARY KEY REFERENCES cities(slug) ON DELETE CASCADE,
  org_name TEXT NOT NULL,
  website_url TEXT NOT NULL,
  donation_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  submitted_at TEXT NOT NULL,
  verified_at TEXT,
  verified_by TEXT,
  review_note TEXT
);

CREATE TABLE IF NOT EXISTS mail_outbox (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  "to" TEXT NOT NULL,
  subject TEXT NOT NULL,
  text TEXT NOT NULL,
  html TEXT,
  reply_to TEXT,
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt_at TEXT NOT NULL,
  last_error TEXT,
  sent_at TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS mail_outbox_due_idx
  ON mail_outbox (sent_at, next_attempt_at, attempts);
