'use client';

import { useEffect, useState } from 'react';
import { fetchSession, memory } from './api-client.js';

// Pengguna yang sedang masuk; dimuat ulang saat layar terkunci/terbuka.
export default function useMe(locked = false) {
  const [me, setMe] = useState(() => memory.session?.user || null);
  useEffect(() => {
    let alive = true;
    let retry;
    if (locked) setMe(null);
    const load = () => fetchSession().then((s) => {
      if (!alive) return;
      if (s) setMe(s.user || null);
      else retry = setTimeout(load, 3000);
    });
    if (!locked) load();
    return () => { alive = false; clearTimeout(retry); };
  }, [locked]);
  return me;
}
