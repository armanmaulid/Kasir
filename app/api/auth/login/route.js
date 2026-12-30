import { randomBytes } from 'node:crypto';
import { db, ensureSchema } from '../../../../lib/db.js';
import {
  fail, ensureFirstAdmin, passwordMatches, normalizeEmail, clientIpHash, hashToken, sessionCookie,
  SESSION_HOURS, MAX_LOGIN_FAILURES
} from '../../../../lib/auth.js';

export const dynamic = 'force-dynamic';

const WINDOW_MINUTES = 10;

export async function POST(req) {
  try {
    await ensureSchema();
    if (!(await ensureFirstAdmin())) {
      return Response.json({ error: 'Login belum dikonfigurasi di server (APP_EMAIL / APP_PASSWORD).' }, { status: 503 });
    }
    const sql = db();
    const body = await req.json().catch(() => ({}));
    const email = String(body.email ?? '').trim();
    const password = String(body.password ?? '');
    const ipHash = clientIpHash(req, normalizeEmail(email));

    // Bersihkan catatan lama supaya tabel tidak membengkak.
    const [, [attempts]] = await Promise.all([
    sql`DELETE FROM login_failures WHERE attempted_at < now() - interval '1 day'`,
    sql`
      SELECT count(*)::int AS n FROM login_failures
      WHERE ip_hash = ${ipHash} AND attempted_at > now() - (${WINDOW_MINUTES}::int * interval '1 minute')`]);
    if (attempts.n >= MAX_LOGIN_FAILURES) {
      return Response.json(
        { error: 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.' },
        { status: 429 }
      );
    }

    if (!email || !password) {
      return Response.json({ error: 'Email dan password wajib diisi.' }, { status: 400 });
    }
    if (email.length > 254 || password.length > 200) {
      return Response.json({ error: 'Email atau password tidak valid.' }, { status: 400 });
    }
    const [user] = await sql`SELECT id, password FROM users WHERE email = ${normalizeEmail(email)}`;
    if (!user || !passwordMatches(password, user.password)) {
      await sql`INSERT INTO login_failures (ip_hash) VALUES (${ipHash})`;
      const [{ n }] = await sql`
        SELECT count(*)::int AS n FROM login_failures
        WHERE ip_hash = ${ipHash} AND attempted_at > now() - (${WINDOW_MINUTES}::int * interval '1 minute')`;
      const left = Math.max(0, MAX_LOGIN_FAILURES - n);
      return Response.json(
        { error: left > 0 ? `Email atau password salah. Sisa ${left} percobaan sebelum dikunci sementara.` : 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.' },
        { status: left > 0 ? 401 : 429 }
      );
    }

    // Berhasil: hapus catatan gagal, bersihkan sesi kedaluwarsa, buat sesi baru.
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_HOURS * 3600 * 1000);
    await Promise.all([
      sql`DELETE FROM login_failures WHERE ip_hash = ${ipHash}`,
      sql`DELETE FROM sessions WHERE expires_at < now()`,
      sql`INSERT INTO sessions (token_hash, expires_at, user_id) VALUES (${hashToken(token)}, ${expiresAt}, ${user.id})`
    ]);

    return Response.json(
      { ok: true, expiresAt: expiresAt.toISOString() },
      { headers: { 'Set-Cookie': sessionCookie(req, token, SESSION_HOURS * 3600), 'Cache-Control': 'no-store' } }
    );
  } catch (e) {
    return fail(e);
  }
}
