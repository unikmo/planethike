import Database from 'better-sqlite3';
import { databasePath, dataDir } from './paths';
import { SCHEMA_SQL } from './schema';
import { SEED_CITIES } from './seed-cities';

type GlobalDb = {
  conn: Database.Database | null;
  path: string | null;
};

const globalState = globalThis as typeof globalThis & { __planethikeDb?: GlobalDb };

function state(): GlobalDb {
  if (!globalState.__planethikeDb) {
    globalState.__planethikeDb = { conn: null, path: null };
  }
  return globalState.__planethikeDb;
}

function nowIso() {
  return new Date().toISOString();
}

function tableColumns(db: Database.Database, table: string) {
  return (db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map((row) => row.name);
}

function ensureColumn(db: Database.Database, table: string, column: string, ddl: string) {
  if (!tableColumns(db, table).includes(column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${ddl}`);
  }
}

function migrateVerification(db: Database.Database) {
  for (const table of ['preregistrations', 'city_lead_applications'] as const) {
    ensureColumn(db, table, 'email_verified_at', 'TEXT');
    ensureColumn(db, table, 'verification_token_hash', 'TEXT');
    ensureColumn(db, table, 'verification_expires_at', 'TEXT');
    db.exec(`
      UPDATE ${table}
      SET email_verified_at = created_at
      WHERE email_verified_at IS NULL AND verification_token_hash IS NULL
    `);
  }
  db.exec(`
    CREATE INDEX IF NOT EXISTS preregistrations_verification_token_idx
      ON preregistrations (verification_token_hash);
    CREATE INDEX IF NOT EXISTS city_lead_applications_verification_token_idx
      ON city_lead_applications (verification_token_hash);
  `);
}

function migrateHostScope(db: Database.Database) {
  ensureColumn(db, 'cities', 'whatsapp_url', 'TEXT');
  ensureColumn(db, 'city_drafts', 'whatsapp_url', 'TEXT');
  db.exec(`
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
  `);
}

function migrateMailOutbox(db: Database.Database) {
  db.exec(`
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
  `);
  ensureColumn(db, 'mail_outbox', 'reply_to', 'TEXT');
}

function migrate(db: Database.Database) {
  db.exec(SCHEMA_SQL);
  migrateVerification(db);
  migrateHostScope(db);
  migrateMailOutbox(db);
  const insert = db.prepare(`
    INSERT OR IGNORE INTO cities (
      slug, name, country_code, country, status, published, created_at, updated_at
    ) VALUES (@slug, @name, @country_code, @country, 'interest_open', 1, @created_at, @updated_at)
  `);
  const stamp = nowIso();
  const seed = db.transaction(() => {
    for (const city of SEED_CITIES) {
      insert.run({ ...city, created_at: stamp, updated_at: stamp });
    }
  });
  seed();
}

export function getDb() {
  const current = state();
  const file = databasePath();
  if (current.conn && current.path === file) return current.conn;
  if (current.conn) {
    current.conn.close();
    current.conn = null;
  }
  dataDir();
  const db = new Database(file);
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
  migrate(db);
  current.conn = db;
  current.path = file;
  return db;
}

export function closeDb() {
  const current = state();
  if (current.conn) {
    current.conn.close();
    current.conn = null;
    current.path = null;
  }
}

export function utcNow() {
  return nowIso();
}
