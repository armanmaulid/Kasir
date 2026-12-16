import { createHash, timingSafeEqual } from 'node:crypto';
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

export function authConfigured() {
  return !!(process.env.APP_EMAIL && process.env.APP_PASSWORD);
}

export function normalizeEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

// Bandingkan dua string tanpa membocorkan panjang/isi lewat timing.
function safeEqual(a, b) {
  const ha = createHash('sha256').update(String(a)).digest();
  const hb = createHash('sha256').update(String(b)).digest();
  return timingSafeEqual(ha, hb);
}

export function credentialsMatch(email, password) {
  if (!authConfigured()) return false;
  const emailOk = safeEqual(normalizeEmail(email), normalizeEmail(process.env.APP_EMAIL));
  const passOk = safeEqual(String(password ?? ''), String(process.env.APP_PASSWORD));
  return emailOk && passOk;
}

export function clientIpHash(req) {
  const fwd = req.headers.get('x-forwarded-for') || '';
  const ip = (fwd.split(',')[0] || req.headers.get('x-real-ip') || 'local').trim();
  return sha256(`ip:${ip}:${normalizeEmail(process.env.APP_EMAIL)}`);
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

export async function getSession(req) {
  const token = getSessionToken(req);
  if (!token) return null;
  await ensureSchema();
  const rows = await db()`
    SELECT token_hash FROM sessions
    WHERE token_hash = ${hashToken(token)} AND expires_at > now()
    LIMIT 1`;
  return rows.length ? { tokenHash: rows[0].token_hash } : null;
}

// Semua API data memakai ini. Tanpa sesi valid -> 401; kredensial belum diatur -> 503 (fail closed).
export async function requireAuth(req) {
  try {
    if (!authConfigured()) {
      return Response.json({ error: 'Login belum dikonfigurasi di server (APP_EMAIL / APP_PASSWORD).', code: 'AUTH_NOT_CONFIGURED' }, { status: 503 });
    }
    if (await getSession(req)) return null;
    return Response.json({ error: 'Sesi berakhir. Silakan masuk lagi.', code: 'AUTH_REQUIRED' }, { status: 401 });
  } catch (e) {
    return fail(e);
  }
}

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
