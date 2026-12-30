'use client';

import { useEffect, useRef, useState } from 'react';
import { api, logout, fetchSession, memory } from './api-client.js';
import AppShell from './AppShell.js';
import LoginScreen from './LoginScreen.js';
import { clearCart } from './cart-store.js';

// Menangani login, info toko, dan kerangka. children(me, { store, setStore, signOut }) dirender setelah masuk.
export default function StaffPage({ active, subtitle, adminOnly = false, children }) {
  const [session, setSession] = useState(() => memory.session?.user || undefined);
  const [store, setStore] = useState(() => memory.store || { name: 'MULIA STORE', description: '', phone: '' });
  const [waiting, setWaiting] = useState(false);
  const retry = useRef(null);
  const load = () => fetchSession().then((s) => {
    clearTimeout(retry.current);
    if (s) return setSession(s.user || null);
    setWaiting(true);
    retry.current = setTimeout(load, 3000);
  });

  useEffect(() => {
    load();
    const onLock = () => setSession(null);
    window.addEventListener('kasir:locked', onLock);
    return () => { window.removeEventListener('kasir:locked', onLock); clearTimeout(retry.current); };
  }, []);
  useEffect(() => { if (session) api('/api/settings').then((r) => { memory.store = r.settings; setStore(r.settings); }).catch(() => {}); }, [session?.id]);
  useEffect(() => { document.title = store.name; }, [store.name]);

  if (session === undefined) {
    return (
      <div className="splash">
        <div className="splash-inner">
          <div className="splash-spin" aria-hidden="true" />
          {waiting && <p role="status">Belum bisa terhubung. Mencoba lagi...</p>}
        </div>
      </div>
    );
  }
  if (!session) return <LoginScreen storeName={store.name} onUnlocked={load} />;
  async function signOut() {
    clearCart(session.id);
    await logout();
    setSession(null);
  }
  return (
    <AppShell store={store} active={active} subtitle={subtitle} onLogout={signOut}>
      <main className="page page-history">
        {adminOnly && session.role !== 'admin' ? <p>Halaman ini khusus admin.</p> : children(session, { store, setStore: (s) => { memory.store = s; setStore(s); }, signOut })}
      </main>
    </AppShell>
  );
}
