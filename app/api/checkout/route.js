import { ensureSchema } from '../../../lib/db.js';
import { requireAuth, getUser, fail } from '../../../lib/auth.js';
import { parseItems, sell } from '../../../lib/stock.js';

export const dynamic = 'force-dynamic';

// body: { items: [{ type: 'product' | 'bundle', id, qty }], paid?: number, payment?: 'tunai' | 'transfer' }
export async function POST(req) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    await ensureSchema();
    const b = await req.json();
    const items = parseItems(b.items);
    if (!items) return Response.json({ error: 'Data keranjang tidak valid' }, { status: 400 });
    const payment = b.payment === 'transfer' ? 'transfer' : 'tunai';
    const paid = payment === 'transfer' || b.paid === null || b.paid === undefined || b.paid === '' ? null : Number(b.paid);
    if (paid !== null && (!Number.isFinite(paid) || paid < 0 || paid >= 1e12)) {
      return Response.json({ error: 'Nominal uang tidak valid' }, { status: 400 });
    }
    const r = await sell({ items, paid, payment, user: await getUser(req) });
    if (r?.short) return Response.json({ error: 'Uang diterima kurang dari total. Periksa harga terbaru.' }, { status: 409 });
    if (!r?.sale) return Response.json({ error: 'Stok tidak cukup, atau barang/paket sudah dihapus. Muat ulang daftar.' }, { status: 409 });
    return Response.json({ sale: r.sale, paid });
  } catch (e) {
    return fail(e);
  }
}
