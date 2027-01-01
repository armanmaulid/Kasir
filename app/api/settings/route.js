import { adminRoute } from '@/server/http.js';
import { parseSettings } from '@/server/validate.js';
import { saveSettings } from '@/server/catalog.js';

export const PUT = adminRoute(async ({ req }) => ({ settings: await saveSettings(parseSettings(await req.json())) }));
