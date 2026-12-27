import { db, ensureSchema, TZ } from '../../../lib/db.js';
import { requireAuth, fail } from '../../../lib/auth.js';

export const dynamic = 'force-dynamic';

const LIMITS = { day: 31, week: 26, month: 24, year: 10 };

function endOf(period, start) {
  const [y, m, d] = start.split('-').map(Number);
  let e;
  if (period === 'day') e = new Date(Date.UTC(y, m - 1, d));
  else if (period === 'week') e = new Date(Date.UTC(y, m - 1, d + 6));
  else if (period === 'month') e = new Date(Date.UTC(y, m, 0));
  else e = new Date(Date.UTC(y, 11, 31));
  return e.toISOString().slice(0, 10);
}

// GET /api/reports?period=day|week|month|year
// Rekap omzet per periode (minggu mulai hari Senin), zona waktu toko. Periode tanpa penjualan tidak ditampilkan.
export async function GET(req) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    const period = new URL(req.url).searchParams.get('period') || 'day';
    if (!LIMITS[period]) return Response.json({ error: 'Periode tidak valid' }, { status: 400 });
    await ensureSchema();
    const rows = await db()`
      SELECT to_char(d, 'YYYY-MM-DD') AS start, count(*)::int AS count, sum(total)::float8 AS total
      FROM (
        SELECT date_trunc(${period}::text, created_at AT TIME ZONE ${TZ}::text) AS d, total FROM sales WHERE NOT voided
      ) s
      GROUP BY d ORDER BY d DESC LIMIT ${LIMITS[period]}`;
    return Response.json({
      period,
      rows: rows.map((r) => ({ start: r.start, end: endOf(period, r.start), count: r.count, total: r.total }))
    });
  } catch (e) {
    return fail(e);
  }
}
