import { db, ensureSchema } from '../../../../lib/db.js';
import { getSessionToken, hashToken, sessionCookie, fail } from '../../../../lib/auth.js';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const token = getSessionToken(req);
    if (token) {
      try {
        await ensureSchema();
        await db()`DELETE FROM sessions WHERE token_hash = ${hashToken(token)}`;
      } catch (e) {
        // Cookie tetap dihapus walau database sedang bermasalah.
        console.error(e);
      }
    }
    return Response.json(
      { ok: true },
      { headers: { 'Set-Cookie': sessionCookie(req, '', 0), 'Cache-Control': 'no-store' } }
    );
  } catch (e) {
    return fail(e);
  }
}
