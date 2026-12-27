import { db, ensureSchema } from '../../../../lib/db.js';
import { requireAdmin, fail } from '../../../../lib/auth.js';
import { RESTORE } from '../../../../lib/restore.js';

export const dynamic = 'force-dynamic';

// Batalkan transaksi (admin): stok kembali, tidak dihitung di laporan
export async function DELETE(req, { params }) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  try {
    const { id } = await params;
    if (!/^\d{1,18}$/.test(id)) return Response.json({ error: 'ID tidak valid' }, { status: 400 });
    await ensureSchema();
    const [r] = await db().query(`
      WITH x AS (UPDATE sales SET voided = true WHERE id = $1 AND NOT voided AND need IS NOT NULL RETURNING need),
      r AS (${RESTORE} RETURNING p.id)
      SELECT count(*)::int AS n FROM x`, [id]);
    if (!r.n) return Response.json({ error: 'Transaksi tidak bisa dibatalkan' }, { status: 409 });
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
