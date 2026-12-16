import { db, ensureSchema } from '../../../../lib/db.js';
import { getSessionToken, hashToken, fail } from '../../../../lib/auth.js';

export const dynamic = 'force-dynamic';

// Info publik seadanya untuk layar login: sudah login atau belum + nama toko.
export async function GET(req) {
  try {
    await ensureSchema();
    const token = getSessionToken(req);
    let authenticated = false;
    if (token) {
      const rows = await db()`
        SELECT 1 FROM sessions WHERE token_hash = ${hashToken(token)} AND expires_at > now() LIMIT 1`;
      authenticated = rows.length > 0;
    }
    const [st] = await db()`SELECT name FROM settings WHERE id = 1`;
    return Response.json(
      { authenticated, storeName: st?.name || 'MULIA STORE' },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (e) {
    return fail(e);
  }
}
