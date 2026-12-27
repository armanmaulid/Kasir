import { db, ensureSchema } from '../../../lib/db.js';
import { requireAdmin, getUser, getSessionToken, hashToken, hashPassword, normalizeEmail, fail } from '../../../lib/auth.js';

export const dynamic = 'force-dynamic';
const badPassword = (p) => p.length < 8 || p.length > 200;

export async function GET(req) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  try {
    return Response.json({ users: await db()`SELECT id::text AS id, name, email, role FROM users ORDER BY role, lower(name)` });
  } catch (e) {
    return fail(e);
  }
}

// Tambah pengguna, atau ganti password (body { id, password })
export async function POST(req) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  try {
    await ensureSchema();
    const b = await req.json();
    const password = String(b.password ?? '');
    if (badPassword(password)) return Response.json({ error: 'Password minimal 8 karakter' }, { status: 400 });
    if (b.id) {
      if (!/^\d{1,18}$/.test(String(b.id))) return Response.json({ error: 'ID tidak valid' }, { status: 400 });
      await db()`UPDATE users SET password = ${hashPassword(password)} WHERE id = ${b.id}`;
      // Perangkat lain yang memakai akun itu harus login ulang
      await db()`DELETE FROM sessions WHERE user_id = ${b.id} AND token_hash <> ${hashToken(getSessionToken(req))}`;
      return Response.json({ ok: true });
    }
    const name = String(b.name ?? '').trim();
    const email = normalizeEmail(b.email);
    const role = b.role === 'admin' ? 'admin' : 'kasir';
    if (!name || name.length > 60 || !email.includes('@') || email.length > 254) {
      return Response.json({ error: 'Nama atau email tidak valid' }, { status: 400 });
    }
    const rows = await db()`INSERT INTO users (name, email, password, role) VALUES (${name}, ${email}, ${hashPassword(password)}, ${role})
      ON CONFLICT (email) DO NOTHING RETURNING id`;
    if (!rows.length) return Response.json({ error: 'Email itu sudah dipakai' }, { status: 409 });
    return Response.json({ ok: true }, { status: 201 });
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
    const me = await getUser(req);
    if (id === me.id) return Response.json({ error: 'Tidak bisa menghapus akun yang sedang dipakai' }, { status: 409 });
    // Syarat "pemanggil masih admin" mencegah dua admin saling menghapus
    await db()`DELETE FROM users WHERE id = ${id} AND EXISTS (
      SELECT 1 FROM users WHERE id = ${me.id} AND role = 'admin' FOR UPDATE)`;
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
