'use client';

// Satu kerangka untuk semua halaman staf: sesi, layar login, info toko, dan menu.
// Tetap terpasang saat pindah menu, jadi halaman tidak perlu mengurus login sendiri-sendiri.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { logout, fetchSession, memory } from '@/client/api.js';
import { clearCart } from '@/client/cart-store.js';
import AppShell from './AppShell.js';
import LoginScreen from './LoginScreen.js';
import Splash from './Splash.js';
import { pageOf } from './nav.js';

const Staff = createContext(null);
// { user, store, setStore, refreshStore, signOut }
export const useStaff = () => useContext(Staff);

export default function StaffShell({ children }) {
  const [user, setUser] = useState(() => memory.session?.user || undefined); // undefined = belum tahu
  const [store, setStoreState] = useState(() => memory.store || { name: 'MULIA STORE', description: '', phone: '' });
  const [waiting, setWaiting] = useState(false);
  const retry = useRef(null);
  const page = pageOf(usePathname());

  // Isi yang sama tidak menggambar ulang seluruh halaman.
  const setStore = useCallback((next) => {
    memory.store = next;
    setStoreState((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next));
  }, []);

  // Info toko bisa diubah admin lain; ambil ulang sebelum diubah atau dicetak.
  const refreshStore = useCallback(() => fetchSession().then((s) => {
    if (s?.settings) setStore(s.settings);
    return Boolean(s?.settings);
  }), [setStore]);

  const load = useCallback(() => fetchSession().then((s) => {
    clearTimeout(retry.current);
    if (!s) { // sinyal atau server bermasalah, bukan berarti belum login
      setWaiting(true);
      retry.current = setTimeout(load, 3000);
      return;
    }
    if (s.settings) setStore(s.settings);
    setUser(s.user || null);
  }), [setStore]);

  useEffect(() => {
    load();
    const onLock = () => setUser(null);
    window.addEventListener('kasir:locked', onLock);
    return () => { window.removeEventListener('kasir:locked', onLock); clearTimeout(retry.current); };
  }, [load]);

  useEffect(() => { document.title = user && page.title ? `${page.title} - ${store.name}` : store.name; }, [user, page, store.name]);

  const signOut = useCallback(async () => {
    clearCart(user?.id);
    await logout();
    setUser(null);
  }, [user]);

  const context = useMemo(() => ({ user, store, setStore, refreshStore, signOut }), [user, store, setStore, refreshStore, signOut]);

  if (user === undefined) return <Splash name={store.name} message={waiting ? 'Belum bisa terhubung. Mencoba lagi...' : 'Memuat...'} />;
  if (!user) return <LoginScreen storeName={store.name} onUnlocked={load} />;

  const denied = page.admin && user.role !== 'admin';
  return (
    <Staff.Provider value={context}>
      <AppShell page={page}>
        {denied ? <main className="page page-narrow"><p>Halaman ini khusus admin.</p></main> : children}
      </AppShell>
    </Staff.Provider>
  );
}
