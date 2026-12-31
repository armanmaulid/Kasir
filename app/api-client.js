// Di sinyal lemah, permintaan bisa menggantung selamanya; hentikan setelah beberapa detik.
const timeout = (ms) => (typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(ms) : undefined);

// Yang terakhir diketahui, supaya pindah menu langsung tampil. Hanya di memori, hilang saat keluar.
export const memory = {};
let asking = null;
export function forget() {
  asking = null;
  for (const k of Object.keys(memory)) delete memory[k];
}

// Pembungkus fetch: sesi login disimpan di cookie HttpOnly (dikirim otomatis oleh browser).
// Saat server menjawab 401, beri tahu halaman lewat event 'kasir:locked' agar layar login tampil.
export async function api(path, options = {}) {
  let res;
  try {
    res = await fetch(path, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      cache: 'no-store',
      signal: timeout(25000)
    });
  } catch {
    const err = new Error('Tidak bisa terhubung ke server.');
    err.unknown = true; // tidak tahu apakah server sempat menyimpan
    throw err;
  }
  if (res.status === 401) {
    forget();
    const err = new Error('Sesi berakhir. Silakan masuk lagi.');
    err.authRequired = true;
    try { window.dispatchEvent(new Event('kasir:locked')); } catch {}
    throw err;
  }
  const data = await res.json().catch(() => null);
  if (res.ok && data === null) {
    const err = new Error('Sambungan terputus. Coba lagi.');
    err.unknown = true;
    throw err;
  }
  if (!res.ok) {
    const err = new Error(data?.error || 'Terjadi kesalahan');
    err.code = data?.code;
    err.unknown = res.status >= 500;
    throw err;
  }
  if (options.method && options.method !== 'GET') {
    try { window.dispatchEvent(new Event('kasir:changed')); } catch {}
  }
  return data;
}

export async function login(email, password) {
  let res;
  try {
    res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
      cache: 'no-store',
      signal: timeout(25000)
    });
  } catch {
    throw new Error('Tidak bisa terhubung ke server.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Gagal masuk.');
  forget();
  return data;
}

export async function logout() {
  forget();
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store'
    });
  } catch {}
}

// null = belum bisa dicek (sinyal/server), bukan berarti belum login.
// Beberapa bagian layar bertanya bersamaan; cukup satu permintaan.
export function fetchSession() {
  if (!asking) {
    const mine = askSession().then((s) => {
      if (asking === mine) { asking = null; if (s) memory.session = s; }
      return s;
    });
    asking = mine;
  }
  return asking;
}

async function askSession() {
  try {
    const res = await fetch('/api/auth/session', { cache: 'no-store', signal: timeout(15000) });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}
