import { db, ensureSchema } from '../../../../lib/db.js';
import { requireAuth, fail } from '../../../../lib/auth.js';

export const dynamic = 'force-dynamic';

// Barang yang paling sering dibeli 30 hari terakhir (untuk filter "Terlaris").
export async function GET(req) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    await ensureSchema();
    const rows = await db()`
      SELECT e->>'id' AS id, count(*)::int AS n
      FROM sales s, jsonb_array_elements(s.need) e
      WHERE NOT s.voided AND s.need IS NOT NULL AND s.created_at >= now() - interval '30 days'
      GROUP BY 1 ORDER BY n DESC, 1 LIMIT 24`;
    return Response.json({ ids: rows.map((r) => r.id) });
  } catch (e) {
    return fail(e);
  }
}
