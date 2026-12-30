import { db, ensureSchema, TZ } from '../../../lib/db.js';
import { requireAuth, fail } from '../../../lib/auth.js';

export const dynamic = 'force-dynamic';

// Rekap penjualan hari ini (zona waktu toko).
export async function GET(req) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    await ensureSchema();
    const sql = db();
    const [[sum], recent] = await Promise.all([sql`
      SELECT count(*)::int AS count, coalesce(sum(total), 0)::float8 AS total
      FROM sales
      WHERE NOT voided AND created_at >= date_trunc('day', now() AT TIME ZONE ${TZ}::text) AT TIME ZONE ${TZ}::text`,
    sql`
      SELECT id::text AS id, total::float8 AS total,
             to_char(created_at AT TIME ZONE ${TZ}::text, 'HH24:MI') AS time
      FROM sales
      WHERE NOT voided AND created_at >= date_trunc('day', now() AT TIME ZONE ${TZ}::text) AT TIME ZONE ${TZ}::text
      ORDER BY created_at DESC LIMIT 8`]);
    return Response.json({ count: sum.count, total: sum.total, recent });
  } catch (e) {
    return fail(e);
  }
}
