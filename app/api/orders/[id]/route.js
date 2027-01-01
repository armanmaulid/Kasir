import { staffRoute, reject } from '@/server/http.js';
import { requireId } from '@/server/validate.js';
import { completeOrder, cancelOrder } from '@/server/stock.js';

// body: { action: 'done' | 'cancel' }. Membatalkan hanya boleh admin.
export const POST = staffRoute(async ({ req, user, params }) => {
  const id = requireId(params.id);
  const { action } = await req.json();
  if (action !== 'done' && action !== 'cancel') reject('Aksi tidak dikenal');
  if (action === 'cancel' && user.role !== 'admin') reject('Hanya admin yang boleh membatalkan.', 403);
  const changed = action === 'done' ? await completeOrder(id, user) : await cancelOrder(id);
  if (!changed) reject('Pesanan sudah diproses orang lain.', 409);
  return { ok: true };
});
