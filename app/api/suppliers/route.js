import { db, ensureSchema } from '../../../lib/db.js';
import { requireAdmin, fail } from '../../../lib/auth.js';

export const dynamic = 'force-dynamic';
const FIELDS = ['name', 'contact', 'phone', 'email', 'address', 'note'];

export async function GET(req) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  try {
    await ensureSchema();
    return Response.json({ suppliers: await db()`SELECT id::text AS id, name, contact, phone, email, address, note FROM suppliers ORDER BY lower(name)` });
  } catch (e) {
    return fail(e);
  }
}

// Tambah (tanpa id) atau ubah (dengan id)
export async function POST(req) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  try {
    await ensureSchema();
    const b = await req.json();
    const v = FIELDS.map((k) => String(b[k] ?? '').trim().slice(0, 300));
    if (!v[0]) return Response.json({ error: 'Nama supplier wajib diisi' }, { status: 400 });
    if (b.id && !/^\d{1,18}$/.test(String(b.id))) return Response.json({ error: 'ID tidak valid' }, { status: 400 });
    if (b.id) await db().query('UPDATE suppliers SET name=$1, contact=$2, phone=$3, email=$4, address=$5, note=$6 WHERE id=$7', [...v, b.id]);
    else await db().query('INSERT INTO suppliers (name, contact, phone, email, address, note) VALUES ($1,$2,$3,$4,$5,$6)', v);
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  try {
    const id = new URL(req.url).searchParams.get('id') || '';
    if (!/^\d{1,18}$/.test(id)) return Response.json({ error: 'ID tidak valid' }, { status: 400 });
    await ensureSchema();
    await db()`DELETE FROM suppliers WHERE id = ${id}`;
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
