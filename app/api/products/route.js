import { db, ensureSchema } from '../../../lib/db.js';
import { requireAuth, requireAdmin, getUser, fail } from '../../../lib/auth.js';
import { listProducts, parseProduct } from '../../../lib/product.js';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const denied = await requireAuth(req);
  if (denied) return denied;
  try {
    const user = await getUser(req);
    return Response.json({ products: await listProducts({ admin: user.role === 'admin' }) });
  } catch (e) {
    return fail(e);
  }
}

export async function POST(req) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  try {
    await ensureSchema();
    const { p, error } = parseProduct(await req.json());
    if (error) return Response.json({ error }, { status: 400 });
    const [row] = await db()`
      INSERT INTO products (name, price, unit, stock, description, barcode, image_url, cost, min_stock, supplier_id, visible)
      VALUES (${p.name}, ${p.price}, ${p.unit}, ${p.stock}, ${p.description}, ${p.barcode}, ${p.image_url}, ${p.cost}, ${p.min_stock}, ${p.supplier_id}, ${p.visible})
      RETURNING id::text AS id`;
    return Response.json({ product: row }, { status: 201 });
  } catch (e) {
    return fail(e);
  }
}
