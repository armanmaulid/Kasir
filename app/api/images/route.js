import { db } from '@/server/db.js';
import { adminRoute, reject } from '@/server/http.js';

const MAX_BYTES = 200 * 1024;

// Jenis ditentukan dari isi file, bukan dari header kiriman browser.
function mimeOf(b) {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}

// Simpan satu foto barang (sudah dikecilkan di browser). Body = isi file.
export const POST = adminRoute(async ({ req }) => {
  const data = Buffer.from(await req.arrayBuffer());
  const mime = mimeOf(data);
  if (!mime) reject('File harus berupa foto');
  if (data.length > MAX_BYTES) reject('Foto terlalu besar', 413);
  const sql = db();
  // Buang foto lama yang sudah tidak dipakai barang mana pun.
  await sql`DELETE FROM product_images i WHERE i.created_at < now() - interval '1 day'
    AND NOT EXISTS (SELECT 1 FROM products p WHERE p.image_url = '/api/images/' || i.id)`;
  const [row] = await sql`
    INSERT INTO product_images (mime, data) VALUES (${mime}, decode(${data.toString('base64')}, 'base64'))
    RETURNING id::text AS id`;
  return Response.json({ url: `/api/images/${row.id}` }, { status: 201 });
});
