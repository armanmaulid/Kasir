import { db, TZ } from '@/server/db.js';
import { staffRoute } from '@/server/http.js';

// Pesanan online yang belum diproses.
export const GET = staffRoute(async () => ({
  orders: await db()`
    SELECT id::text AS id, code, name, phone, address, delivery, payment, total::float8 AS total, items,
           to_char(created_at AT TIME ZONE ${TZ}::text, 'YYYY-MM-DD"T"HH24:MI:SS') AS at
    FROM orders WHERE status = 'new' ORDER BY created_at LIMIT 200`
}));
