import { db, ensureSchema } from '../../../../lib/db.js';
import { requireAuth, fail } from '../../../../lib/auth.js';

export const dynamic = 'force-dynamic';

function validId(id) {
  return /^\d{1,18}$/.test(id);
}

// Edit data barang: body { name, price, unit, stock }
export async function PUT(req, { params }) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    const { id } = await params;
    if (!validId(id)) return Response.json({ error: 'ID tidak valid' }, { status: 400 });
    await ensureSchema();
    const b = await req.json();
    const name = String(b.name ?? '').trim();
    const price = Number(b.price);
    const unit = String(b.unit ?? '').trim();
    const stock = Number(b.stock);
    if (!name || name.length > 120) return Response.json({ error: 'Nama barang tidak valid' }, { status: 400 });
    if (!Number.isFinite(price) || price < 0) return Response.json({ error: 'Harga tidak valid' }, { status: 400 });
    if (!unit || unit.length > 20) return Response.json({ error: 'Satuan tidak valid' }, { status: 400 });
    if (!Number.isFinite(stock) || stock < 0) return Response.json({ error: 'Stok tidak valid' }, { status: 400 });
    const rows = await db()`
      UPDATE products SET name = ${name}, price = ${price}, unit = ${unit}, stock = ${stock}
      WHERE id = ${id}
      RETURNING id::text AS id, name, price::float8 AS price, unit, stock::float8 AS stock`;
    if (!rows.length) return Response.json({ error: 'Barang tidak ditemukan' }, { status: 404 });
    return Response.json({ product: rows[0] });
  } catch (e) {
    return fail(e);
  }
}

// Tambah stok: body { add: number }
export async function PATCH(req, { params }) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    const { id } = await params;
    if (!validId(id)) return Response.json({ error: 'ID tidak valid' }, { status: 400 });
    await ensureSchema();
    const b = await req.json();
    const add = Number(b.add);
    if (!Number.isFinite(add) || add <= 0) return Response.json({ error: 'Jumlah stok tidak valid' }, { status: 400 });
    const rows = await db()`
      UPDATE products SET stock = stock + ${add} WHERE id = ${id}
      RETURNING id::text AS id, name, price::float8 AS price, unit, stock::float8 AS stock`;
    if (!rows.length) return Response.json({ error: 'Barang tidak ditemukan' }, { status: 404 });
    return Response.json({ product: rows[0] });
  } catch (e) {
    return fail(e);
  }
}

export async function DELETE(req, { params }) {
  const denied = await requireAuth(req);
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
