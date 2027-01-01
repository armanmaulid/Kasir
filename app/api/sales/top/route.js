import { db } from '@/server/db.js';
import { staffRoute } from '@/server/http.js';

// Barang yang paling sering dibeli 30 hari terakhir (untuk filter "Terlaris").
export const GET = staffRoute(async () => {
  const rows = await db()`
    SELECT e->>'id' AS id, count(*)::int AS n
    FROM sales s, jsonb_array_elements(s.need) e
    WHERE NOT s.voided AND s.need IS NOT NULL AND s.created_at >= now() - interval '30 days'
    GROUP BY 1 ORDER BY n DESC, 1 LIMIT 24`;
  return { ids: rows.map((r) => r.id) };
});
