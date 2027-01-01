import { createHash } from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import { SCHEMA } from './schema.js';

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
