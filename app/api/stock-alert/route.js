import { db } from '@/server/db.js';
import { adminRoute } from '@/server/http.js';

// Jumlah barang habis dan menipis, untuk tanda peringatan admin.
export const GET = adminRoute(async () => {
  const [row] = await db()`
    SELECT count(*) FILTER (WHERE stock <= 0)::int AS habis, count(*) FILTER (WHERE stock > 0)::int AS menipis
    FROM products WHERE stock <= min_stock`;
  return row;
});
