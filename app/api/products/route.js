import { db, ensureSchema } from '../../../lib/db.js';
import { requireAuth, fail } from '../../../lib/auth.js';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    await ensureSchema();
    const rows = await db()`
      SELECT id::text AS id, name, price::float8 AS price, unit, stock::float8 AS stock
      FROM products ORDER BY lower(name)`;
    return Response.json({ products: rows });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    await ensureSchema();
    const b = await req.json();
    const name = String(b.name || '').trim();
    const unit = String(b.unit || '').trim() || 'pcs'; // satuan bebas
    const price = Number(b.price);
    const stock = Number(b.stock);
    if (!name || name.length > 120) return Response.json({ error: 'Nama barang tidak valid' }, { status: 400 });
    if (unit.length > 20) return Response.json({ error: 'Satuan maksimal 20 huruf' }, { status: 400 });
    if (!Number.isFinite(price) || price < 0) return Response.json({ error: 'Harga tidak valid' }, { status: 400 });
    if (!Number.isFinite(stock) || stock < 0) return Response.json({ error: 'Stok tidak valid' }, { status: 400 });
    const rows = await db()`
      INSERT INTO products (name, price, unit, stock)
      VALUES (${name}, ${price}, ${unit}, ${stock})
      RETURNING id::text AS id, name, price::float8 AS price, unit, stock::float8 AS stock`;
    return Response.json({ product: rows[0] }, { status: 201 });
  } catch (e) {
    return fail(e);
  }
}
