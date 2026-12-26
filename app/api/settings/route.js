import { db, ensureSchema } from '../../../lib/db.js';
import { requireAuth, requireAdmin, fail } from '../../../lib/auth.js';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    await ensureSchema();
    const rows = await db()`SELECT name, description, phone, address, whatsapp, email, hours FROM settings WHERE id = 1`;
    return Response.json({ settings: rows[0] });
  } catch (e) {
    return fail(e);
  }
}

export async function PUT(req) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  try {
    await ensureSchema();
    const b = await req.json();
    const name = String(b.name || '').trim();
    const description = String(b.description || '').trim();
    const phone = String(b.phone || '').trim();
    const [address, whatsapp, email, hours] = ['address', 'whatsapp', 'email', 'hours'].map((k) => String(b[k] || '').trim().slice(0, 300));
    if (!name || name.length > 60) return Response.json({ error: 'Nama toko wajib diisi (maks. 60 huruf)' }, { status: 400 });
    if (description.length > 300) return Response.json({ error: 'Deskripsi maksimal 300 huruf' }, { status: 400 });
    if (phone.length > 30) return Response.json({ error: 'Nomor kontak terlalu panjang' }, { status: 400 });
    const rows = await db()`
      UPDATE settings SET name = ${name}, description = ${description}, phone = ${phone},
        address = ${address}, whatsapp = ${whatsapp}, email = ${email}, hours = ${hours}
      WHERE id = 1 RETURNING name, description, phone, address, whatsapp, email, hours`;
    return Response.json({ settings: rows[0] });
  } catch (e) {
    return fail(e);
  }
}
