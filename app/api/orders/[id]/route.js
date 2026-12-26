import { db, ensureSchema } from '../../../../lib/db.js';
import { requireAuth, getUser, fail } from '../../../../lib/auth.js';
import { RESTORE } from '../../../../lib/restore.js';

export const dynamic = 'force-dynamic';

// body: { action: 'done' | 'cancel' }. Membatalkan hanya boleh admin.
export async function POST(req, { params }) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    const { id } = await params;
    if (!/^\d{1,18}$/.test(id)) return Response.json({ error: 'ID tidak valid' }, { status: 400 });
    await ensureSchema();
    const user = await getUser(req);
    const { action } = await req.json();
    let r;
    if (action === 'done') {
      [r] = await db().query(`
        WITH x AS (UPDATE orders SET status = 'done' WHERE id = $1 AND status = 'new' RETURNING *),
        s AS (INSERT INTO sales (total, paid, items, cost, need, cashier_id, cashier_name, payment)
              SELECT total, NULL, items, cost, need, $2::bigint, $3::text, payment FROM x RETURNING id)
        SELECT count(*)::int AS n FROM s`, [id, user.id, user.name]);
    } else if (action === 'cancel') {
      if (user.role !== 'admin') return Response.json({ error: 'Hanya admin yang boleh membatalkan.' }, { status: 403 });
      [r] = await db().query(`
        WITH x AS (UPDATE orders SET status = 'cancelled' WHERE id = $1 AND status = 'new' RETURNING need),
        r AS (${RESTORE} RETURNING p.id)
        SELECT count(*)::int AS n FROM x`, [id]);
    } else {
      return Response.json({ error: 'Aksi tidak dikenal' }, { status: 400 });
    }
    if (!r.n) return Response.json({ error: 'Pesanan sudah diproses orang lain.' }, { status: 409 });
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
