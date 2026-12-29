'use client';

import { useEffect, useState } from 'react';
import { api, logout, fetchSession } from './api-client.js';
import AppShell from './AppShell.js';
import LoginScreen from './LoginScreen.js';
import { clearCart } from './cart-store.js';

// Menangani login, info toko, dan kerangka. children(me, { store, setStore, signOut }) dirender setelah masuk.
export default function StaffPage({ active, subtitle, adminOnly = false, children }) {
  const [session, setSession] = useState(undefined);
  const [store, setStore] = useState({ name: 'MULIA STORE', description: '', phone: '' });
  const load = () => fetchSession().then((s) => setSession(s?.user || null));

  useEffect(() => {
    load();
    const onLock = () => setSession(null);
    window.addEventListener('kasir:locked', onLock);
    return () => window.removeEventListener('kasir:locked', onLock);
  }, []);
  useEffect(() => { if (session) api('/api/settings').then((r) => setStore(r.settings)).catch(() => {}); }, [session]);

  if (session === undefined) return <div className="splash"><div className="splash-spin" /></div>;
  if (!session) return <LoginScreen storeName={store.name} onUnlocked={load} />;
  async function signOut() {
    clearCart(session.id);
    await logout();
    setSession(null);
  }
  return (
    <AppShell store={store} active={active} subtitle={subtitle} onLogout={signOut}>
      <main className="page page-history">
        {adminOnly && session.role !== 'admin' ? <p>Halaman ini khusus admin.</p> : children(session, { store, setStore, signOut })}
      </main>
    </AppShell>
  );
}
