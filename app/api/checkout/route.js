import { ensureSchema } from '../../../lib/db.js';
import { requireAuth, getUser, fail } from '../../../lib/auth.js';
import { parseItems, sell, findSale } from '../../../lib/stock.js';

export const dynamic = 'force-dynamic';

// body: { items: [{ type: 'product' | 'bundle', id, qty }], paid?: number, payment?: 'tunai' | 'transfer', requestId?: string }
// requestId sama = percobaan yang sama: kalau sudah tersimpan, dikembalikan lagi tanpa mengurangi stok.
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
    const user = await getUser(req);
    const requestId = /^[A-Za-z0-9-]{8,64}$/.test(b.requestId) ? b.requestId : null;
    const before = await findSale({ requestId, user });
    if (before) return repeated(before);
    let r;
    try {
      r = await sell({ items, paid, payment, user, requestId });
    } catch (e) {
      // Dua request bersamaan: yang kalah gagal utuh (stok tidak berubah), kembalikan hasil yang menang.
      const won = await findSale({ requestId, user });
      if (won) return repeated(won);
      throw e;
    }
    if (!r?.sale) {
      const won = await findSale({ requestId, user });
      if (won) return repeated(won);
    }
    if (r?.short) return Response.json({ error: 'Uang diterima kurang dari total. Periksa harga terbaru.' }, { status: 409 });
    if (!r?.sale) return Response.json({ error: 'Stok tidak cukup, atau barang/paket sudah dihapus. Muat ulang daftar.' }, { status: 409 });
    return Response.json({ sale: r.sale, paid });
  } catch (e) {
    return fail(e);
  }
}

function repeated({ paid, request, voided, ...sale }) {
  if (voided) {
    return Response.json({ error: 'Transaksi sebelumnya sudah dibatalkan admin. Tekan tombol bayar lagi untuk mencatat transaksi baru.', code: 'VOIDED' }, { status: 409 });
  }
  return Response.json({ sale, paid, repeated: true, sold: request });
}
