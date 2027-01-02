// Aturan barang dan paket: dipakai kasir, halaman produk, toko online, dan supplier.
import { fmtQty } from './format.js';

export const round2 = (n) => Math.round(n * 100) / 100;
export const byIdOf = (list) => Object.fromEntries(list.map((x) => [x.id, x]));

// Barang timbang bisa ditambah per setengah.
export const stepOf = (unit) => (['kg', 'liter', 'l'].includes(String(unit).toLowerCase()) ? 0.5 : 1);

export const isOut = (p) => p.stock <= 0;
export const isLow = (p) => p.stock <= p.min_stock; // termasuk yang habis

export function countLow(products) {
  const low = products.filter(isLow);
  const habis = low.filter(isOut).length;
  return { habis, menipis: low.length - habis };
}

export const lowText = ({ habis, menipis }) => [habis && `${habis} habis`, menipis && `${menipis} menipis`].filter(Boolean).join(' · ');

// Stok sebuah paket = berapa set lengkap yang masih bisa dibuat dari stok barang isinya.
export function bundleStock(bundle, byId) {
  if (!bundle.items.length) return 0;
  let min = Infinity;
  for (const it of bundle.items) {
    const p = byId[it.product_id];
    if (!p) return 0;
    min = Math.min(min, Math.floor(p.stock / it.qty + 1e-9));
  }
  return Math.max(0, min);
}

const bundleContents = (bundle, byId) => bundle.items
  .map((it) => { const p = byId[it.product_id]; return p ? `${fmtQty(it.qty)} ${p.unit} ${p.name}` : `${fmtQty(it.qty)} (barang dihapus)`; })
  .join(', ');

// Barang dan paket dalam satu bentuk yang sama, siap ditampilkan dan dimasukkan ke keranjang.
// max = stok yang bisa dijual, low = perlu diberi tanda.
export function catalogEntries(products, bundles) {
  const byId = byIdOf(products);
  const productEntries = products.map((p) => ({
    key: 'p:' + p.id, type: 'product', id: p.id, name: p.name, price: p.price, unit: p.unit,
    max: p.stock, step: stepOf(p.unit), low: isLow(p), image: p.image_url, added: p.added,
    barcode: p.barcode.toLowerCase(), description: p.description
  }));
  const bundleEntries = bundles.map((b) => {
    const max = bundleStock(b, byId);
    return {
      key: 'b:' + b.id, type: 'bundle', id: b.id, name: b.name, price: b.price, unit: 'paket',
      max, step: 1, low: max <= 2, added: b.added, contents: bundleContents(b, byId)
    };
  });
  return {
    products: productEntries,
    bundles: bundleEntries,
    byKey: Object.fromEntries([...productEntries, ...bundleEntries].map((e) => [e.key, e]))
  };
}

// Sisa keranjang setelah dikurangi barang yang ternyata sudah tercatat pada percobaan sebelumnya.
export function unsold(cart, sold, keyOf) {
  const left = { ...cart };
  for (const it of sold || []) {
    const key = keyOf(it);
    const qty = round2((left[key] || 0) - it.qty);
    if (qty > 0) left[key] = qty;
    else delete left[key];
  }
  return left;
}
