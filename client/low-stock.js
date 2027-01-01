'use client';

// Jumlah barang habis/menipis untuk tanda peringatan admin, dipakai bersama oleh menu dan halaman.
import { useEffect, useSyncExternalStore } from 'react';
import { api, memory } from './api.js';

const listeners = new Set();
const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

// Layar kasir sudah punya daftar barangnya, jadi angkanya diberikan langsung.
export function publishLow(next) {
  if (memory.low?.habis === next.habis && memory.low?.menipis === next.menipis) return;
  memory.low = next;
  listeners.forEach((fn) => fn());
}

export const useLowStock = () => useSyncExternalStore(subscribe, () => memory.low || null, () => null);

// Tanyakan ke server saat pindah menu, setelah ada perubahan data, dan saat aplikasi dibuka lagi.
export function useLowStockWatcher(enabled, page) {
  useEffect(() => {
    if (!enabled) return;
    const load = () => api('/api/stock-alert').then(publishLow).catch(() => {});
    const back = () => { if (document.visibilityState === 'visible') load(); };
    load();
    window.addEventListener('kasir:changed', load);
    document.addEventListener('visibilitychange', back);
    return () => { window.removeEventListener('kasir:changed', load); document.removeEventListener('visibilitychange', back); };
  }, [enabled, page]);
}
