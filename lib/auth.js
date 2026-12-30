import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { db, ensureSchema } from './db.js';

export const SESSION_COOKIE = 'kasir_session';
export const SESSION_HOURS = Number(process.env.SESSION_HOURS) > 0 ? Number(process.env.SESSION_HOURS) : 12;
export const MAX_LOGIN_FAILURES = 8;

export function sha256(value) {
  return createHash('sha256').update(String(value)).digest('hex');
}

export function hashToken(token) {
  return sha256(token);
}

export function normalizeEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(String(password), salt, 64).toString('hex')}`;
}

export function passwordMatches(password, stored) {
  const [salt, hash] = String(stored).split(':');
  return timingSafeEqual(scryptSync(String(password), salt, 64), Buffer.from(hash, 'hex'));
}

// Admin pertama dibuat dari APP_EMAIL / APP_PASSWORD, hanya selama belum ada pengguna.
export async function ensureFirstAdmin() {
  const email = normalizeEmail(process.env.APP_EMAIL);
  const password = String(process.env.APP_PASSWORD ?? '');
  const [{ n }] = await db()`SELECT count(*)::int AS n FROM users`;
  if (n > 0) return true;
  if (!email || !password) return false;
  await db()`INSERT INTO users (name, email, password, role)
    SELECT 'Admin', ${email}, ${hashPassword(password)}, 'admin'
    WHERE NOT EXISTS (SELECT 1 FROM users) ON CONFLICT (email) DO NOTHING`;
  return true;
}

export function clientIpHash(req, extra = '') {
  const fwd = req.headers.get('x-forwarded-for') || '';
  const ip = (fwd.split(',')[0] || req.headers.get('x-real-ip') || 'local').trim();
  return sha256(`ip:${ip}:${extra}`);
}

export function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (!k) continue;
    try { out[k] = decodeURIComponent(v); } catch { out[k] = v; }
  }
  return out;
}

export function getSessionToken(req) {
  return parseCookies(req.headers.get('cookie'))[SESSION_COOKIE] || '';
}

export function sessionCookie(req, token, maxAgeSeconds) {
  let secure = false;
  try {
    secure = req.headers.get('x-forwarded-proto') === 'https' || new URL(req.url).protocol === 'https:';
  } catch {}
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSeconds}${secure ? '; Secure' : ''}`;
}

// Pengguna pemilik sesi, atau null. Akun yang dihapus otomatis kehilangan sesinya.
const found = new WeakMap(); // satu permintaan = satu kali tanya ke database
export function getUser(req) {
  if (!found.has(req)) found.set(req, findUser(req));
  return found.get(req);
}

async function findUser(req) {
  const token = getSessionToken(req);
  if (!token) return null;
  await ensureSchema();
  const [user] = await db()`
    SELECT u.id::text AS id, u.name, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${hashToken(token)} AND s.expires_at > now()
    LIMIT 1`;
  return user || null;
}

// Semua API data memakai ini. Tanpa sesi valid -> 401; bukan admin di API admin -> 403.
export async function requireAuth(req, role) {
  try {
    const user = await getUser(req);
    if (!user) return Response.json({ error: 'Sesi berakhir. Silakan masuk lagi.', code: 'AUTH_REQUIRED' }, { status: 401 });
    if (role === 'admin' && user.role !== 'admin') {
      return Response.json({ error: 'Hanya admin yang boleh melakukan ini.' }, { status: 403 });
    }
    return null;
  } catch (e) {
    return fail(e);
  }
}

export const requireAdmin = (req) => requireAuth(req, 'admin');

export function fail(e) {
  console.error(e);
  if (e && e.code === '23514') {
    return Response.json({ error: 'Stok tidak cukup' }, { status: 409 });
  }
  if (e && e.code === '23503') {
    return Response.json({ error: 'Data terkait tidak ditemukan atau masih dipakai' }, { status: 409 });
  }
  const msg = e && e.message === 'DATABASE_URL belum diisi' ? e.message : 'Terjadi kesalahan di server';
  return Response.json({ error: msg }, { status: 500 });
}
