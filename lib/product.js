import { db } from './db.js';

export async function listProducts({ admin = false, publicOnly = false } = {}) {
  const rows = await db()`
    SELECT id::text AS id, name, price::float8 AS price, unit, stock::float8 AS stock,
           description, barcode, image_url, visible,
           cost::float8 AS cost, min_stock::float8 AS min_stock, supplier_id::text AS supplier_id
    FROM products WHERE (NOT ${publicOnly}::boolean OR visible) ORDER BY lower(name)`;
  return admin ? rows : rows.map(({ cost, supplier_id, ...rest }) => rest);
}

export function parseProduct(b) {
  const p = {
    name: String(b.name ?? '').trim(),
    unit: String(b.unit ?? '').trim() || 'pcs',
    price: Number(b.price),
    stock: Number(b.stock),
    description: String(b.description ?? '').trim(),
    barcode: String(b.barcode ?? '').trim(),
    image_url: String(b.image_url ?? '').trim(),
    cost: Number(b.cost || 0),
    min_stock: b.min_stock === '' || b.min_stock === undefined ? 5 : Number(b.min_stock),
    supplier_id: b.supplier_id ? String(b.supplier_id) : null,
    visible: b.visible !== false
  };
  const num = (n) => Number.isFinite(n) && n >= 0 && n < 1e11;
  if (!p.name || p.name.length > 120) return { error: 'Nama barang tidak valid' };
  if (p.unit.length > 20) return { error: 'Satuan maksimal 20 huruf' };
  if (!num(p.price) || !num(p.cost)) return { error: 'Harga tidak valid' };
  if (!num(p.stock) || !num(p.min_stock)) return { error: 'Stok tidak valid' };
  if (p.description.length > 1000 || p.barcode.length > 60) return { error: 'Deskripsi atau barcode terlalu panjang' };
  const uploaded = /^\/api\/images\/\d{1,18}$/.test(p.image_url);
  if (p.image_url && !uploaded && (!p.image_url.startsWith('https://') || p.image_url.length > 1000)) return { error: 'Link foto harus diawali https://' };
  if (p.supplier_id && !/^\d{1,18}$/.test(p.supplier_id)) return { error: 'Supplier tidak valid' };
  return { p };
}
