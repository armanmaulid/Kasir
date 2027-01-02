'use client';

// Barang, paket, dan rekap hari ini dari /api/sync. Disimpan di memori supaya pindah menu langsung tampil,
// lalu diperbarui hanya kalau server bilang ada perubahan.
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, memory } from './api.js';
import { publishOrders } from './new-orders.js';

export function useStoreData(userId, setStore) {
  const saved = () => (memory.data?.userId === userId ? memory.data : null);
  const [data, setData] = useState(saved);
  const [error, setError] = useState('');
  const shown = useRef(data); // versi yang ditanyakan = versi yang sedang tampil
  const queue = useRef(Promise.resolve());
  const waiting = useRef(0);

  // Paling banyak satu antrean: permintaan baru menunggu yang sedang berjalan.
  const sync = useCallback(() => {
    if (waiting.current > 1) return queue.current;
    waiting.current += 1;
    queue.current = queue.current.then(async () => {
      try {
        const known = shown.current;
        const { settings, orders, ...next } = await api('/api/sync' + (known ? `?v=${known.v}` : ''));
        publishOrders(orders);
        if (next.products) {
          memory.data = { ...next, userId };
          shown.current = memory.data;
          setData(memory.data);
          setStore(settings);
        }
        setError('');
      } catch (e) {
        if (!e.authRequired) setError(e.message);
      }
    }).finally(() => { waiting.current -= 1; });
    return queue.current;
  }, [userId, setStore]);

  useEffect(() => { sync(); }, [sync]);
  return { data, error, sync };
}
