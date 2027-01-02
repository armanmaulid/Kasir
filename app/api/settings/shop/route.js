import { adminRoute } from '@/server/http.js';
import { parseShopOptions } from '@/server/validate.js';
import { saveShopOptions } from '@/server/catalog.js';

export const PUT = adminRoute(async ({ req }) => ({ settings: await saveShopOptions(parseShopOptions(await req.json())) }));
