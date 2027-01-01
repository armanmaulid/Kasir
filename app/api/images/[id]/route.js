import { db } from '@/server/db.js';
import { publicRoute } from '@/server/http.js';
import { isId } from '@/server/validate.js';

const notFound = () => new Response('Tidak ada', { status: 404 });

// Foto barang (dipakai juga oleh toko online, jadi tanpa login). Satu id tidak pernah berubah isinya.
export const GET = publicRoute(async ({ params }) => {
  if (!isId(params.id)) return notFound();
  const [row] = await db()`SELECT mime, encode(data, 'base64') AS data FROM product_images WHERE id = ${params.id}`;
  if (!row) return notFound();
  return new Response(Buffer.from(row.data, 'base64'), {
    headers: {
      'Content-Type': row.mime,
      'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable', // disimpan di browser dan CDN
      'X-Content-Type-Options': 'nosniff'
    }
  });
});
