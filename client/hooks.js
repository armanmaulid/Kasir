'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

// Fungsi yang identitasnya tetap tetapi selalu menjalankan versi terbaru,
// supaya komponen yang di-memo tidak digambar ulang hanya karena fungsinya baru.
export function useStable(fn) {
  const ref = useRef(fn);
  ref.current = fn;
  return useCallback((...args) => ref.current(...args), []);
}

// Ulangi tiap `ms` selama layar menyala (hemat kuota), dan langsung saat dibuka lagi atau sinyal kembali.
export function usePolling(fn, ms) {
  useEffect(() => {
    const tick = () => { if (document.visibilityState === 'visible') fn(); };
    const timer = setInterval(tick, ms);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('online', tick);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', tick); window.removeEventListener('online', tick); };
  }, [fn, ms]);
}

// Ambil satu alamat API. `reload` mengambil ulang; jawaban untuk alamat lama diabaikan.
export function useApi(path) {
  const [state, setState] = useState({ path: null, data: null, error: '' });
  const current = useRef(path);
  current.current = path;
  const reload = useCallback(() => api(path).then(
    (data) => { if (current.current === path) setState({ path, data, error: '' }); },
    (e) => { if (current.current === path && !e.authRequired) setState((s) => ({ path, data: s.path === path ? s.data : null, error: e.message })); }
  ), [path]);
  useEffect(() => { reload(); }, [reload]);
  const fresh = state.path === path;
  return { data: fresh ? state.data : null, error: fresh ? state.error : '', loading: !fresh, reload };
}
