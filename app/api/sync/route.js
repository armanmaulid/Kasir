import { db, ensureSchema, TZ } from '../../../lib/db.js';
import { requireAuth, fail } from '../../../lib/auth.js';

export const dynamic = 'force-dynamic';

// "Ada yang berubah?" Kasir menanyakan ini tiap beberapa detik; jawabannya cuma satu kode pendek.
// Data lengkap baru diambil kalau kodenya berbeda, supaya hemat kuota dan baterai.
export async function GET(req) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    await ensureSchema();
    const [row] = await db()`
      SELECT md5(concat_ws('|',
        (SELECT string_agg(md5(p::text), '' ORDER BY p.id) FROM products p),
        (SELECT string_agg(md5(b::text), '' ORDER BY b.id) FROM bundles b),
        (SELECT string_agg(md5(i::text), '' ORDER BY i.id) FROM bundle_items i),
        (SELECT md5(s::text) FROM settings s WHERE s.id = 1),
        (SELECT concat(count(*), ':', max(x.id), ':', count(*) FILTER (WHERE x.voided)) FROM sales x WHERE x.created_at >= now() - interval '2 days'),
        (now() AT TIME ZONE ${TZ}::text)::date::text
      )) AS v`;
    return Response.json({ v: row.v }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return fail(e);
  }
}
