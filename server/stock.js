// Semua yang mengubah stok ada di file ini: penjualan, pesanan online, tambah stok, dan pembatalan.
// Tiap aksi satu perintah SQL, jadi berhasil seluruhnya atau tidak sama sekali.
import { db, TZ } from './db.js';

// Bagian bersama: harga dari database, paket dipecah jadi isinya, stok dicek dan dikurangi.
// $1 = isi keranjang, $2 = hanya barang yang ditampilkan di toko online, $3 = uang diterima (boleh null)
const CTE = `
  WITH input AS (
    SELECT x->>'type' AS t, (x->>'id')::bigint AS id, sum((x->>'qty')::numeric) AS qty, min(n) AS n
    FROM jsonb_array_elements($1::jsonb) WITH ORDINALITY AS a(x, n) GROUP BY 1, 2
  ),
  plines AS (
    SELECT p.id, i.qty, i.n, p.name, p.unit, p.price, NULL::jsonb AS contents
    FROM input i JOIN products p ON p.id = i.id
    WHERE i.t = 'product' AND (NOT $2::boolean OR p.visible)
  ),
  blines AS (
    SELECT b.id, i.qty, i.n, b.name, 'paket'::text AS unit, b.price,
           (SELECT jsonb_agg(jsonb_build_object('name', p.name, 'unit', p.unit, 'qty', bi.qty) ORDER BY bi.id)
              FROM bundle_items bi JOIN products p ON p.id = bi.product_id WHERE bi.bundle_id = b.id) AS contents
    FROM input i JOIN bundles b ON b.id = i.id
    WHERE i.t = 'bundle' AND (NOT $2::boolean OR NOT EXISTS (
      SELECT 1 FROM bundle_items bi JOIN products p ON p.id = bi.product_id WHERE bi.bundle_id = b.id AND NOT p.visible))
  ),
  lines AS (
    SELECT name, unit, price, qty, contents, n FROM plines
    UNION ALL
    SELECT name, unit, price, qty, contents, n FROM blines
  ),
  need AS (
    SELECT product_id, sum(qty) AS qty FROM (
      SELECT id AS product_id, qty FROM plines
      UNION ALL
      SELECT bi.product_id, bi.qty * bl.qty FROM blines bl JOIN bundle_items bi ON bi.bundle_id = bl.id
    ) u GROUP BY product_id
  ),
  summary AS (
    SELECT sum(price * qty) AS total,
           jsonb_agg(jsonb_build_object('name', name, 'unit', unit, 'price', price, 'qty', qty, 'contents', contents) ORDER BY n) AS items, -- urutan sama dengan keranjang
           (SELECT coalesce(sum(p.cost * nd.qty), 0) FROM need nd JOIN products p ON p.id = nd.product_id) AS cost,
           (SELECT jsonb_agg(jsonb_build_object('id', product_id, 'qty', qty)) FROM need) AS need
    FROM lines
  ),
  bad AS (
    SELECT ((SELECT count(*) FROM input) - (SELECT count(*) FROM lines)
          + (SELECT count(*) FROM need nd JOIN products p ON p.id = nd.product_id WHERE p.stock < nd.qty))::int AS cnt,
           coalesce($3::numeric < (SELECT total FROM summary), false) AS short
  ),
  ok AS (SELECT * FROM summary, bad WHERE cnt = 0 AND NOT short AND items IS NOT NULL),
  upd AS (
    UPDATE products p SET stock = p.stock - nd.qty FROM need nd
    WHERE p.id = nd.product_id AND EXISTS (SELECT 1 FROM ok)
    RETURNING p.id
  )`;

// Penjualan di kasir
export async function sell({ items, paid, payment, user, requestId }) {
  const [r] = await db().query(`${CTE},
    ins AS (
      INSERT INTO sales (total, paid, items, cost, need, cashier_id, cashier_name, payment, request_id, request)
      SELECT total, $3::numeric, items, cost, need, $4::bigint, $5::text, $6::text, $8::text, $1::jsonb FROM ok
      RETURNING id::text AS id, total, items, cashier_name, payment,
                to_char(created_at AT TIME ZONE $7::text, 'YYYY-MM-DD"T"HH24:MI:SS') AS at
    )
    SELECT short, (SELECT count(*)::int FROM upd) AS updated, (SELECT row_to_json(ins) FROM ins) AS sale FROM bad`,
    [JSON.stringify(items), false, paid, user.id, user.name, payment, TZ, requestId]);
  return r;
}

