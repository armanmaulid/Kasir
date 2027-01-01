import { db } from '@/server/db.js';
import { adminRoute, reject } from '@/server/http.js';
import { requireId, text } from '@/server/validate.js';

const FIELDS = ['name', 'contact', 'phone', 'email', 'address', 'note'];

export const GET = adminRoute(async () => ({
  suppliers: await db()`SELECT id::text AS id, name, contact, phone, email, address, note FROM suppliers ORDER BY lower(name)`
}));

// Tambah (tanpa id) atau ubah (dengan id)
export const POST = adminRoute(async ({ req }) => {
  const b = await req.json();
  const values = FIELDS.map((k) => text(b[k], 300));
  if (!values[0]) reject('Nama supplier wajib diisi');
  if (b.id) {
    await db().query(`UPDATE suppliers SET ${FIELDS.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${FIELDS.length + 1}`,
      [...values, requireId(b.id)]);
  } else {
    await db().query(`INSERT INTO suppliers (${FIELDS.join(', ')}) VALUES (${FIELDS.map((_, i) => '$' + (i + 1)).join(', ')})`, values);
  }
  return { ok: true };
});

export const DELETE = adminRoute(async ({ req }) => {
  const id = requireId(new URL(req.url).searchParams.get('id'));
  await db()`DELETE FROM suppliers WHERE id = ${id}`;
  return { ok: true };
});
