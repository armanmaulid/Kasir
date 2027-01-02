'use client';

// Jumlah pesanan online yang menunggu, untuk tanda di menu Pesanan (admin dan kasir).
// Layar kasir dan halaman Pesanan sudah bertanya ke server sendiri, jadi mereka memberikan angkanya langsung.
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { api, memory } from './api.js';
import { usePolling } from './hooks.js';

const listeners = new Set();
const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export function publishOrders(count) {
  if (memory.orders === count) return;
  memory.orders = count;
  listeners.forEach((fn) => fn());
}

export const useNewOrders = () => useSyncExternalStore(subscribe, () => memory.orders || 0, () => 0);

// Di halaman lain: tanyakan saat pindah menu, saat aplikasi dibuka lagi, dan tiap 15 detik selama layar menyala.
export function useNewOrdersWatcher(enabled, page) {
  const load = useCallback(() => {
    if (enabled) api('/api/orders/count').then((r) => publishOrders(r.count)).catch(() => {});
  }, [enabled]);
  useEffect(() => { load(); }, [load, page]);
  usePolling(load, 15000);
}
