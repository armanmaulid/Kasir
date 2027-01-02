import { db, TZ } from '@/server/db.js';
import { staffRoute } from '@/server/http.js';
import { getSettings, listProducts, listBundles, todayTotals } from '@/server/catalog.js';

// v = kode pendek yang berubah setiap kali barang, paket, info toko, penjualan, atau tanggal berubah.
// orders = jumlah pesanan online yang menunggu, ikut di sini supaya layar kasir tidak perlu bertanya dua kali.
async function storeState() {
  const [row] = await db()`
    SELECT md5(concat_ws('|',
      (SELECT string_agg(md5(p::text), '' ORDER BY p.id) FROM products p),
      (SELECT string_agg(md5(b::text), '' ORDER BY b.id) FROM bundles b),
      (SELECT string_agg(md5(i::text), '' ORDER BY i.id) FROM bundle_items i),
      (SELECT md5(s::text) FROM settings s WHERE s.id = 1),
      (SELECT concat(count(*), ':', max(x.id), ':', count(*) FILTER (WHERE x.voided)) FROM sales x WHERE x.created_at >= now() - interval '2 days'),
      (now() AT TIME ZONE ${TZ}::text)::date::text
    )) AS v,
    (SELECT count(*)::int FROM orders WHERE status = 'new') AS orders`;
  return row;
}

// Data toko untuk layar kasir dan produk. Kasir menanyakan ini tiap beberapa detik:
// GET /api/sync?v=<kode terakhir> -> { v } saja kalau tidak ada perubahan (hemat kuota dan baterai),
// atau { v, products, bundles, today, settings } kalau ada. Keduanya selalu menyertakan orders.
export const GET = staffRoute(async ({ req, user }) => {
  const seen = new URL(req.url).searchParams.get('v');
  // Kode dibaca sebelum datanya, jadi data tidak pernah lebih lama daripada kodenya.
  const { v, orders } = await storeState();
  if (seen === v) return { v, orders };
  const [products, bundles, today, settings] = await Promise.all([
    listProducts({ admin: user.role === 'admin' }), listBundles(), todayTotals(), getSettings()
  ]);
  return { v, orders, products, bundles, today, settings };
});
