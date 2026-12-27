import { randomBytes } from 'node:crypto';
import { db, ensureSchema } from '../../../lib/db.js';
import { clientIpHash, fail } from '../../../lib/auth.js';
import { listProducts } from '../../../lib/product.js';
import { parseItems, order } from '../../../lib/stock.js';

export const dynamic = 'force-dynamic';

// Tanpa login. Hanya data yang aman dilihat pelanggan (tanpa harga beli & supplier).
export async function GET() {
  try {
    await ensureSchema();
    const [settings] = await db()`SELECT name, description, phone, address, whatsapp, email, hours FROM settings WHERE id = 1`;
    const products = await listProducts({ publicOnly: true });
    const bundles = await db()`
      SELECT b.id::text AS id, b.name, b.price::float8 AS price,
             jsonb_agg(jsonb_build_object('product_id', bi.product_id::text, 'qty', bi.qty::float8) ORDER BY bi.id) AS items
      FROM bundles b JOIN bundle_items bi ON bi.bundle_id = b.id GROUP BY b.id ORDER BY lower(b.name)`;
    const shown = new Set(products.map((p) => p.id));
    return Response.json({ settings, products, bundles: bundles.filter((b) => b.items.every((i) => shown.has(i.product_id))) });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req) {
  try {
    await ensureSchema();
    const b = await req.json().catch(() => ({}));
    const items = parseItems(b.items);
    const name = String(b.name ?? '').trim().slice(0, 100);
    const phone = String(b.phone ?? '').trim().slice(0, 30);
    const address = String(b.address ?? '').trim().slice(0, 300);
    const delivery = b.delivery === 'antar' ? 'antar' : 'ambil';
    const payment = b.payment === 'transfer' ? 'transfer' : 'tunai';
    if (!items) return Response.json({ error: 'Keranjang tidak valid' }, { status: 400 });
    if (!name || phone.replace(/\D/g, '').length < 8) return Response.json({ error: 'Isi nama dan nomor HP yang benar.' }, { status: 400 });
    if (delivery === 'antar' && !address) return Response.json({ error: 'Isi alamat pengantaran.' }, { status: 400 });

    // Batasi pesanan iseng: 5 pesanan per 10 menit dari satu jaringan
    const ipHash = clientIpHash(req, 'order');
    const [{ n }] = await db()`SELECT count(*)::int AS n FROM orders WHERE ip_hash = ${ipHash} AND created_at > now() - interval '10 minutes'`;
    if (n >= 5) return Response.json({ error: 'Terlalu banyak pesanan. Coba lagi beberapa menit lagi.' }, { status: 429 });

    const code = 'MS-' + randomBytes(5).toString('hex').toUpperCase();
    const r = await order({ items, code, name, phone, address, delivery, payment, ipHash });
    if (!r?.result) return Response.json({ error: 'Stok tidak cukup. Muat ulang halaman.' }, { status: 409 });
    return Response.json(r.result, { status: 201 });
  } catch (e) {
    return fail(e);
  }
}
