import { publicRoute } from '@/server/http.js';
import { getUser } from '@/server/auth.js';
import { getSettings } from '@/server/catalog.js';

// Pengguna yang sedang masuk (atau null) + info toko, untuk layar login dan menu.
export const GET = publicRoute(async ({ req }) => {
  const [user, settings] = await Promise.all([getUser(req), getSettings()]);
  return { user, settings };
});
