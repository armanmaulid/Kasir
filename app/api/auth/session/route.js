import { db, ensureSchema } from '../../../../lib/db.js';
import { getUser, fail } from '../../../../lib/auth.js';

export const dynamic = 'force-dynamic';

// Info seadanya untuk layar login dan menu: pengguna yang sedang masuk + nama toko.
export async function GET(req) {
  try {
    await ensureSchema();
    const user = await getUser(req);
    const [st] = await db()`SELECT name FROM settings WHERE id = 1`;
    return Response.json(
      { authenticated: !!user, user, storeName: st?.name || 'MULIA STORE' },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (e) {
    return fail(e);
  }
}
