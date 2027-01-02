// Pemeriksaan data kiriman browser. Yang salah langsung ditolak lewat reject().
import { reject } from './http.js';

export const isId = (value) => /^\d{1,18}$/.test(String(value));

export function requireId(value, message = 'ID tidak valid') {
  if (!isId(value)) reject(message);
  return String(value);
}

// Nomor percobaan dari browser, supaya kiriman ulang tidak tercatat dua kali.
export const requestIdOf = (value, min = 16) => (typeof value === 'string' && value.length >= min && /^[A-Za-z0-9-]{1,64}$/.test(value) ? value : null);

export const text = (value, max) => String(value ?? '').trim().slice(0, max);

// Isi keranjang: [{ type: 'product' | 'bundle', id, qty }]. Mengembalikan null kalau tidak valid.
export function parseItems(raw) {
  if (!Array.isArray(raw) || !raw.length || raw.length > 200) return null;
  const items = [];
  for (const it of raw) {
    const type = it?.type === 'bundle' ? 'bundle' : it?.type === 'product' ? 'product' : null;
    const id = String(it?.id);
    const qty = Number(it?.qty);
    if (!type || !isId(id) || !Number.isFinite(qty) || qty <= 0 || qty > 100000) return null;
    if (type === 'bundle' && !Number.isInteger(qty)) return null;
    items.push({ type, id, qty });
  }
  return items;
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
  if (!p.name || p.name.length > 120) reject('Nama barang tidak valid');
  if (p.unit.length > 20) reject('Satuan maksimal 20 huruf');
  if (!num(p.price) || !num(p.cost)) reject('Harga tidak valid');
  if (!num(p.stock) || !num(p.min_stock)) reject('Stok tidak valid');
  if (p.description.length > 1000 || p.barcode.length > 60) reject('Deskripsi atau barcode terlalu panjang');
  const uploaded = /^\/api\/images\/\d{1,18}$/.test(p.image_url);
  if (p.image_url && !uploaded && (!p.image_url.startsWith('https://') || p.image_url.length > 1000)) reject('Link foto harus diawali https://');
  if (p.supplier_id) requireId(p.supplier_id, 'Supplier tidak valid');
  return p;
}

// Paket: { name, price, items: [{ product_id, qty }] }. Barang yang sama digabung jumlahnya.
export function parseBundle(b) {
  const name = String(b.name ?? '').trim();
  const price = Number(b.price);
  if (!name || name.length > 120) reject('Nama paket tidak valid');
  if (!Number.isFinite(price) || price < 0) reject('Harga paket tidak valid');
  const merged = new Map();
  for (const it of Array.isArray(b.items) ? b.items : []) {
    const id = String(it.product_id);
    const qty = Number(it.qty);
    if (!isId(id) || !Number.isFinite(qty) || qty <= 0) reject('Isi paket tidak valid');
    merged.set(id, (merged.get(id) || 0) + qty);
  }
  if (!merged.size || merged.size > 50) reject('Paket harus berisi 1 sampai 50 barang');
  return { name, price, items: [...merged].map(([product_id, qty]) => ({ product_id, qty })) };
}

export function parseSettings(b) {
  const s = {
    name: String(b.name ?? '').trim(),
    description: String(b.description ?? '').trim(),
    phone: String(b.phone ?? '').trim(),
    address: text(b.address, 300),
    whatsapp: text(b.whatsapp, 300),
    email: text(b.email, 300),
    hours: text(b.hours, 300)
  };
  if (!s.name || s.name.length > 60) reject('Nama toko wajib diisi (maks. 60 huruf)');
  if (s.description.length > 300) reject('Deskripsi maksimal 300 huruf');
  if (s.phone.length > 30) reject('Nomor kontak terlalu panjang');
  return s;
}

// Pengaturan toko online: minimal satu cara ambil dan satu cara bayar tetap terbuka.
export function parseShopOptions(b) {
  const s = {
    pickup_on: b.pickup_on === true,
    delivery_on: b.delivery_on === true,
    cash_on: b.cash_on === true,
    transfer_on: b.transfer_on === true
  };
  if (!s.pickup_on && !s.delivery_on) reject('Nyalakan minimal satu: ambil di toko atau diantar.');
  if (!s.cash_on && !s.transfer_on) reject('Nyalakan minimal satu: tunai atau transfer.');
  s.accounts = (Array.isArray(b.accounts) ? b.accounts : [])
    .map((a) => ({ bank: text(a?.bank, 40), number: text(a?.number, 40), holder: text(a?.holder, 60) }))
    .filter((a) => a.bank || a.number || a.holder);
  if (s.accounts.length > 5) reject('Maksimal 5 rekening atau e-wallet.');
  for (const a of s.accounts) {
    if (!a.bank || !/^[0-9+][0-9 .-]{3,}$/.test(a.number)) reject('Lengkapi nama bank/e-wallet dan nomornya (angka saja).');
  }
  return s;
}
