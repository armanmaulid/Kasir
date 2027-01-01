// Akun, password, dan sesi login. Pemeriksaan hak akses tiap API ada di http.js.
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { db, ensureSchema } from './db.js';

const SESSION_COOKIE = 'kasir_session';
const SESSION_HOURS = Number(process.env.SESSION_HOURS) > 0 ? Number(process.env.SESSION_HOURS) : 12;

const sha256 = (value) => createHash('sha256').update(String(value)).digest('hex');

export const normalizeEmail = (email) => String(email ?? '').trim().toLowerCase();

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

// Dipakai untuk membatasi percobaan (login, pesanan online) tanpa menyimpan alamat IP asli.
export function clientIpHash(req, extra = '') {
  const fwd = req.headers.get('x-forwarded-for') || '';
  const ip = (fwd.split(',')[0] || req.headers.get('x-real-ip') || 'local').trim();
  return sha256(`ip:${ip}:${extra}`);
}

function sessionToken(req) {
  for (const part of String(req.headers.get('cookie') || '').split(';')) {
    const [name, ...value] = part.split('=');
    if (name.trim() === SESSION_COOKIE) return value.join('=').trim();
  }
  return '';
}

function cookie(req, token, maxAge) {
  let secure = false;
  try {
    secure = req.headers.get('x-forwarded-proto') === 'https' || new URL(req.url).protocol === 'https:';
  } catch {}
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;
}

// Pengguna pemilik sesi, atau null. Akun yang dihapus otomatis kehilangan sesinya.
export async function getUser(req) {
  const token = sessionToken(req);
  if (!token) return null;
  await ensureSchema();
  const [user] = await db()`
    SELECT u.id::text AS id, u.name, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${sha256(token)} AND s.expires_at > now()
    LIMIT 1`;
  return user || null;
}

// Sesi baru. Token asli hanya ada di cookie; database menyimpan hash-nya.
export async function createSession(req, userId) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 3600 * 1000);
  await db()`INSERT INTO sessions (token_hash, expires_at, user_id) VALUES (${sha256(token)}, ${expiresAt}, ${userId})`;
  return { expiresAt, cookie: cookie(req, token, SESSION_HOURS * 3600) };
}

// Mengembalikan cookie penghapus. Cookie tetap dihapus walau database sedang bermasalah.
export async function endSession(req) {
  const token = sessionToken(req);
  if (token) {
    try {
      await ensureSchema();
      await db()`DELETE FROM sessions WHERE token_hash = ${sha256(token)}`;
    } catch (e) {
      console.error(e);
    }
  }
  return cookie(req, '', 0);
}

// Keluarkan semua perangkat lain yang memakai akun itu (mis. setelah password diganti).
export async function endOtherSessions(req, userId) {
  await db()`DELETE FROM sessions WHERE user_id = ${userId} AND token_hash <> ${sha256(sessionToken(req))}`;
}
