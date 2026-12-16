import { db, ensureSchema, TZ } from '../../../lib/db.js';
import { requireAuth, fail } from '../../../lib/auth.js';

export const dynamic = 'force-dynamic';

// body: { items: [{ type: 'product' | 'bundle', id, qty }], paid?: number }
//
// Satu perintah SQL: cek stok, kurangi stok, dan simpan penjualan sekaligus (atomik).
// - Harga diambil dari database, bukan dari browser.
// - Paket dipecah menjadi isinya, lalu stok tiap barang isi paket dikurangi.
export async function POST(req) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    await ensureSchema();
    const b = await req.json();
    const raw = Array.isArray(b.items) ? b.items : [];
    if (!raw.length || raw.length > 200) return Response.json({ error: 'Keranjang kosong' }, { status: 400 });

    const items = [];
    for (const it of raw) {
      const type = it.type === 'bundle' ? 'bundle' : it.type === 'product' ? 'product' : null;
      const id = String(it.id);
      const qty = Number(it.qty);
      if (!type || !/^\d{1,18}$/.test(id) || !Number.isFinite(qty) || qty <= 0) {
        return Response.json({ error: 'Data keranjang tidak valid' }, { status: 400 });
      }
      if (type === 'bundle' && !Number.isInteger(qty)) {
        return Response.json({ error: 'Jumlah paket harus bilangan bulat' }, { status: 400 });
      }
      items.push({ type, id, qty });
    }
    const paid = b.paid === null || b.paid === undefined || b.paid === '' ? null : Number(b.paid);
    if (paid !== null && (!Number.isFinite(paid) || paid < 0)) {
      return Response.json({ error: 'Nominal uang tidak valid' }, { status: 400 });
    }

    const rows = await db()`
      WITH input AS (
        SELECT x->>'type' AS t, (x->>'id')::bigint AS id, sum((x->>'qty')::numeric) AS qty
        FROM jsonb_array_elements(${JSON.stringify(items)}::jsonb) x
        GROUP BY 1, 2
      ),
      plines AS (
        SELECT p.id, i.qty, p.name, p.unit, p.price, NULL::jsonb AS contents
        FROM input i JOIN products p ON p.id = i.id
        WHERE i.t = 'product'
      ),
      blines AS (
        SELECT b.id, i.qty, b.name, 'paket'::text AS unit, b.price,
               (SELECT jsonb_agg(jsonb_build_object('name', p.name, 'unit', p.unit, 'qty', bi.qty) ORDER BY bi.id)
                  FROM bundle_items bi JOIN products p ON p.id = bi.product_id
                 WHERE bi.bundle_id = b.id) AS contents
        FROM input i JOIN bundles b ON b.id = i.id
        WHERE i.t = 'bundle'
      ),
      lines AS (
        SELECT name, unit, price, qty, contents FROM plines
        UNION ALL
        SELECT name, unit, price, qty, contents FROM blines
      ),
      need AS (
        SELECT product_id, sum(qty) AS qty FROM (
          SELECT id AS product_id, qty FROM plines
          UNION ALL
          SELECT bi.product_id, bi.qty * bl.qty FROM blines bl JOIN bundle_items bi ON bi.bundle_id = bl.id
        ) u GROUP BY product_id
      ),
      bad AS (
        SELECT ((SELECT count(*) FROM input) - (SELECT count(*) FROM lines)
              + (SELECT count(*) FROM need nd JOIN products p ON p.id = nd.product_id WHERE p.stock < nd.qty))::int AS cnt
      ),
      upd AS (
        UPDATE products p SET stock = p.stock - nd.qty
        FROM need nd
        WHERE p.id = nd.product_id AND (SELECT cnt FROM bad) = 0
        RETURNING p.id
      ),
      ins AS (
        INSERT INTO sales (total, paid, items)
        SELECT sum(price * qty),
               ${paid}::numeric,
               jsonb_agg(jsonb_build_object('name', name, 'unit', unit, 'price', price, 'qty', qty, 'contents', contents))
        FROM lines
        WHERE (SELECT cnt FROM bad) = 0
        HAVING count(*) > 0
        RETURNING id, total, items,
                  to_char(created_at AT TIME ZONE ${TZ}::text, 'YYYY-MM-DD"T"HH24:MI:SS') AS at
      )
      SELECT (SELECT cnt FROM bad) AS bad,
             (SELECT count(*)::int FROM upd) AS updated,
             (SELECT row_to_json(ins) FROM ins) AS sale`;

    const r = rows[0];
    if (!r || r.bad > 0 || !r.sale) {
      return Response.json({ error: 'Stok tidak cukup, atau barang/paket sudah dihapus. Muat ulang daftar.' }, { status: 409 });
    }
    return Response.json({ sale: r.sale, paid });
  } catch (e) {
    return fail(e);
  }
}
