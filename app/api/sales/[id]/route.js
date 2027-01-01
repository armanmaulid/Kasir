import { adminRoute, reject } from '@/server/http.js';
import { requireId } from '@/server/validate.js';
import { voidSale } from '@/server/stock.js';

// Batalkan transaksi (admin): stok kembali, tidak dihitung di laporan.
export const DELETE = adminRoute(async ({ params }) => {
  if (!(await voidSale(requireId(params.id)))) reject('Transaksi tidak bisa dibatalkan', 409);
  return { ok: true };
});
