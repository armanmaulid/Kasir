import { db, ensureSchema } from '../../../../lib/db.js';
import { requireAdmin, fail } from '../../../../lib/auth.js';

export const dynamic = 'force-dynamic';

// Edit paket: body { name, price, items: [{ product_id, qty }] }
export async function PUT(req, { params }) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  try {
    const { id } = await params;
    if (!/^\d{1,18}$/.test(id)) return Response.json({ error: 'ID tidak valid' }, { status: 400 });
    await ensureSchema();
    const b = await req.json();
    const name = String(b.name ?? '').trim();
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

    // Satu perintah: perbarui paket, ganti isinya. Gagal semua kalau paket/barang tidak ada.
    const rows = await db()`
      WITH upd AS (
        UPDATE bundles SET name = ${name}, price = ${price} WHERE id = ${id} RETURNING id
      ),
      del AS (
        DELETE FROM bundle_items WHERE bundle_id IN (SELECT id FROM upd)
        RETURNING id
      ),
      ins AS (
        INSERT INTO bundle_items (bundle_id, product_id, qty)
        SELECT upd.id, (x->>'product_id')::bigint, (x->>'qty')::numeric
        FROM upd, jsonb_array_elements(${JSON.stringify(items)}::jsonb) x
        RETURNING id
      )
      SELECT id::text AS id FROM upd`;
    if (!rows.length) return Response.json({ error: 'Paket tidak ditemukan' }, { status: 404 });
    return Response.json({ id: rows[0].id });
  } catch (e) {
    if (e && e.code === '23503') {
      return Response.json({ error: 'Ada barang dalam paket yang sudah dihapus. Muat ulang halaman.' }, { status: 409 });
    }
    return fail(e);
  }
}

export async function DELETE(req, { params }) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  try {
    const { id } = await params;
    if (!/^\d{1,18}$/.test(id)) return Response.json({ error: 'ID tidak valid' }, { status: 400 });
    await ensureSchema();
    await db()`DELETE FROM bundles WHERE id = ${id}`;
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
