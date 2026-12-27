'use client';

import { useEffect, useState } from 'react';
import { fetchSession } from './api-client.js';

// Pengguna yang sedang masuk; dimuat ulang saat layar terkunci/terbuka.
export default function useMe(locked = false) {
  const [me, setMe] = useState(null);
  useEffect(() => {
    let alive = true;
    setMe(null);
    if (!locked) fetchSession().then((s) => { if (alive) setMe(s?.user || null); });
    return () => { alive = false; };
  }, [locked]);
  return me;
}
