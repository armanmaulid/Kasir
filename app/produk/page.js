'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, logout, memory } from '../api-client.js';
import Logo from '../Logo.js';
import Icon from '../Icons.js';
import AppShell from '../AppShell.js';
import LoginScreen from '../LoginScreen.js';
import ProductModal from '../ProductModal.js';
import BundleModal from '../BundleModal.js';
import ConfirmDialog from '../ConfirmDialog.js';
import useMe from '../useMe.js';
import Thumb from '../Thumb.js';
import RestockModal from '../RestockModal.js';
import { clearCart } from '../cart-store.js';
import { rp } from '../format.js';

function bundleStock(bundle, byId) {
  if (!bundle.items.length) return 0;
  let min = Infinity;
  for (const it of bundle.items) {
    const p = byId[it.product_id];
    if (!p) return 0;
    min = Math.min(min, Math.floor(p.stock / it.qty + 1e-9));
  }
  return Number.isFinite(min) ? Math.max(0, min) : 0;
}

export default function ProdukPage() {
  const [products, setProducts] = useState(() => memory.products || []);
  const [bundles, setBundles] = useState(() => memory.bundles || []);
  const [settings, setSettings] = useState(() => memory.store || { name: 'MULIA STORE', description: '', phone: '' });
  const [locked, setLocked] = useState(false);
  const [loaded, setLoaded] = useState(() => !!(memory.products && memory.bundles));
  const [error, setError] = useState('');
  const [productModal, setProductModal] = useState(null); // null | { product: object|null }
  const [bundleModal, setBundleModal] = useState(null);   // null | { bundle: object|null }
  const [confirm, setConfirm] = useState(null);
  const [restockTarget, setRestockTarget] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const me = useMe(locked);

  const notify = useCallback((msg, tone = 'ok') => {
    setToast({ msg, tone });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const refresh = useCallback(async () => {
    try {
      const [p, b, s] = await Promise.all([api('/api/products'), api('/api/bundles'), api('/api/settings')]);
      Object.assign(memory, { products: p.products, bundles: b.bundles, store: s.settings });
      setProducts(p.products);
      setBundles(b.bundles);
      setSettings(s.settings);
      setError('');
    } catch (e) {
      if (e.authRequired) { setLocked(true); setError(''); }
      else setError(e.message);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    const onLock = () => setLocked(true);
    window.addEventListener('kasir:locked', onLock);
    return () => window.removeEventListener('kasir:locked', onLock);
  }, []);

  useEffect(() => {
    if (locked) return;
    refresh();
  }, [locked, refresh]);

  useEffect(() => { document.title = 'Produk & Paket - ' + settings.name; }, [settings.name]);

  async function handleLogout() {
    clearCart(me?.id);
    await logout();
    setProducts([]);
    setBundles([]);
    setError('');
    setConfirm(null);
    setProductModal(null);
    setBundleModal(null);
    setLoaded(false);
    setLocked(true);
  }

  const byId = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const units = useMemo(() => [...new Set(products.map((p) => p.unit))], [products]);

  function askRemoveProduct(p) {
    setConfirm({
      title: 'Hapus Barang',
      message: `Hapus "${p.name}" dari daftar? Tindakan ini tidak bisa dibatalkan.`,
      confirmLabel: 'Hapus',
      danger: true,
      onConfirm: async () => {
        try {
          await api(`/api/products/${p.id}`, { method: 'DELETE' });
          await refresh();
          notify('Barang dihapus');
        } catch (err) {
          if (!err.authRequired) notify(err.message, 'error');
        }
        setConfirm(null);
      }
    });
  }

  function askRemoveBundle(b) {
    setConfirm({
      title: 'Hapus Paket',
      message: `Hapus paket "${b.name}"? Barang isinya tidak ikut terhapus.`,
      confirmLabel: 'Hapus',
      danger: true,
      onConfirm: async () => {
        try {
          await api(`/api/bundles/${b.id}`, { method: 'DELETE' });
          await refresh();
          notify('Paket dihapus');
        } catch (err) {
          if (!err.authRequired) notify(err.message, 'error');
        }
        setConfirm(null);
      }
    });
  }

  if (locked) {
    return <LoginScreen storeName={settings.name} onUnlocked={() => { setLoaded(false); setLocked(false); }} />;
  }

  if (loaded && me && me.role !== 'admin') {
    return (
      <AppShell store={settings} active="produk" subtitle="Khusus admin" onLogout={handleLogout}>
        <main className="page page-manage"><p>Halaman ini khusus admin.</p></main>
      </AppShell>
    );
  }

  if (!loaded || !me) {
    return (
      <div className="splash">
        <div className="splash-inner">
          <Logo size={56} />
          <div className="splash-name">{settings.name}</div>
          <div className="splash-spin" aria-hidden="true" />
          <p>Memuat data produk...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <AppShell store={settings} active="produk" subtitle="Kelola produk & paket" onLogout={handleLogout}>
        {error && <div className="errbar" role="alert">{error}</div>}

        <main className="page page-manage">
          <div className="manage-head">
            <div>
              <p className="page-subtitle">Atur nama, harga, stok, satuan, dan isi paket. Perubahan langsung tampil di kasir.</p>
            </div>
            <div className="manage-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setProductModal({ product: null })}>
                <Icon name="plus" size={16} /> Tambah Barang
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setBundleModal({ bundle: null })}>
                <Icon name="package" size={16} /> Buat Paket
              </button>
            </div>
          </div>

          {products.some((p) => p.stock <= p.min_stock) && (
            <Link className="reorder-link" href="/supplier">
              {products.filter((p) => p.stock <= p.min_stock).length} barang habis atau menipis. <strong>Pesan ke supplier →</strong>
            </Link>
          )}

          <div className="manage-stack">
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2 className="panel-title">Daftar Barang</h2>
                  <p className="panel-sub">{products.length} produk terdaftar</p>
                </div>
              </div>

              {!products.length ? (
                <div className="empty-state">
                  <div className="empty-icon"><Icon name="box" size={26} /></div>
                  <div>
                    <strong>Belum ada barang</strong>
                    <p>Tambahkan barang pertama agar bisa mulai berjualan di kasir.</p>
                  </div>
                </div>
              ) : (
                <div className="manage-list">
                  {products.map((p) => {
                    const out = p.stock <= 0;
                    const low = p.stock <= p.min_stock;
                    return (
                      <div className="manage-row" key={p.id}>
                        <Thumb name={p.name} image={p.image_url} />
                        <div className="manage-main">
                          <div className="pname">{p.name}</div>
                          <div className="manage-meta">{rp(p.price)} / {p.unit}</div>
                        </div>
                        <span className={'stock-pill' + (out ? ' out' : low ? ' low' : '')}>
                          {out ? 'Habis' : low ? 'Menipis' : 'Stok'} · {p.stock} {p.unit}
                        </span>
                        <div className="manage-btns">
                          <button type="button" className="btn btn-secondary btn-sm" aria-label={`Tambah stok ${p.name}`}
                            onClick={() => setRestockTarget(p)}>
                            <Icon name="plus" size={15} /> Stok
                          </button>
                          <button type="button" className="btn btn-ghost btn-sm" aria-label={`Edit ${p.name}`}
                            onClick={() => setProductModal({ product: p })}>
                            <Icon name="edit" size={15} /> Edit
                          </button>
                          <button type="button" className="icon-btn sm danger-soft" aria-label={`Hapus ${p.name}`} title="Hapus barang"
                            onClick={() => askRemoveProduct(p)}>
                            <Icon name="trash" size={16} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2 className="panel-title">Paket / Set Barang</h2>
                  <p className="panel-sub">{bundles.length} paket terdaftar</p>
                </div>
              </div>

              {!bundles.length ? (
                <div className="empty-state">
                  <div className="empty-icon"><Icon name="package" size={26} /></div>
                  <div>
                    <strong>Belum ada paket</strong>
                    <p>Gabungkan beberapa barang dengan satu harga, mis. Paket Bumbu Dapur.</p>
                  </div>
                </div>
              ) : (
                <div className="manage-list">
                  {bundles.map((b) => {
                    const stock = bundleStock(b, byId);
                    const out = stock <= 0;
                    const low = stock <= 2;
                    const contents = b.items.map((it) => `${it.qty} ${byId[it.product_id]?.unit || ''} ${byId[it.product_id]?.name || '(barang dihapus)'}`.trim()).join(', ');
                    return (
                      <div className="manage-row" key={b.id}>
                        <div className="product-thumb bundle" aria-hidden="true"><Icon name="package" size={20} /></div>
                        <div className="manage-main">
                          <div className="pname">{b.name} <span className="badge">PAKET</span></div>
                          <div className="manage-meta">{rp(b.price)} / paket</div>
                          <div className="bundle-contents">Isi: {contents || '-'}</div>
                        </div>
                        <span className={'stock-pill' + (out ? ' out' : low ? ' low' : '')}>
                          {out ? 'Habis' : low ? 'Menipis' : 'Stok'} · {stock} paket
                        </span>
                        <div className="manage-btns">
                          <button type="button" className="btn btn-ghost btn-sm" aria-label={`Edit paket ${b.name}`}
                            onClick={() => setBundleModal({ bundle: b })}>
                            <Icon name="edit" size={15} /> Edit
                          </button>
                          <button type="button" className="icon-btn sm danger-soft" aria-label={`Hapus paket ${b.name}`} title="Hapus paket"
                            onClick={() => askRemoveBundle(b)}>
                            <Icon name="trash" size={16} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </main>
      </AppShell>

      {productModal && (
        <ProductModal product={productModal.product} units={units}
          onClose={() => setProductModal(null)}
          onSaved={() => {
            const edited = !!productModal.product;
            setProductModal(null);
            refresh();
            notify(edited ? 'Barang diperbarui' : 'Barang ditambahkan');
          }} />
      )}
      {bundleModal && (
        <BundleModal products={products} bundle={bundleModal.bundle}
          onClose={() => setBundleModal(null)}
          onSaved={() => {
            const edited = !!bundleModal.bundle;
            setBundleModal(null);
            refresh();
            notify(edited ? 'Paket diperbarui' : 'Paket dibuat');
          }} />
      )}
      {restockTarget && (
        <RestockModal product={restockTarget} onClose={() => setRestockTarget(null)}
          onDone={(already) => { setRestockTarget(null); refresh(); notify(already ? `Stok sudah ditambah ${String(already).replace('.', ',')} pada percobaan pertama, tidak ditambah lagi.` : 'Stok ditambah'); }} />
      )}
      {confirm && (
        <ConfirmDialog title={confirm.title} message={confirm.message} confirmLabel={confirm.confirmLabel}
          danger={confirm.danger} onConfirm={confirm.onConfirm} onClose={() => setConfirm(null)} />
      )}
      {toast && (
        <div className={`toast ${toast.tone}`} role={toast.tone === 'error' ? 'alert' : 'status'} onClick={() => setToast(null)}>
          {toast.msg}
        </div>
      )}
    </>
  );
}