// Penjualan yang sudah tersimpan untuk satu percobaan Checkout, atau undefined.
export async function findSale({ requestId, user }) {
  if (!requestId) return undefined;
  const [r] = await db()`
    SELECT id::text AS id, total::float8 AS total, paid::float8 AS paid, items, cashier_name, payment, voided, request,
           to_char(created_at AT TIME ZONE ${TZ}::text, 'YYYY-MM-DD"T"HH24:MI:SS') AS at
    FROM sales WHERE request_id = ${requestId} AND cashier_id = ${user.id}::bigint`;
  return r;
}

// Pesanan dari halaman /belanja: stok langsung dipesan, jadi penjualan setelah kasir menyelesaikan
export async function order({ items, code, name, phone, address, delivery, payment, ipHash, requestId }) {
  const [r] = await db().query(`${CTE},
    ins AS (
      INSERT INTO orders (code, name, phone, address, delivery, payment, total, cost, items, need, ip_hash, request_id, request)
      SELECT $4::text, $5::text, $6::text, $7::text, $8::text, $9::text, total, cost, items, need, $10::text, $11::text, $1::jsonb FROM ok
      RETURNING code, total, items
    )
    SELECT (SELECT count(*)::int FROM upd) AS updated, (SELECT row_to_json(ins) FROM ins) AS result FROM bad`,
    [JSON.stringify(items), true, null, code, name, phone, address, delivery, payment, ipHash, requestId]);
  return r;
}

// Pesanan yang sudah tersimpan untuk satu percobaan di toko online, atau undefined.
export async function findOrder(requestId) {
  if (!requestId) return undefined;
  const [r] = await db()`
    SELECT code, total::float8 AS total, items, request, status, name, phone, address, delivery, payment
    FROM orders WHERE request_id = ${requestId}`;
  return r;
}

// Potongan SQL: kembalikan stok dari kolom need ([{id, qty}]) milik baris pada CTE "x"
const RESTORE = `
  UPDATE products p SET stock = p.stock + n.qty
  FROM (SELECT (e->>'id')::bigint AS id, sum((e->>'qty')::numeric) AS qty
        FROM x, jsonb_array_elements(x.need) e GROUP BY 1) n
  WHERE p.id = n.id`;

// Batalkan penjualan: stok kembali, tidak dihitung di laporan. false kalau tidak bisa dibatalkan.
export async function voidSale(id) {
  const [r] = await db().query(`
    WITH x AS (UPDATE sales SET voided = true WHERE id = $1 AND NOT voided AND need IS NOT NULL RETURNING need),
    r AS (${RESTORE} RETURNING p.id)
    SELECT count(*)::int AS n FROM x`, [id]);
  return r.n > 0;
}

// Pesanan online selesai: dicatat sebagai penjualan (stok sudah dipesan sejak pesanan dibuat).
export async function completeOrder(id, user) {
  const [r] = await db().query(`
    WITH x AS (UPDATE orders SET status = 'done' WHERE id = $1 AND status = 'new' RETURNING *),
    s AS (INSERT INTO sales (total, paid, items, cost, need, cashier_id, cashier_name, payment)
          SELECT total, NULL, items, cost, need, $2::bigint, $3::text, payment FROM x RETURNING id)
    SELECT count(*)::int AS n FROM s`, [id, user.id, user.name]);
  return r.n > 0;
}

export async function cancelOrder(id) {
  const [r] = await db().query(`
    WITH x AS (UPDATE orders SET status = 'cancelled' WHERE id = $1 AND status = 'new' RETURNING need),
    r AS (${RESTORE} RETURNING p.id)
    SELECT count(*)::int AS n FROM x`, [id]);
  return r.n > 0;
}

// Tambah stok. requestId sama = tombol ditekan ulang karena jawaban pertama hilang: tidak ditambah lagi,
// dan dikembalikan { repeated: true, added }. undefined kalau barangnya tidak ada.
export async function restock({ id, add, requestId }) {
  const [product] = await db()`
    WITH fresh AS (
      INSERT INTO restocks (request_id, product_id, qty)
      SELECT ${requestId}::text, id, ${add} FROM products WHERE id = ${id} AND ${requestId}::text IS NOT NULL
      ON CONFLICT (request_id) DO NOTHING
      RETURNING 1
    )
    UPDATE products SET stock = stock + ${add}
    WHERE id = ${id} AND (${requestId}::text IS NULL OR EXISTS (SELECT 1 FROM fresh))
    RETURNING id::text AS id, name, price::float8 AS price, unit, stock::float8 AS stock`;
  if (product) return { product };
  if (!requestId) return undefined;
  const [done] = await db()`SELECT qty::float8 AS qty FROM restocks WHERE request_id = ${requestId} AND product_id = ${id}`;
  return done ? { repeated: true, added: done.qty } : undefined;
}
