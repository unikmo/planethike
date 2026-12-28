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

function migrate(db: Database.Database) {
  db.exec(SCHEMA_SQL);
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
