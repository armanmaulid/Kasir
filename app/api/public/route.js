// Toko online: tanpa login. Hanya data yang aman dilihat pelanggan (tanpa harga beli & supplier).
import { randomBytes } from 'node:crypto';
import { db } from '@/server/db.js';
import { publicRoute, reject } from '@/server/http.js';
import { clientIpHash } from '@/server/auth.js';
import { parseItems, requestIdOf, text } from '@/server/validate.js';
import { getSettings, listProducts, listBundles } from '@/server/catalog.js';
import { order, findOrder } from '@/server/stock.js';

export const GET = publicRoute(async () => {
  const [settings, products, bundles] = await Promise.all([getSettings(), listProducts({ publicOnly: true }), listBundles()]);
  const shown = new Set(products.map((p) => p.id));
  return { settings, products, bundles: bundles.filter((b) => b.items.length && b.items.every((i) => shown.has(i.product_id))) };
});

// Data pemesan dirapikan dengan cara yang sama saat disimpan dan saat dibandingkan pada kiriman ulang.
function customer(b) {
  return {
    name: text(b.name, 100),
    phone: text(b.phone, 30),
    address: text(b.address, 300),
    delivery: b.delivery === 'antar' ? 'antar' : 'ambil',
    payment: b.payment === 'transfer' ? 'transfer' : 'tunai'
  };
}

// requestId sama = percobaan yang sama: kalau sudah tersimpan, dikembalikan lagi tanpa memesan stok lagi.
export const POST = publicRoute(async ({ req }) => {
  const b = await req.json().catch(() => ({}));
  const requestId = requestIdOf(b.requestId);
  // Diperiksa paling awal, supaya kiriman ulang tidak tertahan validasi atau batas pesanan.
  const before = await findOrder(requestId);
  if (before) return repeated(before, b);

  const items = parseItems(b.items);
  const who = customer(b);
  if (!items) reject('Keranjang tidak valid');
  if (!who.name || who.phone.replace(/\D/g, '').length < 8) reject('Isi nama dan nomor HP yang benar.');
  if (who.delivery === 'antar' && !who.address) reject('Isi alamat pengantaran.');
  // Admin bisa mematikan salah satu cara, jadi diperiksa lagi di sini walau tombolnya sudah disembunyikan.
  const open = await getSettings();
  if (!(who.delivery === 'antar' ? open.delivery_on : open.pickup_on)) {
    reject(who.delivery === 'antar' ? 'Pengantaran sedang tidak tersedia.' : 'Ambil di toko sedang tidak tersedia.', 409);
  }
  if (!(who.payment === 'transfer' ? open.transfer_on : open.cash_on)) {
    reject(who.payment === 'transfer' ? 'Pembayaran transfer sedang tidak tersedia.' : 'Pembayaran tunai sedang tidak tersedia.', 409);
  }

  // Batasi pesanan iseng: 5 pesanan per 10 menit dari satu jaringan
  const ipHash = clientIpHash(req, 'order');
  const [{ n }] = await db()`SELECT count(*)::int AS n FROM orders WHERE ip_hash = ${ipHash} AND created_at > now() - interval '10 minutes'`;
  if (n >= 5) reject('Terlalu banyak pesanan. Coba lagi beberapa menit lagi.', 429);

  const code = 'MS-' + randomBytes(5).toString('hex').toUpperCase();
  let result;
  try {
    result = await order({ items, code, ...who, ipHash, requestId });
  } catch (e) {
    // Dua kiriman bersamaan: yang kalah gagal utuh (stok tidak berubah), kembalikan hasil yang menang.
    const saved = await findOrder(requestId);
    if (saved) return repeated(saved, b);
    throw e;
  }
  if (result?.result) return Response.json(result.result, { status: 201 });
  const saved = await findOrder(requestId);
  if (saved) return repeated(saved, b);
  reject('Stok tidak cukup. Muat ulang halaman.', 409);
});

// Hanya kode, total, dan isi yang dikembalikan; data pemesan tidak dikirim balik.
function repeated(saved, b) {
  if (saved.status === 'cancelled') reject('Pesanan sebelumnya dibatalkan toko. Tekan "Buat pesanan" lagi untuk membuat pesanan baru.', 409, 'CANCELLED');
  const key = (list) => (parseItems(list) || []).map((i) => `${i.type}:${i.id}:${i.qty}`).sort().join('|');
  const changed = key(saved.request) !== key(b.items) || Object.entries(customer(b)).some(([k, v]) => saved[k] !== v);
  return { code: saved.code, total: saved.total, items: saved.items, sold: saved.request, repeated: true, changed };
}
