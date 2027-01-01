import { db } from '@/server/db.js';
import { publicRoute, reject } from '@/server/http.js';
import { ensureFirstAdmin, passwordMatches, normalizeEmail, clientIpHash, createSession } from '@/server/auth.js';

const WINDOW_MINUTES = 10;
const MAX_FAILURES = 8;
const LOCKED = 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.';

async function failures(ipHash) {
  const [{ n }] = await db()`
    SELECT count(*)::int AS n FROM login_failures
    WHERE ip_hash = ${ipHash} AND attempted_at > now() - (${WINDOW_MINUTES}::int * interval '1 minute')`;
  return n;
}

export const POST = publicRoute(async ({ req }) => {
  if (!(await ensureFirstAdmin())) reject('Login belum dikonfigurasi di server (APP_EMAIL / APP_PASSWORD).', 503);
  const sql = db();
  const body = await req.json().catch(() => ({}));
  const email = normalizeEmail(body.email);
  const password = String(body.password ?? '');
  const ipHash = clientIpHash(req, email);

  // Sekalian bersihkan catatan lama supaya tabel tidak membengkak.
  const [, tried] = await Promise.all([
    sql`DELETE FROM login_failures WHERE attempted_at < now() - interval '1 day'`,
    failures(ipHash)
  ]);
  if (tried >= MAX_FAILURES) reject(LOCKED, 429);
  if (!email || !password) reject('Email dan password wajib diisi.');
  if (email.length > 254 || password.length > 200) reject('Email atau password tidak valid.');

  const [user] = await sql`SELECT id, password FROM users WHERE email = ${email}`;
  if (!user || !passwordMatches(password, user.password)) {
    await sql`INSERT INTO login_failures (ip_hash) VALUES (${ipHash})`;
    const left = MAX_FAILURES - (await failures(ipHash));
    if (left <= 0) reject(LOCKED, 429);
    reject(`Email atau password salah. Sisa ${left} percobaan sebelum dikunci sementara.`, 401);
  }

  const [session] = await Promise.all([
    createSession(req, user.id),
    sql`DELETE FROM login_failures WHERE ip_hash = ${ipHash}`,
    sql`DELETE FROM sessions WHERE expires_at < now()`
  ]);
  return Response.json(
    { ok: true, expiresAt: session.expiresAt.toISOString() },
    { headers: { 'Set-Cookie': session.cookie, 'Cache-Control': 'no-store' } }
  );
});
