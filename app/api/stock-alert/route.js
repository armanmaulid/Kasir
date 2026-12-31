import { db, ensureSchema } from '../../../lib/db.js';
import { requireAdmin, fail } from '../../../lib/auth.js';

export const dynamic = 'force-dynamic';

// Jumlah barang habis dan menipis, untuk tanda peringatan admin.
export async function GET(req) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  try {
    await ensureSchema();
    const [row] = await db()`
      SELECT count(*) FILTER (WHERE stock <= 0)::int AS habis, count(*) FILTER (WHERE stock > 0)::int AS menipis
      FROM products WHERE stock <= min_stock`;
    return Response.json(row);
  } catch (e) {
    return fail(e);
  }
}
