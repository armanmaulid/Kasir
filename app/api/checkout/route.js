import { staffRoute, reject } from '@/server/http.js';
import { parseItems, requestIdOf } from '@/server/validate.js';
import { sell, findSale } from '@/server/stock.js';

// body: { items: [{ type: 'product' | 'bundle', id, qty }], paid?: number, payment?: 'tunai' | 'transfer', requestId?: string }
// requestId sama = percobaan yang sama: kalau sudah tersimpan, dikembalikan lagi tanpa mengurangi stok.
export const POST = staffRoute(async ({ req, user }) => {
  const b = await req.json();
  const items = parseItems(b.items);
  if (!items) reject('Data keranjang tidak valid');
  const payment = b.payment === 'transfer' ? 'transfer' : 'tunai';
  const paid = payment === 'transfer' || b.paid === null || b.paid === undefined || b.paid === '' ? null : Number(b.paid);
  if (paid !== null && (!Number.isFinite(paid) || paid < 0 || paid >= 1e12)) reject('Nominal uang tidak valid');
  const requestId = requestIdOf(b.requestId, 8);

  // Penjualan yang sudah tersimpan hanya dicari kalau penyimpanan ditolak, supaya pembayaran biasa tetap satu query.
  // Request_id yang sama dua kali selalu ditolak database (indeks unik), jadi stok tidak mungkin berkurang dua kali.
  let result;
  try {
    result = await sell({ items, paid, payment, user, requestId });
  } catch (e) {
    const saved = await findSale({ requestId, user });
    if (saved) return repeated(saved);
    throw e;
  }
  if (result?.sale) return { sale: result.sale, paid };
  const saved = await findSale({ requestId, user });
  if (saved) return repeated(saved);
  if (result?.short) reject('Uang diterima kurang dari total. Periksa harga terbaru.', 409);
  reject('Stok tidak cukup, atau barang/paket sudah dihapus. Muat ulang daftar.', 409);
});

function repeated({ paid, request, voided, ...sale }) {
  if (voided) reject('Transaksi sebelumnya sudah dibatalkan admin. Tekan tombol bayar lagi untuk mencatat transaksi baru.', 409, 'VOIDED');
  return { sale, paid, repeated: true, sold: request };
}
