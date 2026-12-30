import { createHash } from 'node:crypto';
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

// Struktur database. Hanya menambah, data lama tetap. Boleh diubah: versinya dihitung dari isi daftar ini.
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS products (
    id         BIGSERIAL PRIMARY KEY,
    name       TEXT NOT NULL,
    price      NUMERIC(14,2) NOT NULL CHECK (price >= 0),
    unit       TEXT NOT NULL DEFAULT 'pcs',
    stock      NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (stock >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS sales (
    id         BIGSERIAL PRIMARY KEY,
    total      NUMERIC(14,2) NOT NULL,
    paid       NUMERIC(14,2),
    items      JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS settings (
    id          INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    name        TEXT NOT NULL DEFAULT 'MULIA STORE',
    description TEXT NOT NULL DEFAULT '',
    phone       TEXT NOT NULL DEFAULT ''
  )`,
  `INSERT INTO settings (id) VALUES (1) ON CONFLICT DO NOTHING`,
  `CREATE TABLE IF NOT EXISTS bundles (
    id         BIGSERIAL PRIMARY KEY,
    name       TEXT NOT NULL,
    price      NUMERIC(14,2) NOT NULL CHECK (price >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS bundle_items (
    id         BIGSERIAL PRIMARY KEY,
    bundle_id  BIGINT NOT NULL REFERENCES bundles(id) ON DELETE CASCADE,
    product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    qty        NUMERIC(14,2) NOT NULL CHECK (qty > 0)
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions (expires_at)`,
  `CREATE TABLE IF NOT EXISTS login_failures (
    id           BIGSERIAL PRIMARY KEY,
    ip_hash      TEXT NOT NULL,
    attempted_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS login_failures_lookup_idx ON login_failures (ip_hash, attempted_at)`,
  // Pengguna (admin / kasir), supplier, pesanan online. Hanya menambah, data lama tetap.
  `CREATE TABLE IF NOT EXISTS users (
    id         BIGSERIAL PRIMARY KEY,
    name       TEXT NOT NULL,
    email      TEXT NOT NULL UNIQUE,
    password   TEXT NOT NULL,
    role       TEXT NOT NULL CHECK (role IN ('admin', 'kasir')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `ALTER TABLE sessions ADD COLUMN IF NOT EXISTS user_id BIGINT REFERENCES users(id) ON DELETE CASCADE`,
  `CREATE TABLE IF NOT EXISTS suppliers (
    id      BIGSERIAL PRIMARY KEY,
    name    TEXT NOT NULL,
    contact TEXT NOT NULL DEFAULT '',
    phone   TEXT NOT NULL DEFAULT '',
    email   TEXT NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    note    TEXT NOT NULL DEFAULT ''
  )`,
  `ALTER TABLE products
    ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS barcode     TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS image_url   TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS cost        NUMERIC(14,2) NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS min_stock   NUMERIC(14,2) NOT NULL DEFAULT 5,
    ADD COLUMN IF NOT EXISTS supplier_id BIGINT REFERENCES suppliers(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS visible     BOOLEAN NOT NULL DEFAULT TRUE`,
  `ALTER TABLE settings
    ADD COLUMN IF NOT EXISTS address  TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS whatsapp TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS email    TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS hours    TEXT NOT NULL DEFAULT ''`,
  `ALTER TABLE sales
    ADD COLUMN IF NOT EXISTS cashier_id   BIGINT REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS cashier_name TEXT NOT NULL DEFAULT '',
    ADD COLUMN IF NOT EXISTS payment      TEXT NOT NULL DEFAULT 'tunai',
    ADD COLUMN IF NOT EXISTS cost         NUMERIC(14,2),
    ADD COLUMN IF NOT EXISTS need         JSONB,
    ADD COLUMN IF NOT EXISTS voided       BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS request_id   TEXT,
    ADD COLUMN IF NOT EXISTS request      JSONB`,
  // Satu request_id hanya boleh jadi satu penjualan, jadi Checkout yang diulang tidak tercatat dua kali.
  `CREATE UNIQUE INDEX IF NOT EXISTS sales_request_idx ON sales (request_id)`,
  `CREATE TABLE IF NOT EXISTS product_images (
    id         BIGSERIAL PRIMARY KEY,
    mime       TEXT NOT NULL,
    data       BYTEA NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id         BIGSERIAL PRIMARY KEY,
    code       TEXT NOT NULL UNIQUE,
    name       TEXT NOT NULL,
    phone      TEXT NOT NULL,
    address    TEXT NOT NULL DEFAULT '',
    delivery   TEXT NOT NULL,
    payment    TEXT NOT NULL,
    total      NUMERIC(14,2) NOT NULL,
    cost       NUMERIC(14,2) NOT NULL,
    items      JSONB NOT NULL,
    need       JSONB NOT NULL,
    status     TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'done', 'cancelled')),
    ip_hash    TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  // Sama seperti penjualan: pesanan atau tambah stok yang dikirim ulang tidak tercatat dua kali.
  `ALTER TABLE orders
    ADD COLUMN IF NOT EXISTS request_id TEXT,
    ADD COLUMN IF NOT EXISTS request    JSONB`,
  `CREATE UNIQUE INDEX IF NOT EXISTS orders_request_idx ON orders (request_id)`,
  `CREATE TABLE IF NOT EXISTS restocks (
    request_id TEXT PRIMARY KEY,
    product_id BIGINT NOT NULL,
    qty        NUMERIC NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
];
const VERSION = createHash('sha256').update(SCHEMA.join('\n')).digest('hex').slice(0, 16);

// Biasanya cukup satu query: kalau versinya sudah sama, tidak ada yang perlu dibuat.
// Dulu semua perintah di atas dijalankan satu per satu setiap server baru bangun, dan itu yang membuat lambat.
async function migrate() {
  const sql = db();
  try {
    const [row] = await sql`SELECT version FROM schema_version WHERE id = 1`;
    if (row?.version === VERSION) return;
  } catch (e) {
    if (e.code !== '42P01') throw e; // 42P01 = tabel belum ada
  }
  for (const statement of SCHEMA) await sql.query(statement);
  await sql`CREATE TABLE IF NOT EXISTS schema_version (id INT PRIMARY KEY, version TEXT NOT NULL)`;
  await sql`INSERT INTO schema_version (id, version) VALUES (1, ${VERSION}) ON CONFLICT (id) DO UPDATE SET version = EXCLUDED.version`;
}

export async function ensureSchema() {
  if (!_ready) {
    _ready = migrate().catch((e) => {
      _ready = null;
      throw e;
    });
  }
  return _ready;
}
