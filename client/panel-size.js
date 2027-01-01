// Lebar sidebar dan keranjang yang bisa digeser. Disimpan di browser ini saja.
// Nilainya dipasang sebagai variabel CSS di <html>, jadi menggeser tidak menggambar ulang React.
export const PANELS = {
  side: { label: 'Ubah lebar menu', css: '--side-w', min: 180, max: 360, mini: 72, snap: 130, grow: 1 },
  cart: { label: 'Ubah lebar keranjang', css: '--cart-w', min: 300, max: 640, grow: -1 }
};

const keyOf = (name) => `kasir-lebar:${name}`;

// Lebar yang dipakai untuk permintaan `width`. Sidebar yang ditarik sangat sempit jadi ikon saja.
export function fitSize(name, width) {
  const { min, max, mini, snap } = PANELS[name];
  if (mini && width < snap) return mini;
  return Math.round(Math.min(max, Math.max(min, width)));
}

// null = kembali ke ukuran bawaan dari CSS.
export function applySize(name, width) {
  const root = document.documentElement;
  const { css, mini } = PANELS[name];
  if (width === null) root.style.removeProperty(css);
  else root.style.setProperty(css, `${width}px`);
  if (mini) root.toggleAttribute(`data-${name}-mini`, width === mini);
}

export function saveSize(name, width) {
  try {
    if (width === null) localStorage.removeItem(keyOf(name));
    else localStorage.setItem(keyOf(name), String(width));
  } catch {}
}

export function restoreSizes() {
  for (const name of Object.keys(PANELS)) {
    let saved = 0;
    try { saved = Number(localStorage.getItem(keyOf(name))); } catch {}
    if (saved > 0) applySize(name, fitSize(name, saved));
  }
}
