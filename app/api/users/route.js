import { db } from '@/server/db.js';
import { adminRoute, reject } from '@/server/http.js';
import { hashPassword, normalizeEmail, endOtherSessions } from '@/server/auth.js';
import { requireId } from '@/server/validate.js';

export const GET = adminRoute(async () => ({
  users: await db()`SELECT id::text AS id, name, email, role FROM users ORDER BY role, lower(name)`
}));

// Tambah pengguna, atau ganti password (body { id, password })
export const POST = adminRoute(async ({ req }) => {
  const b = await req.json();
  const password = String(b.password ?? '');
  if (password.length < 8 || password.length > 200) reject('Password minimal 8 karakter');
  if (b.id) {
    const id = requireId(b.id);
    await db()`UPDATE users SET password = ${hashPassword(password)} WHERE id = ${id}`;
    await endOtherSessions(req, id); // perangkat lain yang memakai akun itu harus login ulang
    return { ok: true };
  }
  const name = String(b.name ?? '').trim();
  const email = normalizeEmail(b.email);
  const role = b.role === 'admin' ? 'admin' : 'kasir';
  if (!name || name.length > 60 || !email.includes('@') || email.length > 254) reject('Nama atau email tidak valid');
  const rows = await db()`INSERT INTO users (name, email, password, role) VALUES (${name}, ${email}, ${hashPassword(password)}, ${role})
    ON CONFLICT (email) DO NOTHING RETURNING id`;
  if (!rows.length) reject('Email itu sudah dipakai', 409);
  return Response.json({ ok: true }, { status: 201 });
});

export const DELETE = adminRoute(async ({ req, user }) => {
  const id = requireId(new URL(req.url).searchParams.get('id'));
  if (id === user.id) reject('Tidak bisa menghapus akun yang sedang dipakai', 409);
  // Syarat "pemanggil masih admin" mencegah dua admin saling menghapus
  await db()`DELETE FROM users WHERE id = ${id} AND EXISTS (
    SELECT 1 FROM users WHERE id = ${user.id} AND role = 'admin' FOR UPDATE)`;
  return { ok: true };
});
