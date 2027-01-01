import { db, TZ } from '@/server/db.js';
import { staffRoute, reject } from '@/server/http.js';

const LIMITS = { day: 31, week: 26, month: 24, year: 10 };

function endOf(period, start) {
  const [y, m, d] = start.split('-').map(Number);
  const end = period === 'day' ? Date.UTC(y, m - 1, d)
    : period === 'week' ? Date.UTC(y, m - 1, d + 6)
    : period === 'month' ? Date.UTC(y, m, 0)
    : Date.UTC(y, 11, 31);
  return new Date(end).toISOString().slice(0, 10);
}

// GET /api/reports?period=day|week|month|year
// Rekap omzet per periode (minggu mulai hari Senin), zona waktu toko. Periode tanpa penjualan tidak ditampilkan.
export const GET = staffRoute(async ({ req }) => {
  const period = new URL(req.url).searchParams.get('period') || 'day';
  if (!LIMITS[period]) reject('Periode tidak valid');
  const rows = await db()`
    SELECT to_char(d, 'YYYY-MM-DD') AS start, count(*)::int AS count, sum(total)::float8 AS total
    FROM (
      SELECT date_trunc(${period}::text, created_at AT TIME ZONE ${TZ}::text) AS d, total FROM sales WHERE NOT voided
    ) s
    GROUP BY d ORDER BY d DESC LIMIT ${LIMITS[period]}`;
  return { period, rows: rows.map((r) => ({ start: r.start, end: endOf(period, r.start), count: r.count, total: r.total })) };
});
