import { db, TZ } from '@/server/db.js';
import { staffRoute, reject } from '@/server/http.js';

const YMD = /^\d{4}-\d{2}-\d{2}$/;
const MAX = 500;

// GET /api/sales/list?from=YYYY-MM-DD&to=YYYY-MM-DD  (tanggal menurut zona waktu toko, batas ikut dihitung)
export const GET = staffRoute(async ({ req }) => {
  const sp = new URL(req.url).searchParams;
  const from = sp.get('from') || '';
  const to = sp.get('to') || '';
  if (!YMD.test(from) || !YMD.test(to)) reject('Tanggal tidak valid');
  // Batas dihitung sebagai jam, bukan mengubah tiap baris jadi tanggal, supaya indeks created_at terpakai.
  const sales = await db()`
    SELECT id::text AS id, total::float8 AS total, paid::float8 AS paid, items, cashier_name, payment,
           (need IS NOT NULL) AS can_void,
           to_char(created_at AT TIME ZONE ${TZ}::text, 'YYYY-MM-DD"T"HH24:MI:SS') AS at
    FROM sales
    WHERE created_at >= (${from}::date)::timestamp AT TIME ZONE ${TZ}::text
      AND created_at < (${to}::date + 1)::timestamp AT TIME ZONE ${TZ}::text
      AND NOT voided
    ORDER BY created_at DESC LIMIT ${MAX}`;
  return { sales, truncated: sales.length >= MAX };
});
