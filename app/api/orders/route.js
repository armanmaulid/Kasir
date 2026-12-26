import { db, ensureSchema, TZ } from '../../../lib/db.js';
import { requireAuth, fail } from '../../../lib/auth.js';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    await ensureSchema();
    const orders = await db()`
      SELECT id::text AS id, code, name, phone, address, delivery, payment, total::float8 AS total, items,
             to_char(created_at AT TIME ZONE ${TZ}::text, 'YYYY-MM-DD"T"HH24:MI:SS') AS at
      FROM orders WHERE status = 'new' ORDER BY created_at LIMIT 200`;
    return Response.json({ orders });
  } catch (e) {
    return fail(e);
  }
}
