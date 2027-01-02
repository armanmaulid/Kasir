'use client';

// Layar kasir.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useStaff } from '@/components/StaffShell.js';
import Logo from '@/components/Logo.js';
import Icon from '@/components/Icons.js';
import Splash from '@/components/Splash.js';
import Receipt from '@/components/Receipt.js';
import ConfirmDialog from '@/components/ConfirmDialog.js';
import LowStockAlert from '@/components/LowStockAlert.js';
import { useToast } from '@/components/Toast.js';
import { usePolling } from '@/client/hooks.js';
import { useStoreData } from '@/client/store-data.js';
import { publishLow } from '@/client/low-stock.js';
import { catalogEntries, countLow } from '@/lib/catalog.js';
import { rp } from '@/lib/format.js';
import useCart from './_kasir/useCart.js';
import ProductList from './_kasir/ProductList.js';
import CartPanel from './_kasir/CartPanel.js';

function useOnline() {
  return useSyncExternalStore(
    (fn) => {
      window.addEventListener('online', fn);
      window.addEventListener('offline', fn);
      return () => { window.removeEventListener('online', fn); window.removeEventListener('offline', fn); };
    },
    () => navigator.onLine,
    () => true
  );
}

export default function KasirPage() {
  const { user, store, setStore } = useStaff();
  const isAdmin = user.role === 'admin';
  const { data, error, sync } = useStoreData(user.id, setStore);
  usePolling(sync, data ? 10000 : 3000); // belum ada data: coba lebih sering
  const online = useOnline();

  const entries = useMemo(() => catalogEntries(data?.products || [], data?.bundles || []), [data]);
  const low = useMemo(() => countLow(data?.products || []), [data]);
  useEffect(() => { if (data) publishLow(low); }, [data, low]);

  const [toast, notify] = useToast('error');
  const [receipt, setReceipt] = useState(null);
  const basket = useCart({
    userId: user.id, byKey: entries.byKey, notify, sync,
    onSold: (r) => setReceipt({ sale: r.sale, paid: r.paid, store })
  });
  const count = basket.lines.length;

  const [confirm, setConfirm] = useState(false);
  const searchRef = useRef(null);
  // Saat sedang mengetik di kotak cari, menyentuh barang tidak menutup keyboard (tampilan tidak bergeser).
  const keepKeyboard = useRef((e) => { if (document.activeElement === searchRef.current) e.preventDefault(); }).current;

  // Layar bayar di HP ikut tombol kembali.
  const [showPay, setShowPay] = useState(false);
  useEffect(() => {
    const onPop = () => setShowPay(false);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const openPay = () => { searchRef.current?.blur(); window.history.pushState({ ...window.history.state, kasirPay: true }, ''); setShowPay(true); };
  const closePay = () => {
    if (window.history.state?.kasirPay) window.history.back();
    setShowPay(false);
  };
  useEffect(() => { if (showPay && data && !count) closePay(); }, [showPay, data, count]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'F9' || document.querySelector('[role=dialog]')) return;
      e.preventDefault();
      if (count) basket.checkout();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [count, basket.checkout]);

  if (!data) return <Splash name={store.name} message={error || !online ? 'Belum bisa terhubung. Mencoba lagi...' : 'Memuat data toko...'} />;

  return (
    <>
      <main className="pos">
        <div className="pos-main">
          <header className="pos-head">
            <div className="pos-brand"><Logo size={34} /><h1>Kasir</h1></div>
            <span>{user.name} · {store.name}</span>
          </header>

          {isAdmin && <LowStockAlert low={low} />}

          <ProductList entries={entries} cart={basket.cart} onStep={basket.step} onAdd={basket.add} today={data.today}
            lowCount={low.habis + low.menipis} isAdmin={isAdmin} searchRef={searchRef} keepKeyboard={keepKeyboard} notify={notify}
            notice={!online ? 'Tidak ada koneksi. Keranjang tetap tersimpan.' : error} />
        </div>

        <CartPanel basket={basket} online={online} open={showPay} onBack={closePay} onAskClear={() => setConfirm(true)} />
      </main>

      {count > 0 && !showPay && (
        <button type="button" className="floatbar paybar" onMouseDown={keepKeyboard} onClick={openPay}>
          <span>{count} barang</span>
          <strong>Bayar {rp(basket.total)} <Icon name="arrowright" size={18} /></strong>
        </button>
      )}

      {receipt && <Receipt {...receipt} onClose={() => setReceipt(null)} />}
      {confirm && (
        <ConfirmDialog title="Kosongkan Keranjang" confirmLabel="Kosongkan" danger
          message={basket.txn?.pending
            ? 'Transaksi ini mungkin sudah tersimpan. Cek menu Riwayat dulu sebelum mengosongkan.'
            : 'Semua barang di keranjang dan nominal uang diterima akan dihapus.'}
          onConfirm={() => { basket.clear(); setConfirm(false); }} onClose={() => setConfirm(false)} />
      )}
      {toast}
    </>
  );
}
