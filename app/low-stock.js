'use client';

import { useEffect, useState } from 'react';
import { api, memory } from './api-client.js';

export function countLow(products) {
  const low = products.filter((p) => p.stock <= p.min_stock);
  const habis = low.filter((p) => p.stock <= 0).length;
  return { habis, menipis: low.length - habis };
}

export const lowText = ({ habis, menipis }) => [habis && `${habis} habis`, menipis && `${menipis} menipis`].filter(Boolean).join(' · ');

// Diperbarui saat halaman dibuka, setelah ada perubahan data, dan saat aplikasi dibuka lagi.
export default function useLowStock(enabled) {
  const [low, setLow] = useState(() => memory.low || null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const load = () => api('/api/stock-alert').then((r) => { memory.low = r; if (alive) setLow(r); }).catch(() => {});
    const back = () => { if (document.visibilityState === 'visible') load(); };
    load();
    window.addEventListener('kasir:changed', load);
    document.addEventListener('visibilitychange', back);
    return () => { alive = false; window.removeEventListener('kasir:changed', load); document.removeEventListener('visibilitychange', back); };
  }, [enabled]);
  return enabled ? low : null;
}
