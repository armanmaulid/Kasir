import { neon } from '@neondatabase/serverless';

export const TZ = process.env.STORE_TZ || 'Asia/Makassar';

let _sql;
let _ready;

export function db() {
  if (!_sql) {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL belum diisi');
    }
    _sql = neon(process.env.DATABASE_URL);
  }
  return _sql;
}

// Membuat tabel otomatis kalau belum ada (aman dipanggil berulang).
export async function ensureSchema() {
  if (!_ready) {
    _ready = (async () => {
      const sql = db();
      await sql`CREATE TABLE IF NOT EXISTS products (
        id         BIGSERIAL PRIMARY KEY,
        name       TEXT NOT NULL,
        price      NUMERIC(14,2) NOT NULL CHECK (price >= 0),
        unit       TEXT NOT NULL DEFAULT 'pcs',
        stock      NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (stock >= 0),
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await sql`CREATE TABLE IF NOT EXISTS sales (
        id         BIGSERIAL PRIMARY KEY,
        total      NUMERIC(14,2) NOT NULL,
        paid       NUMERIC(14,2),
        items      JSONB NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await sql`CREATE TABLE IF NOT EXISTS settings (
        id          INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
        name        TEXT NOT NULL DEFAULT 'MULIA STORE',
        description TEXT NOT NULL DEFAULT '',
        phone       TEXT NOT NULL DEFAULT ''
      )`;
      await sql`INSERT INTO settings (id) VALUES (1) ON CONFLICT DO NOTHING`;
      await sql`CREATE TABLE IF NOT EXISTS bundles (
        id         BIGSERIAL PRIMARY KEY,
        name       TEXT NOT NULL,
        price      NUMERIC(14,2) NOT NULL CHECK (price >= 0),
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await sql`CREATE TABLE IF NOT EXISTS bundle_items (
        id         BIGSERIAL PRIMARY KEY,
        bundle_id  BIGINT NOT NULL REFERENCES bundles(id) ON DELETE CASCADE,
        product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
        qty        NUMERIC(14,2) NOT NULL CHECK (qty > 0)
      )`;
      await sql`CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        expires_at TIMESTAMPTZ NOT NULL
      )`;
      await sql`CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions (expires_at)`;
      await sql`CREATE TABLE IF NOT EXISTS login_failures (
        id           BIGSERIAL PRIMARY KEY,
        ip_hash      TEXT NOT NULL,
        attempted_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;
      await sql`CREATE INDEX IF NOT EXISTS login_failures_lookup_idx ON login_failures (ip_hash, attempted_at)`;
    })().catch((e) => {
      _ready = null;
      throw e;
    });
  }
  return _ready;
}
