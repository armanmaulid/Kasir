import { db } from '@/server/db.js';
import { adminRoute, reject } from '@/server/http.js';
import { parseProduct, requireId, requestIdOf } from '@/server/validate.js';
import { updateProduct } from '@/server/catalog.js';
import { restock } from '@/server/stock.js';

const NOT_FOUND = 'Barang tidak ditemukan';

export const PUT = adminRoute(async ({ req, params }) => {
  const id = requireId(params.id);
  const product = await updateProduct(id, parseProduct(await req.json()));
  if (!product) reject(NOT_FOUND, 404);
  return { product };
});

// Tambah stok: body { add: number, requestId?: string }
export const PATCH = adminRoute(async ({ req, params }) => {
  const id = requireId(params.id);
  const b = await req.json();
  const add = Number(b.add);
  if (!Number.isFinite(add) || add <= 0) reject('Jumlah stok tidak valid');
  const result = await restock({ id, add, requestId: requestIdOf(b.requestId) });
  if (!result) reject(NOT_FOUND, 404);
  return result;
});

export const DELETE = adminRoute(async ({ params }) => {
  const id = requireId(params.id);
  try {
    await db()`DELETE FROM products WHERE id = ${id}`;
  } catch (e) {
    if (e?.code === '23503') reject('Barang ini dipakai di sebuah paket. Hapus paketnya dulu.', 409);
    throw e;
  }
  return { ok: true };
});
