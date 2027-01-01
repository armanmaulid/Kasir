import { db } from '@/server/db.js';
import { adminRoute, reject } from '@/server/http.js';
import { parseBundle, requireId } from '@/server/validate.js';
import { updateBundle } from '@/server/catalog.js';

export const PUT = adminRoute(async ({ req, params }) => {
  const id = requireId(params.id);
  const bundle = parseBundle(await req.json());
  let saved;
  try {
    saved = await updateBundle(id, bundle);
  } catch (e) {
    if (e?.code === '23503') reject('Ada barang dalam paket yang sudah dihapus. Muat ulang halaman.', 409);
    throw e;
  }
  if (!saved) reject('Paket tidak ditemukan', 404);
  return saved;
});

export const DELETE = adminRoute(async ({ params }) => {
  await db()`DELETE FROM bundles WHERE id = ${requireId(params.id)}`;
  return { ok: true };
});
