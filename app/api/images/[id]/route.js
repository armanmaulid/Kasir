import { db, ensureSchema } from '../../../../lib/db.js';
import { fail } from '../../../../lib/auth.js';

export const dynamic = 'force-dynamic';

// Foto barang (dipakai juga oleh toko online, jadi tanpa login). Satu id tidak pernah berubah isinya.
export async function GET(req, { params }) {
  try {
    const { id } = await params;
    if (!/^\d{1,18}$/.test(id)) return new Response('Tidak ada', { status: 404 });
    await ensureSchema();
    const [row] = await db()`SELECT mime, encode(data, 'base64') AS data FROM product_images WHERE id = ${id}`;
    if (!row) return new Response('Tidak ada', { status: 404 });
    return new Response(Buffer.from(row.data, 'base64'), {
      headers: {
        'Content-Type': row.mime,
        'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable', // disimpan di browser dan CDN
        'X-Content-Type-Options': 'nosniff'
      }
    });
  } catch (e) {
    return fail(e);
  }
}
