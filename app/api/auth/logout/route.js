import { endSession } from '@/server/auth.js';

export async function POST(req) {
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': await endSession(req), 'Cache-Control': 'no-store' } });
}
