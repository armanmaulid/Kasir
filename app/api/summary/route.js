import { db, TZ } from '@/server/db.js';
import { adminRoute } from '@/server/http.js';

// Hari ini per kasir, dengan laba kotor.
export const GET = adminRoute(async () => ({
  cashiers: await db()`
    SELECT cashier_name AS name, count(*)::int AS count,
           coalesce(sum(total) FILTER (WHERE payment = 'tunai'), 0)::float8 AS cash,
           coalesce(sum(total) FILTER (WHERE payment = 'transfer'), 0)::float8 AS transfer,
           coalesce(sum(total - cost), 0)::float8 AS profit
    FROM sales
    WHERE NOT voided AND created_at >= date_trunc('day', now() AT TIME ZONE ${TZ}::text) AT TIME ZONE ${TZ}::text
    GROUP BY cashier_id, cashier_name ORDER BY cashier_name`
}));
