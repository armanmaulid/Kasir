// Barang, paket, info toko, dan rekap hari ini: query yang dipakai lebih dari satu API.
import { db, TZ } from './db.js';

// Kolom barang yang bisa diisi lewat form. Menambah kolom: daftar ini, parseProduct, dan listProducts.
const PRODUCT_FIELDS = ['name', 'price', 'unit', 'stock', 'description', 'barcode', 'image_url', 'cost', 'min_stock', 'supplier_id', 'visible'];

// Harga beli dan supplier hanya untuk admin.
export async function listProducts({ admin = false, publicOnly = false } = {}) {
  const rows = await db()`
    SELECT id::text AS id, name, price::float8 AS price, unit, stock::float8 AS stock,
           description, barcode, image_url, visible, extract(epoch FROM created_at)::float8 AS added,
           cost::float8 AS cost, min_stock::float8 AS min_stock, supplier_id::text AS supplier_id
    FROM products WHERE (NOT ${publicOnly}::boolean OR visible) ORDER BY lower(name)`;
  return admin ? rows : rows.map(({ cost, supplier_id, ...rest }) => rest);
}

export async function insertProduct(p) {
  const [row] = await db().query(
    `INSERT INTO products (${PRODUCT_FIELDS.join(', ')}) VALUES (${PRODUCT_FIELDS.map((_, i) => '$' + (i + 1)).join(', ')})
     RETURNING id::text AS id`,
    PRODUCT_FIELDS.map((k) => p[k]));
  return row;
}

export async function updateProduct(id, p) {
  const [row] = await db().query(
    `UPDATE products SET ${PRODUCT_FIELDS.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${PRODUCT_FIELDS.length + 1}
     RETURNING id::text AS id`,
    [...PRODUCT_FIELDS.map((k) => p[k]), id]);
  return row;
}

export function listBundles() {
  return db()`
    SELECT b.id::text AS id, b.name, b.price::float8 AS price, extract(epoch FROM b.created_at)::float8 AS added,
           coalesce(
             jsonb_agg(jsonb_build_object('product_id', bi.product_id::text, 'qty', bi.qty::float8) ORDER BY bi.id)
               FILTER (WHERE bi.id IS NOT NULL),
             '[]'::jsonb) AS items
    FROM bundles b LEFT JOIN bundle_items bi ON bi.bundle_id = b.id
    GROUP BY b.id ORDER BY lower(b.name)`;
}

// Satu perintah: paket dan isinya tersimpan bersama, atau tidak sama sekali.
export async function insertBundle({ name, price, items }) {
  const [row] = await db()`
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
  return row;
}

// Ganti isi paket sekaligus. undefined kalau paketnya tidak ada.
export async function updateBundle(id, { name, price, items }) {
  const [row] = await db()`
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
  return row;
}

export async function getSettings() {
  const [row] = await db()`
    SELECT name, description, phone, address, whatsapp, email, hours,
           pickup_on, delivery_on, cash_on, transfer_on, accounts
    FROM settings WHERE id = 1`;
  return row;
}

export async function saveSettings(s) {
  await db()`
    UPDATE settings SET name = ${s.name}, description = ${s.description}, phone = ${s.phone},
      address = ${s.address}, whatsapp = ${s.whatsapp}, email = ${s.email}, hours = ${s.hours}
    WHERE id = 1`;
  return getSettings();
}

export async function saveShopOptions(s) {
  await db()`
    UPDATE settings SET pickup_on = ${s.pickup_on}, delivery_on = ${s.delivery_on}, cash_on = ${s.cash_on},
      transfer_on = ${s.transfer_on}, accounts = ${JSON.stringify(s.accounts)}::jsonb
    WHERE id = 1`;
  return getSettings();
}

// Jumlah dan omzet hari ini menurut zona waktu toko.
export async function todayTotals() {
  const [row] = await db()`
    SELECT count(*)::int AS count, coalesce(sum(total), 0)::float8 AS total
    FROM sales
    WHERE NOT voided AND created_at >= date_trunc('day', now() AT TIME ZONE ${TZ}::text) AT TIME ZONE ${TZ}::text`;
  return row;
}
