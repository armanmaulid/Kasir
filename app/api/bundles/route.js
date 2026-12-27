import { db, ensureSchema } from '../../../lib/db.js';
import { requireAuth, requireAdmin, fail } from '../../../lib/auth.js';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    await ensureSchema();
    const rows = await db()`
      SELECT b.id::text AS id, b.name, b.price::float8 AS price,
             coalesce(
               jsonb_agg(jsonb_build_object('product_id', bi.product_id::text, 'qty', bi.qty::float8) ORDER BY bi.id)
                 FILTER (WHERE bi.id IS NOT NULL),
               '[]'::jsonb) AS items
      FROM bundles b LEFT JOIN bundle_items bi ON bi.bundle_id = b.id
      GROUP BY b.id ORDER BY lower(b.name)`;
    return Response.json({ bundles: rows });
  } catch (e) {
    return fail(e);
  }
}

// body: { name, price, items: [{ product_id, qty }] }
export async function POST(req) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  try {
    await ensureSchema();
    const b = await req.json();
    const name = String(b.name || '').trim();
    const price = Number(b.price);
    if (!name || name.length > 120) return Response.json({ error: 'Nama paket tidak valid' }, { status: 400 });
    if (!Number.isFinite(price) || price < 0) return Response.json({ error: 'Harga paket tidak valid' }, { status: 400 });

    const merged = new Map();
    for (const it of Array.isArray(b.items) ? b.items : []) {
      const pid = String(it.product_id);
      const qty = Number(it.qty);
      if (!/^\d{1,18}$/.test(pid) || !Number.isFinite(qty) || qty <= 0) {
        return Response.json({ error: 'Isi paket tidak valid' }, { status: 400 });
      }
      merged.set(pid, (merged.get(pid) || 0) + qty);
    }
    if (!merged.size || merged.size > 50) {
      return Response.json({ error: 'Paket harus berisi 1 sampai 50 barang' }, { status: 400 });
    }
    const items = [...merged].map(([product_id, qty]) => ({ product_id, qty }));

    // Satu perintah: buat paket + isinya sekaligus (gagal semua kalau ada barang yang tidak ada).
    const rows = await db()`
      WITH b AS (
        INSERT INTO bundles (name, price) VALUES (${name}, ${price}) RETURNING id
      ),
      i AS (
        INSERT INTO bundle_items (bundle_id, product_id, qty)
        SELECT b.id, (x->>'product_id')::bigint, (x->>'qty')::numeric
        FROM b, jsonb_array_elements(${JSON.stringify(items)}::jsonb) x
        RETURNING id
      )
      SELECT b.id::text AS id FROM b`;
    return Response.json({ id: rows[0].id }, { status: 201 });
  } catch (e) {
    if (e && e.code === '23503') {
      return Response.json({ error: 'Ada barang dalam paket yang sudah dihapus. Muat ulang halaman.' }, { status: 409 });
    }
    return fail(e);
  }
}
