import { adminRoute, reject } from '@/server/http.js';
import { parseBundle } from '@/server/validate.js';
import { insertBundle } from '@/server/catalog.js';

export const POST = adminRoute(async ({ req }) => {
  const bundle = parseBundle(await req.json());
  try {
    return Response.json(await insertBundle(bundle), { status: 201 });
  } catch (e) {
    if (e?.code === '23503') reject('Ada barang dalam paket yang sudah dihapus. Muat ulang halaman.', 409);
    throw e;
  }
});
