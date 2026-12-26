import { db, ensureSchema, TZ } from '../../../../lib/db.js';
import { requireAuth, fail } from '../../../../lib/auth.js';

export const dynamic = 'force-dynamic';

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const MAX = 500;

// GET /api/sales/list?from=YYYY-MM-DD&to=YYYY-MM-DD  (tanggal menurut zona waktu toko, batas ikut dihitung)
export async function GET(req) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    const sp = new URL(req.url).searchParams;
    const from = sp.get('from') || '';
    const to = sp.get('to') || '';
    if (!YMD.test(from) || !YMD.test(to)) return Response.json({ error: 'Tanggal tidak valid' }, { status: 400 });
    await ensureSchema();
    const rows = await db()`
      SELECT id::text AS id, total::float8 AS total, paid::float8 AS paid, items, cashier_name, payment,
             (need IS NOT NULL) AS can_void,
             to_char(created_at AT TIME ZONE ${TZ}::text, 'YYYY-MM-DD"T"HH24:MI:SS') AS at
      FROM sales
      WHERE (created_at AT TIME ZONE ${TZ}::text)::date BETWEEN ${from}::date AND ${to}::date AND NOT voided
      ORDER BY created_at DESC LIMIT ${MAX}`;
    return Response.json({ sales: rows, truncated: rows.length >= MAX });
  } catch (e) {
    return fail(e);
  }
}
