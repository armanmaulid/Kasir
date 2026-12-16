'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, logout } from './api-client.js';
import Logo from './Logo.js';
import Icon from './Icons.js';
import AppShell from './AppShell.js';
import LoginScreen from './LoginScreen.js';
import SettingsModal from './SettingsModal.js';
import BundleModal from './BundleModal.js';
import Receipt from './Receipt.js';
import Modal from './Modal.js';
import ConfirmDialog from './ConfirmDialog.js';
import RestockModal from './RestockModal.js';
import { rp } from './format.js';

const round2 = (n) => Math.round(n * 100) / 100;
const stepOf = (unit) => (['kg', 'liter', 'l'].includes(String(unit).toLowerCase()) ? 0.5 : 1);
const DEFAULT_UNITS = ['kg', 'liter', 'pcs', 'bungkus', 'karung', 'botol', 'sachet', 'dus'];
const initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

// Stok sebuah paket = berapa set lengkap yang masih bisa dibuat dari stok barang isinya.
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

export default function Page() {
  const [products, setProducts] = useState([]);
  const [bundles, setBundles] = useState([]);
  const [settings, setSettings] = useState({ name: 'MULIA STORE', description: '', phone: '' });
  const [cart, setCart] = useState({}); // 'p:ID' / 'b:ID' -> qty
  const [paid, setPaid] = useState('');
  const [search, setSearch] = useState('');
  const [sales, setSales] = useState({ count: 0, total: 0, recent: [] });
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [form, setForm] = useState({ name: '', price: '', unit: '', stock: '' });
  const [formErr, setFormErr] = useState('');
  const [today, setToday] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [showBundle, setShowBundle] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [locked, setLocked] = useState(false);
  const [toast, setToast] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [restockTarget, setRestockTarget] = useState(null);
  const toastTimer = useRef(null);

  const notify = useCallback((msg, tone = 'error') => {
    setToast({ msg, tone });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const refresh = useCallback(async () => {
    try {
      const [p, b, s, st] = await Promise.all([
        api('/api/products'), api('/api/bundles'), api('/api/sales'), api('/api/settings')
      ]);
      setProducts(p.products);
      setBundles(b.bundles);
      setSales(s);
      setSettings(st.settings);
      setError('');
    } catch (e) {
      if (e.authRequired) { setLocked(true); setError(''); }
      else setError(e.message);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    setToday(new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }));
    const onLock = () => setLocked(true);
    window.addEventListener('kasir:locked', onLock);
    return () => window.removeEventListener('kasir:locked', onLock);
  }, []);

  useEffect(() => {
    if (locked) return;
    refresh();
    const t = setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 5000); // sinkron antar perangkat tiap 5 detik
    const onVis = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onVis); };
  }, [refresh, locked]);

  useEffect(() => { document.title = settings.name; }, [settings.name]);

  async function handleLogout() {
    await logout();
    setProducts([]);
    setBundles([]);
    setSales({ count: 0, total: 0, recent: [] });
    setCart({});
    setPaid('');
    setReceipt(null);
    setError('');
    setLoaded(false);
    setLocked(true);
  }

  const byId = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const bundleById = useMemo(() => Object.fromEntries(bundles.map((b) => [b.id, b])), [bundles]);
  const units = useMemo(() => [...new Set([...DEFAULT_UNITS, ...products.map((p) => p.unit)])], [products]);

  // Baris keranjang: barang biasa atau paket, dengan batas stok masing-masing.
  const cartItems = useMemo(() => {
    const out = [];
    for (const [key, qty] of Object.entries(cart)) {
      const [type, id] = key.split(':');
      if (type === 'p' && byId[id]) {
        const p = byId[id];
        out.push({ key, type: 'product', id, qty, name: p.name, unit: p.unit, price: p.price, max: p.stock, step: stepOf(p.unit) });
      } else if (type === 'b' && bundleById[id]) {
        const b = bundleById[id];
        out.push({
          key, type: 'bundle', id, qty, name: b.name, unit: 'paket', price: b.price,
          max: bundleStock(b, byId), step: 1,
          contents: b.items.map((it) => `${it.qty} ${byId[it.product_id]?.unit || ''} ${byId[it.product_id]?.name || '?'}`.replace('  ', ' '))
        });
      }
    }
    return out;
  }, [cart, byId, bundleById]);

  const total = cartItems.reduce((s, c) => s + c.price * c.qty, 0);
  const itemCount = cartItems.reduce((s, c) => s + c.qty, 0);
  const paidNum = paid === '' ? NaN : Number(paid);

  function addToCart(key, name, unit, max, step) {
    const cur = cart[key] || 0;
    const next = cur ? round2(cur + step) : 1;
    if (next > max) return notify(`Stok ${name} tinggal ${max} ${unit}.`);
    setCart({ ...cart, [key]: next });
  }

  function setQty(c, value) {
    let q = parseFloat(value);
    if (!Number.isFinite(q) || q < 0) q = 0;
    if (c.type === 'bundle') q = Math.floor(q);
    if (q > c.max) { notify(`Stok ${c.name} tinggal ${c.max} ${c.unit}.`); q = c.max; }
    setCart({ ...cart, [c.key]: q });
  }

  function removeFromCart(key) {
    const c = { ...cart };
    delete c[key];
    setCart(c);
  }

  async function addProduct(e) {
    e.preventDefault();
    setBusy(true);
    setFormErr('');
    try {
      await api('/api/products', { method: 'POST', body: JSON.stringify(form) });
      setForm({ name: '', price: '', unit: form.unit, stock: '' });
      setShowAdd(false);
      await refresh();
    } catch (err) {
      if (!err.authRequired) setFormErr(err.message);
    } finally {
      setBusy(false);
    }
  }

  function askRemoveProduct(p) {
    setConfirm({
      title: 'Hapus Barang',
      message: `Hapus "${p.name}" dari daftar? Tindakan ini tidak bisa dibatalkan.`,
      confirmLabel: 'Hapus',
      danger: true,
      onConfirm: async () => {
        try {
          await api(`/api/products/${p.id}`, { method: 'DELETE' });
          removeFromCart('p:' + p.id);
          await refresh();
        } catch (err) {
          if (!err.authRequired) notify(err.message);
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
          removeFromCart('b:' + b.id);
          await refresh();
        } catch (err) {
          if (!err.authRequired) notify(err.message);
        }
        setConfirm(null);
      }
    });
  }

  function askClearCart() {
    setConfirm({
      title: 'Kosongkan Keranjang',
      message: 'Semua barang di keranjang dan nominal uang diterima akan dihapus.',
      confirmLabel: 'Kosongkan',
      danger: true,
      onConfirm: () => { setCart({}); setPaid(''); setConfirm(null); }
    });
  }

  async function checkout() {
    const items = cartItems.filter((x) => x.qty > 0).map((x) => ({ type: x.type, id: x.id, qty: x.qty }));
    if (!items.length) return notify('Keranjang masih kosong.');
    if (!Number.isNaN(paidNum) && paidNum < total) return notify('Uang diterima kurang dari total.');
    setBusy(true);
    try {
      const r = await api('/api/checkout', {
        method: 'POST',
        body: JSON.stringify({ items, paid: Number.isNaN(paidNum) ? null : paidNum })
      });
      setReceipt({ sale: r.sale, paid: r.paid, store: settings });
      setCart({});
      setPaid('');
      await refresh();
    } catch (err) {
      if (!err.authRequired) notify(err.message);
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const q = search.trim().toLowerCase();
  const list = products.filter((p) => p.name.toLowerCase().includes(q));
  const bundleList = bundles.filter((b) => b.name.toLowerCase().includes(q));

  let changeClass = 'changebox';
  let changeLabel = 'Kembalian';
  let changeValue = 0;
  if (!Number.isNaN(paidNum) && total > 0) {
    if (paidNum >= total) { changeClass += ' ok'; changeValue = paidNum - total; }
    else { changeClass += ' short'; changeLabel = 'Uang Kurang'; changeValue = total - paidNum; }
  }

  if (!loaded) {
    return (
      <div className="splash">
        <div className="splash-inner">
          <Logo size={56} />
          <div className="splash-name">{settings.name}</div>
          <div className="splash-spin" aria-hidden="true" />
          <p>Memuat data toko...</p>
        </div>
      </div>
    );
  }

  if (locked) {
    return <LoginScreen storeName={settings.name} onUnlocked={() => { setLoaded(false); setLocked(false); }} />;
  }

  return (
    <>
      <AppShell store={settings} active="kasir" subtitle={today}
        onSettings={() => setShowSettings(true)} onLogout={handleLogout}>
        {error && <div className="errbar" role="alert">{error}</div>}

        <main className="page page-pos">
          <div className="pos-grid">
            <div className="pos-catalog">
              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2 className="panel-title">Daftar Barang</h2>
                    <p className="panel-sub">{list.length} dari {products.length} produk</p>
                  </div>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => { setShowAdd(true); setFormErr(''); }}>
                    <Icon name="plus" size={16} /> Tambah Barang
                  </button>
                </div>

                <div className="search-box">
                  <Icon name="search" size={18} />
                  <input placeholder="Cari barang atau paket..." aria-label="Cari barang atau paket"
                    value={search} onChange={(e) => setSearch(e.target.value)} />
                  {search && (
                    <button type="button" className="search-clear" aria-label="Hapus pencarian" onClick={() => setSearch('')}>
                      <Icon name="close" size={15} />
                    </button>
                  )}
                </div>

                {!list.length ? (
                  <div className="empty-state">
                    <div className="empty-icon"><Icon name="box" size={26} /></div>
                    <div>
                      <strong>{products.length ? 'Barang tidak ditemukan' : 'Belum ada barang'}</strong>
                      <p>{products.length ? 'Coba kata kunci lain atau hapus pencarian.' : 'Tambahkan barang pertama agar bisa mulai berjualan.'}</p>
                    </div>
                  </div>
                ) : (
                  <div className="product-grid">
                    {list.map((p) => {
                      const out = p.stock <= 0;
                      const low = p.stock <= 5;
                      return (
                        <article className={'product-card' + (out ? ' is-out' : '')} key={p.id}>
                          <div className="product-top">
                            <div className="product-thumb" aria-hidden="true">{initials(p.name)}</div>
                            <div className="product-title">
                              <div className="pname">{p.name}</div>
                              <div className="pprice">{rp(p.price)} <span>/ {p.unit}</span></div>
                            </div>
                          </div>
                          <div className="stockrow">
                            <span className={'stock-pill' + (out ? ' out' : low ? ' low' : '')}>
                              {out ? 'Habis' : low ? 'Menipis' : 'Stok'} · {p.stock} {p.unit}
                            </span>
                            <button type="button" className="linkmini" aria-label={`Tambah stok ${p.name}`} onClick={() => setRestockTarget(p)}>
                              <Icon name="plus" size={13} /> Stok
                            </button>
                          </div>
                          <div className="card-actions">
                            <button type="button" className="btn btn-primary add-btn" disabled={out}
                              onClick={() => addToCart('p:' + p.id, p.name, p.unit, p.stock, stepOf(p.unit))}>
                              {out ? 'Habis' : <><Icon name="plus" size={16} /> Tambah</>}
                            </button>
                            <button type="button" className="icon-btn danger-soft" aria-label={`Hapus ${p.name}`} title="Hapus barang"
                              onClick={() => askRemoveProduct(p)}><Icon name="trash" size={16} /></button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="panel">
                <div className="panel-head">
                  <div>
                    <h2 className="panel-title">Paket / Set Barang</h2>
                    <p className="panel-sub">Gabungkan beberapa barang dengan satu harga</p>
                  </div>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowBundle(true)}>
                    <Icon name="plus" size={16} /> Buat Paket
                  </button>
                </div>

                {!bundleList.length ? (
                  <div className="empty-state">
                    <div className="empty-icon"><Icon name="package" size={26} /></div>
                    <div>
                      <strong>{bundles.length ? 'Paket tidak ditemukan' : 'Belum ada paket'}</strong>
                      <p>{bundles.length ? 'Coba kata kunci lain atau hapus pencarian.' : 'Contoh: Paket Bumbu Dapur berisi beberapa barang dengan satu harga.'}</p>
                    </div>
                  </div>
                ) : (
                  <div className="product-grid">
                    {bundleList.map((b) => {
                      const stock = bundleStock(b, byId);
                      const out = stock <= 0;
                      const low = stock <= 2;
                      return (
                        <article className={'product-card bundle-card' + (out ? ' is-out' : '')} key={b.id}>
                          <div className="product-top">
                            <div className="product-thumb bundle" aria-hidden="true"><Icon name="package" size={20} /></div>
                            <div className="product-title">
                              <div className="pname">{b.name} <span className="badge">PAKET</span></div>
                              <div className="pprice">{rp(b.price)} <span>/ paket</span></div>
                            </div>
                          </div>
                          <ul className="contents">
                            {b.items.map((it, i) => (
                              <li key={i}>{it.qty} {byId[it.product_id]?.unit} {byId[it.product_id]?.name || '(barang dihapus)'}</li>
                            ))}
                          </ul>
                          <div className="stockrow">
                            <span className={'stock-pill' + (out ? ' out' : low ? ' low' : '')}>
                              {out ? 'Habis' : low ? 'Menipis' : 'Stok'} · {stock} paket
                            </span>
                          </div>
                          <div className="card-actions">
                            <button type="button" className="btn btn-primary add-btn" disabled={out}
                              onClick={() => addToCart('b:' + b.id, b.name, 'paket', stock, 1)}>
                              {out ? 'Habis' : <><Icon name="plus" size={16} /> Tambah</>}
                            </button>
                            <button type="button" className="icon-btn danger-soft" aria-label={`Hapus paket ${b.name}`} title="Hapus paket"
                              onClick={() => askRemoveBundle(b)}><Icon name="trash" size={16} /></button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>

            <aside className="pos-side">
              <section className="panel order-panel" id="keranjang">
                <div className="panel-head">
                  <div>
                    <h2 className="panel-title">Keranjang</h2>
                    <p className="panel-sub">{cartItems.length ? `${itemCount.toLocaleString('id-ID')} item dipilih` : 'Belum ada item'}</p>
                  </div>
                  {cartItems.length > 0 && (
                    <button type="button" className="btn-text danger" onClick={askClearCart}>Kosongkan</button>
                  )}
                </div>

                {!cartItems.length ? (
                  <div className="cart-empty">
                    <div className="cart-empty-icon"><Icon name="wallet" size={26} /></div>
                    <strong>Keranjang masih kosong</strong>
                    <p>Tekan Tambah pada barang di katalog untuk memulai transaksi.</p>
                  </div>
                ) : (
                  <>
                    <div className="cart-list">
                      {cartItems.map((c) => (
                        <div className="cart-item" key={c.key}>
                          <div className="cart-info">
                            <div className="cart-name">{c.name}</div>
                            <div className="cart-meta">{rp(c.price)} / {c.unit}</div>
                            {c.contents && <div className="cart-contents">Isi: {c.contents.join(', ')}</div>}
                          </div>
                          <div className="cart-ctrl">
                            <input className="qty" type="number" min="0" step={c.type === 'bundle' ? 1 : 'any'} value={c.qty}
                              aria-label={`Jumlah ${c.name}`} onChange={(e) => setQty(c, e.target.value)} />
                            <span className="cart-unit">{c.unit}</span>
                            <button type="button" className="icon-btn sm danger-soft" aria-label={`Hapus ${c.name} dari keranjang`} title="Hapus dari keranjang"
                              onClick={() => removeFromCart(c.key)}><Icon name="close" size={15} /></button>
                          </div>
                          <div className="sub">{rp(c.price * c.qty)}</div>
                        </div>
                      ))}
                    </div>

                    <div className="pay">
                      <div className="totalbox">
                        <div className="label">Total Bayar</div>
                        <div className="amount">{rp(total)}</div>
                      </div>
                      <div className="paidbox">
                        <label htmlFor="paid">Uang Diterima (Nominal)</label>
                        <div className="paidwrap">
                          <span>Rp</span>
                          <input id="paid" type="text" inputMode="numeric" autoComplete="off" placeholder="0"
                            value={paid === '' ? '' : Number(paid).toLocaleString('id-ID')}
                            onChange={(e) => setPaid(e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''))} />
                        </div>
                        <div className="quick">
                          <button type="button" className="chip" onClick={() => setPaid(String(Math.round(total)))}>Uang Pas</button>
                          {[20000, 50000, 100000].map((n) => (
                            <button type="button" key={n} className="chip" onClick={() => setPaid(String(n))}>{rp(n)}</button>
                          ))}
                        </div>
                      </div>
                      <div className={changeClass}>
                        <div className="label">{changeLabel}</div>
                        <div className="amount">{rp(changeValue)}</div>
                      </div>
                    </div>

                    <button type="button" className="btn btn-primary btn-checkout" onClick={checkout} disabled={busy}>
                      {busy ? 'Memproses...' : <><Icon name="check" size={18} /> Checkout</>}
                    </button>
                  </>
                )}
              </section>

              <section className="panel sales-panel">
                <div className="panel-head">
                  <div>
                    <h2 className="panel-title">Penjualan Hari Ini</h2>
                    <p className="panel-sub">{today}</p>
                  </div>
                  <a className="link-arrow" href="/riwayat">Rekap <Icon name="arrowright" size={14} /></a>
                </div>
                {!sales.count ? (
                  <div className="sales-empty"><Icon name="receipt" size={20} /> Belum ada transaksi hari ini</div>
                ) : (
                  <>
                    <div className="sales-summary">
                      <div><span className="sales-count">{sales.count}</span> <span className="sales-count-label">transaksi</span></div>
                      <strong>{rp(sales.total)}</strong>
                    </div>
                    <div className="sales-list">
                      {sales.recent.map((s) => (
                        <div className="sales-row" key={s.id}><span className="sales-time">{s.time}</span><span>{rp(s.total)}</span></div>
                      ))}
                    </div>
                  </>
                )}
              </section>
            </aside>
          </div>
        </main>
      </AppShell>

      {cartItems.length > 0 && (
        <div className="mobilebar">
          <div>
            <div className="mb-label">{itemCount.toLocaleString('id-ID')} item</div>
            <div className="mb-total">{rp(total)}</div>
          </div>
          <button type="button" onClick={() => document.getElementById('keranjang')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
            Lihat Keranjang
          </button>
        </div>
      )}

      {showAdd && (
        <Modal as="form" onSubmit={addProduct} onClose={() => { setShowAdd(false); setFormErr(''); }} label="Tambah Barang">
          <h2>Tambah Barang</h2>
          <label className="lbl" htmlFor="np-name">Nama barang</label>
          <input id="np-name" placeholder="Mis. Minyak Goreng 2L" required maxLength={120} value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <div className="form-row">
            <div>
              <label className="lbl" htmlFor="np-price">Harga jual (Rp)</label>
              <input id="np-price" type="number" min="0" step="any" placeholder="Mis. 12000" required value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })} />
            </div>
            <div>
              <label className="lbl" htmlFor="np-unit">Satuan</label>
              <input id="np-unit" list="units" placeholder="Mis. liter, kg" required maxLength={20} value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })} />
              <datalist id="units">{units.map((u) => <option key={u} value={u} />)}</datalist>
            </div>
          </div>
          <div className="hint">Satuan bebas: pilih dari saran atau ketik sendiri, mis. kabba, karung, ikat.</div>
          <label className="lbl" htmlFor="np-stock">Stok awal</label>
          <input id="np-stock" type="number" min="0" step="any" placeholder="Mis. 5" required value={form.stock}
            onChange={(e) => setForm({ ...form, stock: e.target.value })} />
          {formErr && <div className="errtext" role="alert">{formErr}</div>}
          <div className="modal-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Menyimpan...' : '+ Tambah ke Daftar'}</button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => { setShowAdd(false); setFormErr(''); }}>Batal</button>
          </div>
        </Modal>
      )}
      {showSettings && (
        <SettingsModal settings={settings} onClose={() => setShowSettings(false)}
          onSaved={(s) => { setSettings(s); setShowSettings(false); }} />
      )}
      {showBundle && (
        <BundleModal products={products} onClose={() => setShowBundle(false)}
          onSaved={() => { setShowBundle(false); refresh(); }} />
      )}

      {receipt && (
        <Receipt store={receipt.store} sale={receipt.sale} paid={receipt.paid} onClose={() => setReceipt(null)} />
      )}
      {confirm && (
        <ConfirmDialog title={confirm.title} message={confirm.message} confirmLabel={confirm.confirmLabel}
          danger={confirm.danger} onConfirm={confirm.onConfirm} onClose={() => setConfirm(null)} />
      )}
      {restockTarget && (
        <RestockModal product={restockTarget} onClose={() => setRestockTarget(null)}
          onDone={() => { setRestockTarget(null); refresh(); }} />
      )}
      {toast && (
        <div className={`toast ${toast.tone}`} role={toast.tone === 'error' ? 'alert' : 'status'} onClick={() => setToast(null)}>
          {toast.msg}
        </div>
      )}
    </>
  );
}
