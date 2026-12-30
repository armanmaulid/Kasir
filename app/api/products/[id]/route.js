import { db, ensureSchema } from '../../../../lib/db.js';
import { requireAdmin, fail } from '../../../../lib/auth.js';
import { parseProduct } from '../../../../lib/product.js';

export const dynamic = 'force-dynamic';

function validId(id) {
  return /^\d{1,18}$/.test(id);
}

// Edit data barang
export async function PUT(req, { params }) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  try {
    const { id } = await params;
    if (!validId(id)) return Response.json({ error: 'ID tidak valid' }, { status: 400 });
    await ensureSchema();
    const { p, error } = parseProduct(await req.json());
    if (error) return Response.json({ error }, { status: 400 });
    const rows = await db()`
      UPDATE products SET name = ${p.name}, price = ${p.price}, unit = ${p.unit}, stock = ${p.stock},
        description = ${p.description}, barcode = ${p.barcode}, image_url = ${p.image_url}, cost = ${p.cost},
        min_stock = ${p.min_stock}, supplier_id = ${p.supplier_id}, visible = ${p.visible}
      WHERE id = ${id} RETURNING id::text AS id`;
    if (!rows.length) return Response.json({ error: 'Barang tidak ditemukan' }, { status: 404 });
    return Response.json({ product: rows[0] });
  } catch (e) {
    return fail(e);
  }
}

// Tambah stok: body { add: number }
export async function PATCH(req, { params }) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  try {
    const { id } = await params;
    if (!validId(id)) return Response.json({ error: 'ID tidak valid' }, { status: 400 });
    await ensureSchema();
    const b = await req.json();
    const add = Number(b.add);
    if (!Number.isFinite(add) || add <= 0) return Response.json({ error: 'Jumlah stok tidak valid' }, { status: 400 });
    // requestId sama = tombol ditekan ulang karena jawaban pertama hilang: stok tidak ditambah lagi.
    const requestId = /^[A-Za-z0-9-]{16,64}$/.test(b.requestId) ? b.requestId : null;
    const rows = await db()`
      WITH fresh AS (
        INSERT INTO restocks (request_id, product_id, qty)
        SELECT ${requestId}::text, id, ${add} FROM products WHERE id = ${id} AND ${requestId}::text IS NOT NULL
        ON CONFLICT (request_id) DO NOTHING
        RETURNING 1
      )
      UPDATE products SET stock = stock + ${add}
      WHERE id = ${id} AND (${requestId}::text IS NULL OR EXISTS (SELECT 1 FROM fresh))
      RETURNING id::text AS id, name, price::float8 AS price, unit, stock::float8 AS stock`;
    if (rows.length) return Response.json({ product: rows[0] });
    if (requestId) {
      const [done] = await db()`SELECT qty::float8 AS qty FROM restocks WHERE request_id = ${requestId} AND product_id = ${id}`;
      if (done) return Response.json({ repeated: true, added: done.qty });
    }
    return Response.json({ error: 'Barang tidak ditemukan' }, { status: 404 });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req, { params }) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  try {
    const { id } = await params;
    if (!validId(id)) return Response.json({ error: 'ID tidak valid' }, { status: 400 });
    await ensureSchema();
    try {
      await db()`DELETE FROM products WHERE id = ${id}`;
    } catch (e) {
      if (e && e.code === '23503') {
        return Response.json({ error: 'Barang ini dipakai di sebuah paket. Hapus paketnya dulu.' }, { status: 409 });
      }
      throw e;
    }
    return Response.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
