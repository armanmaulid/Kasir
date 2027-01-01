import { adminRoute } from '@/server/http.js';
import { parseProduct } from '@/server/validate.js';
import { insertProduct } from '@/server/catalog.js';

export const POST = adminRoute(async ({ req }) => {
  const product = await insertProduct(parseProduct(await req.json()));
  return Response.json({ product }, { status: 201 });
});
