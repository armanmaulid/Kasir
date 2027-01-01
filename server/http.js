// Pembungkus semua API: siapkan database, periksa hak akses, ubah hasil dan kesalahan jadi JSON.
// Di dalam handler cukup: return data, atau reject('pesan', status).
import { ensureSchema } from './db.js';
import { getUser } from './auth.js';

class HttpError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function reject(message, status = 400, code) {
  throw new HttpError(message, status, code);
}

function errorResponse(e) {
  if (e instanceof HttpError) return Response.json({ error: e.message, code: e.code }, { status: e.status });
  console.error(e);
  if (e?.code === '23514') return Response.json({ error: 'Stok tidak cukup' }, { status: 409 });
  if (e?.code === '23503') return Response.json({ error: 'Data terkait tidak ditemukan atau masih dipakai' }, { status: 409 });
  const message = e?.message === 'DATABASE_URL belum diisi' ? e.message : 'Terjadi kesalahan di server';
  return Response.json({ error: message }, { status: 500 });
}

// role: null = tanpa login, 'staff' = kasir atau admin, 'admin' = admin saja
function route(role, handler) {
  return async (req, context) => {
    try {
      let user = null;
      if (role) {
        user = await getUser(req);
        if (!user) reject('Sesi berakhir. Silakan masuk lagi.', 401, 'AUTH_REQUIRED');
        if (role === 'admin' && user.role !== 'admin') reject('Hanya admin yang boleh melakukan ini.', 403);
      }
      await ensureSchema();
      const out = await handler({ req, user, params: (await context?.params) || {} });
      return out instanceof Response ? out : Response.json(out, { headers: { 'Cache-Control': 'no-store' } });
    } catch (e) {
      return errorResponse(e);
    }
  };
}

export const publicRoute = (handler) => route(null, handler);
export const staffRoute = (handler) => route('staff', handler);
export const adminRoute = (handler) => route('admin', handler);
