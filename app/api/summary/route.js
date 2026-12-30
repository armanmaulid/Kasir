import { db, ensureSchema, TZ } from '../../../lib/db.js';
import { requireAdmin, fail } from '../../../lib/auth.js';

export const dynamic = 'force-dynamic';

// Hari ini: per kasir, laba kotor, stok menipis
export async function GET(req) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  try {
    await ensureSchema();
    const [cashiers, low] = await Promise.all([db()`
      SELECT cashier_name AS name, count(*)::int AS count,
             coalesce(sum(total) FILTER (WHERE payment = 'tunai'), 0)::float8 AS cash,
             coalesce(sum(total) FILTER (WHERE payment = 'transfer'), 0)::float8 AS transfer,
             coalesce(sum(total - cost), 0)::float8 AS profit
      FROM sales
      WHERE NOT voided AND (created_at AT TIME ZONE ${TZ}::text)::date = (now() AT TIME ZONE ${TZ}::text)::date
      GROUP BY cashier_id, cashier_name ORDER BY cashier_name`,
    db()`
      SELECT p.id::text AS id, p.name, p.unit, p.stock::float8 AS stock, s.name AS supplier, s.phone
      FROM products p LEFT JOIN suppliers s ON s.id = p.supplier_id
      WHERE p.stock <= p.min_stock ORDER BY p.stock LIMIT 50`]);
    return Response.json({ cashiers, low });
  } catch (e) {
    return fail(e);
  }
}
