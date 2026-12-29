// Keranjang disimpan di browser, terpisah per akun, agar tidak hilang saat reload atau pindah menu.
const keyOf = (userId) => `kasir-cart:${userId}`;

export function readCart(userId) {
  try {
    const v = JSON.parse(localStorage.getItem(keyOf(userId)));
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

export function writeCart(userId, data) {
  try {
    if (Object.keys(data.cart).length) localStorage.setItem(keyOf(userId), JSON.stringify(data));
    else localStorage.removeItem(keyOf(userId));
  } catch {}
}

// Dipanggil saat tombol Keluar ditekan.
export function clearCart(userId) {
  if (userId) writeCart(userId, { cart: {} });
}

export function newRequestId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}
