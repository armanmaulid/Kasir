import { db } from '@/server/db.js';
import { staffRoute } from '@/server/http.js';

// Jumlah pesanan online yang menunggu, untuk tanda di menu. Ringan karena ditanyakan berkala.
export const GET = staffRoute(async () => {
  const [row] = await db()`SELECT count(*)::int AS count FROM orders WHERE status = 'new'`;
  return row;
});
