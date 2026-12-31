'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, logout, memory } from './api-client.js';
import Logo from './Logo.js';
import Icon from './Icons.js';
import AppShell from './AppShell.js';
import LoginScreen from './LoginScreen.js';
import Receipt from './Receipt.js';
import ConfirmDialog from './ConfirmDialog.js';
import Thumb from './Thumb.js';
import { DecimalInput } from './NumberInput.js';
import useMe from './useMe.js';
import { readCart, writeCart, clearCart, newRequestId } from './cart-store.js';
import { rp } from './format.js';
import LowStockAlert from './LowStockAlert.js';
import { countLow } from './low-stock.js';

const round2 = (n) => Math.round(n * 100) / 100;
const stepOf = (unit) => (['kg', 'liter', 'l'].includes(String(unit).toLowerCase()) ? 0.5 : 1);
const num = (n) => n.toLocaleString('id-ID');
const FILTERS = [['semua', 'Semua'], ['terlaris', 'Terlaris'], ['paket', 'Paket'], ['menipis', 'Menipis']];

// Saran uang diterima: pecahan bulat di atas total.
function cashSuggestions(total) {
  const out = [5000, 10000, 20000, 50000, 100000].map((n) => Math.ceil(total / n) * n).filter((v) => v > total);
  return [...new Set(out)].slice(0, 3);
}

// Sisa keranjang setelah dikurangi barang yang ternyata sudah tercatat.
function unsold(cart, sold) {
  const left = { ...cart };
  for (const it of sold || []) {
    const key = (it.type === 'bundle' ? 'b:' : 'p:') + it.id;
    const q = round2((left[key] || 0) - it.qty);
    if (q > 0) left[key] = q;
    else delete left[key];
  }
  return left;
}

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
  const [products, setProducts] = useState(() => memory.products || []);
  const [bundles, setBundles] = useState(() => memory.bundles || []);
  const [settings, setSettings] = useState(() => memory.store || { name: 'MULIA STORE', description: '', phone: '' });
  const [cart, setCart] = useState({}); // 'p:ID' / 'b:ID' -> qty
  const [paid, setPaid] = useState('');
  const [search, setSearch] = useState('');
  const [sales, setSales] = useState(() => memory.sales || { count: 0, total: 0, recent: [] });
  const [receipt, setReceipt] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(() => !!(memory.products && memory.bundles));
  const [payment, setPayment] = useState('tunai');
  const [filter, setFilter] = useState('semua');
  const [topIds, setTopIds] = useState(null);
  const [showPay, setShowPay] = useState(false); // layar bayar di HP
  const [locked, setLocked] = useState(false);
  const [toast, setToast] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [txn, setTxn] = useState(null); // { id, pending }: satu keranjang = satu transaksi
  const [owner, setOwner] = useState(null); // akun pemilik keranjang yang sedang tampil
  const [online, setOnline] = useState(true);
  const version = useRef(null); // kode keadaan data terakhir dari /api/sync
  const queue = useRef(Promise.resolve());
  const waiting = useRef(0);
  const toastTimer = useRef(null);
  const searchRef = useRef(null);
  const inFlight = useRef(false);
  const checkoutRef = useRef(null);
  const me = useMe(locked);
  const isAdmin = me?.role === 'admin';

  useEffect(() => {
    if (!me || me.id === owner) return;
    const saved = readCart(me.id);
    setCart(saved.cart || {});
    setPaid(saved.paid || '');
    setPayment(saved.payment || 'tunai');
    setTxn(saved.txn || null);
    setOwner(me.id);
  }, [me, owner]);

  useEffect(() => {
    if (owner) writeCart(owner, { cart, paid, payment, txn });
  }, [owner, cart, paid, payment, txn]);

  useEffect(() => {
    if (txn && !Object.keys(cart).length) setTxn(null);
  }, [cart, txn]);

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
      Object.assign(memory, { products: p.products, bundles: b.bundles, sales: s, store: st.settings });
      setProducts(p.products);
      setBundles(b.bundles);
      setSales(s);
      setSettings(st.settings);
      setError('');
      setLoaded(true);
      return true;
    } catch (e) {
      if (e.authRequired) { setLocked(true); setError(''); }
      else setError(e.message);
      return false;
    }
  }, []);

  // Tanya "ada perubahan?" dulu; data lengkap diambil hanya kalau ada. Paling banyak satu antrean.
  const sync = useCallback(() => {
    if (waiting.current > 1) return queue.current;
    waiting.current += 1;
    const run = async () => {
      const ask = api('/api/sync').then((r) => r.v);
      try {
        if (version.current === null) { // pertama kali: jangan menunggu, ambil sekalian
          const [v, ok] = await Promise.all([ask.catch(() => null), refresh()]);
          if (ok) version.current = v;
          return;
        }
        const v = await ask;
        if (v === version.current) setError('');
        else if (await refresh()) version.current = v;
      } catch (e) {
        if (e.authRequired) { setLocked(true); setError(''); }
        else setError(e.message);
      }
    };
    queue.current = queue.current.then(run).finally(() => { waiting.current -= 1; });
    return queue.current;
  }, [refresh]);

  useEffect(() => {
    const onLock = () => setLocked(true);
    window.addEventListener('kasir:locked', onLock);
    return () => window.removeEventListener('kasir:locked', onLock);
  }, []);

  useEffect(() => {
    if (locked) { version.current = null; return; }
    sync();
  }, [sync, locked]);

  useEffect(() => {
    if (locked) return;
    const tick = () => { if (document.visibilityState === 'visible') sync(); };
    const t = setInterval(tick, loaded ? 10000 : 3000); // belum ada data: coba lebih sering
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('online', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); window.removeEventListener('online', tick); };
  }, [sync, locked, loaded]);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);

  useEffect(() => { document.title = settings.name; }, [settings.name]);

  useEffect(() => {
    if (filter === 'terlaris') api('/api/sales/top').then((r) => setTopIds(r.ids)).catch((e) => { if (!e.authRequired) notify(e.message); });
  }, [filter, sales.count, notify]);

  // Di komputer, kursor langsung ada di kotak cari.
  useEffect(() => {
    if (loaded && !locked && window.matchMedia('(min-width: 901px)').matches) searchRef.current?.focus();
  }, [loaded, locked]);

  // Layar bayar di HP ikut tombol kembali.
  useEffect(() => {
    const onPop = () => setShowPay(false);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const openPay = () => { searchRef.current?.blur(); window.history.pushState({ kasirPay: true }, ''); setShowPay(true); };
  const closePay = useCallback(() => {
    if (window.history.state?.kasirPay) window.history.back();
    setShowPay(false);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'F9' || document.querySelector('[role=dialog]')) return;
      e.preventDefault();
      checkoutRef.current?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  async function handleLogout() {
    clearCart(owner);
    await logout();
    setOwner(null);
    setTxn(null);
    setPayment('tunai');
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
  const paidNum = payment === 'transfer' || paid === '' ? NaN : Number(paid);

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

  // Tombol +/- : paket per 1, barang timbang per 0,5.
  function stepQty(key, dir) {
    const [type, id] = key.split(':');
    const p = type === 'p' ? byId[id] : bundleById[id];
    if (!p) return;
    const step = type === 'p' ? stepOf(p.unit) : 1;
    if (dir > 0) {
      const max = type === 'p' ? p.stock : bundleStock(p, byId);
      return addToCart(key, p.name, type === 'p' ? p.unit : 'paket', max, step);
    }
    const next = round2((cart[key] || 0) - step);
    if (next > 0) setCart({ ...cart, [key]: next });
    else removeFromCart(key);
  }

  function removeFromCart(key) {
    const c = { ...cart };
    delete c[key];
    setCart(c);
  }

  function askClearCart() {
    setConfirm({
      title: 'Kosongkan Keranjang',
      message: txn?.pending
        ? 'Transaksi ini mungkin sudah tersimpan. Cek menu Riwayat dulu sebelum mengosongkan.'
        : 'Semua barang di keranjang dan nominal uang diterima akan dihapus.',
      confirmLabel: 'Kosongkan',
      danger: true,
      onConfirm: () => { setCart({}); setPaid(''); setConfirm(null); }
    });
  }

  async function checkout() {
    const items = cartItems.filter((x) => x.qty > 0).map((x) => ({ type: x.type, id: x.id, qty: x.qty }));
    if (!items.length) return notify('Keranjang masih kosong.');
    if (!Number.isNaN(paidNum) && paidNum < total) return notify('Uang diterima kurang dari total.');
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    const id = txn?.id || newRequestId();
    const attempt = { id, pending: true };
    setTxn(attempt);
    // Disimpan sebelum dikirim, supaya reload di tengah proses tetap memakai nomor yang sama.
    if (owner) writeCart(owner, { cart, paid, payment, txn: attempt });
    try {
      const r = await api('/api/checkout', {
        method: 'POST',
        body: JSON.stringify({ items, payment, paid: Number.isNaN(paidNum) ? null : paidNum, requestId: id })
      });
      if (!r.sale) throw Object.assign(new Error('Jawaban server tidak lengkap.'), { unknown: true });
      setReceipt({ sale: r.sale, paid: r.paid, store: settings });
      const left = r.repeated ? unsold(cart, r.sold) : {};
      setCart(left);
      setTxn(null);
      setPaid('');
      setPayment('tunai');
      if (r.repeated) {
        notify(Object.keys(left).length
          ? 'Transaksi sebelumnya sudah tersimpan. Barang tambahan masih di keranjang.'
          : 'Transaksi ini sudah tersimpan, tidak dicatat dua kali.', 'success');
      }
      await sync();
    } catch (err) {
      if (err.code === 'VOIDED') setTxn(null);
      else if (!err.unknown) setTxn({ id, pending: false });
      if (!err.authRequired) notify(err.message);
      await sync();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  checkoutRef.current = locked ? null : () => { if (cartItems.length) checkout(); };

  useEffect(() => {
    if (showPay && !cartItems.length) closePay();
  }, [showPay, cartItems.length, closePay]);

  const low = countLow(products);
  const q = search.trim().toLowerCase();
  const list = products.filter((p) => p.name.toLowerCase().includes(q) || (q && p.barcode.toLowerCase() === q));
  const bundleList = bundles.filter((b) => b.name.toLowerCase().includes(q));

  const productTile = (p) => ({
    key: 'p:' + p.id, name: p.name, price: p.price, unit: p.unit, max: p.stock, image: p.image_url,
    low: p.stock <= p.min_stock
  });
  const bundleTile = (b) => ({
    key: 'b:' + b.id, name: b.name, price: b.price, unit: 'paket', max: bundleStock(b, byId), bundle: true,
    low: bundleStock(b, byId) <= 2,
    contents: b.items.map((it) => `${it.qty} ${byId[it.product_id]?.unit || ''} ${byId[it.product_id]?.name || '(barang dihapus)'}`).join(', ')
  });
  // Saat mencari, semua barang dan paket ikut dicari, apa pun filternya.
  const tiles = q || filter === 'semua' ? [...list.map(productTile), ...bundleList.map(bundleTile)]
    : filter === 'paket' ? bundles.map(bundleTile)
    : filter === 'menipis' ? products.filter((p) => p.stock <= p.min_stock).map(productTile)
    : (topIds || []).filter((id) => byId[id]).map((id) => productTile(byId[id]));
  const emptyText = q ? ['Barang tidak ditemukan', 'Coba kata kunci lain.']
    : filter === 'paket' ? ['Belum ada paket', 'Paket dibuat di Kelola toko, Produk & paket.']
    : filter === 'menipis' ? ['Stok aman', 'Tidak ada barang yang menipis.']
    : filter === 'terlaris' ? ['Belum ada data terlaris', 'Terisi setelah ada penjualan dalam 30 hari.']
    : ['Belum ada barang', isAdmin ? 'Tambahkan di Kelola toko, Produk & paket.' : 'Minta admin menambahkan barang.'];

  // Scanner barcode mengetik kode lalu Enter
  function onScan(e) {
    if (e.key !== 'Enter' || !q) return;
    const p = products.find((x) => x.barcode.toLowerCase() === q) || (list.length === 1 && list[0]);
    if (!p) return;
    addToCart('p:' + p.id, p.name, p.unit, p.stock, stepOf(p.unit));
    setSearch('');
  }

  // Saat sedang mengetik di kotak cari, menyentuh barang tidak menutup keyboard (tampilan tidak bergeser).
  const keepKeyboard = (e) => { if (document.activeElement === searchRef.current) e.preventDefault(); };

  // Seluruh baris barang bisa disentuh untuk menambah, bukan hanya tombol +.
  function tapTile(e, t) {
    if (!e.target.closest('button')) {
      if (t.max <= 0) return;
      stepQty(t.key, 1);
    }
    if (search && document.activeElement === searchRef.current) searchRef.current.select(); // siap mengetik barang berikutnya
  }

  let changeClass = 'changebox';
  let changeLabel = 'Kembalian';
  let changeValue = 0;
  if (!Number.isNaN(paidNum) && total > 0) {
    if (paidNum >= total) { changeClass += ' ok'; changeValue = paidNum - total; }
    else { changeClass += ' short'; changeLabel = 'Uang Kurang'; changeValue = total - paidNum; }
  }

  if (locked) {
    return <LoginScreen storeName={settings.name} onUnlocked={() => { setLoaded(false); setLocked(false); }} />;
  }

  if (!loaded || !owner) {
    return (
      <div className="splash">
        <div className="splash-inner">
          <Logo size={56} />
          <div className="splash-name">{settings.name}</div>
          <div className="splash-spin" aria-hidden="true" />
          <p role="status">{error || !online ? 'Belum bisa terhubung. Mencoba lagi...' : 'Memuat data toko...'}</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <AppShell store={settings} active="kasir" bare onLogout={handleLogout} low={isAdmin ? low : null}>
        <main className="pos">
          <div className="pos-main">
            <header className="pos-head">
              <div className="pos-brand"><Logo size={34} /><h1>Kasir</h1></div>
              <span>{me ? `${me.name} · ` : ''}{settings.name}</span>
            </header>

            {isAdmin && <LowStockAlert low={low} />}

            <div className="pos-top">
              {(error || !online) && (
                <div className="errbar" role="alert">{online ? error : 'Tidak ada koneksi. Keranjang tetap tersimpan.'}</div>
              )}
              <div className="search-box">
                <Icon name="search" size={20} />
                <input ref={searchRef} placeholder="Cari nama barang" onKeyDown={onScan} aria-label="Cari barang atau paket" enterKeyHint="search"
                  value={search} onChange={(e) => setSearch(e.target.value)} />
                {search && (
                  <button type="button" className="search-clear" aria-label="Hapus pencarian" onMouseDown={keepKeyboard}
                    onClick={() => { setSearch(''); searchRef.current?.focus(); }}>
                    <Icon name="close" size={15} />
                  </button>
                )}
              </div>
              <div className="filters">
                {FILTERS.map(([key, label]) => (
                  <button type="button" key={key} className="fchip" aria-pressed={filter === key} onMouseDown={keepKeyboard}
                    onClick={() => { setFilter(key); setSearch(''); }}>
                    {label}{key === 'menipis' && low.habis + low.menipis > 0 && <span className="chip-count">{low.habis + low.menipis}</span>}
                  </button>
                ))}
                <a className="today-link" href="/riwayat">Hari ini: {sales.count} transaksi · {rp(sales.total)}</a>
              </div>
            </div>

            {!tiles.length ? (
              <div className="empty-state tiles-empty">
                <div className="empty-icon"><Icon name="box" size={26} /></div>
                <div><strong>{emptyText[0]}</strong><p>{emptyText[1]}</p></div>
              </div>
            ) : (
              <div className="tiles">
                {tiles.map((t) => {
                  const out = t.max <= 0;
                  const qty = cart[t.key] || 0;
                  return (
                    <article className={'tile' + (qty ? ' in-cart' : '') + (out ? ' is-out' : '')} key={t.key}
                      onMouseDown={keepKeyboard} onClick={(e) => tapTile(e, t)}>
                      <Thumb name={t.name} image={t.image} bundle={t.bundle} />
                      <div className="tile-text">
                        <div className="tile-name">{t.name}{t.bundle && <span className="badge">PAKET</span>}</div>
                        <div className="tile-meta">
                          <strong>{rp(t.price)}{t.unit !== 'pcs' && !t.bundle ? ` / ${t.unit}` : ''}</strong>
                          {' · '}
                          <span className={out ? 'is-empty' : t.low ? 'is-low' : ''}>
                            {out ? 'habis' : t.low ? `menipis: ${num(t.max)}` : `stok ${num(t.max)}`}
                          </span>
                        </div>
                        {t.contents && <div className="tile-contents">{t.contents}</div>}
                      </div>
                      <div className="tile-ctrl">
                        {qty > 0 && (
                          <>
                            <button type="button" className="step less" aria-label={`Kurangi ${t.name}`} onClick={() => stepQty(t.key, -1)}>
                              <Icon name="minus" size={18} strokeWidth={2.4} />
                            </button>
                            <span className="tile-qty">{num(qty)}</span>
                          </>
                        )}
                        <button type="button" className="step add add-btn" aria-label={`Tambah ${t.name}`} disabled={out}
                          onClick={() => stepQty(t.key, 1)}>
                          <Icon name="plus" size={18} strokeWidth={2.4} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          <aside className={'cart' + (showPay ? ' open' : '')} id="keranjang" aria-label="Keranjang">
            <div className="cart-head">
              <button type="button" className="cart-back" aria-label="Kembali ke daftar barang" onClick={closePay}>
                <Icon name="arrowleft" size={20} />
              </button>
              <h2>Keranjang{cartItems.length ? ` (${cartItems.length})` : ''}</h2>
              {cartItems.length > 0 && (
                <button type="button" className="btn-text danger" onClick={askClearCart}>Kosongkan</button>
              )}
            </div>

            <div className="cart-scroll">
              {!cartItems.length ? (
                <div className="cart-empty">
                  <div className="cart-empty-icon"><Icon name="wallet" size={26} /></div>
                  <strong>Keranjang masih kosong</strong>
                  <p>Tekan tombol tambah pada barang untuk memulai transaksi.</p>
                </div>
              ) : cartItems.map((c) => (
                <div className="cart-item" key={c.key}>
                  <div className="ci-top"><span className="cart-name">{c.name}</span><span className="sub">{rp(c.price * c.qty)}</span></div>
                  {c.contents && <div className="cart-contents">Isi: {c.contents.join(', ')}</div>}
                  <div className="ci-bottom">
                    <span className="cart-meta">{rp(c.price)} / {c.unit}</span>
                    <div className="cart-ctrl">
                      <button type="button" className="step less" aria-label={`Kurangi jumlah ${c.name}`} onClick={() => stepQty(c.key, -1)}>
                        <Icon name="minus" size={16} strokeWidth={2.4} />
                      </button>
                      <DecimalInput className="qty" value={c.qty} aria-label={`Jumlah ${c.name}`} onChange={(v) => setQty(c, v)} />
                      <button type="button" className="step less" aria-label={`Tambah jumlah ${c.name}`} onClick={() => stepQty(c.key, 1)}>
                        <Icon name="plus" size={16} strokeWidth={2.4} />
                      </button>
                      <button type="button" className="ci-remove" aria-label={`Hapus ${c.name} dari keranjang`} title="Hapus dari keranjang"
                        onClick={() => removeFromCart(c.key)}><Icon name="trash" size={17} /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {cartItems.length > 0 && (
              <div className="cart-foot">
                <div className="totalbox">
                  <div className="label">Total Bayar</div>
                  <div className="amount">{rp(total)}</div>
                </div>
                <div className="paytype" role="group" aria-label="Pembayaran">
                  {[['tunai', 'Tunai'], ['transfer', 'Transfer']].map(([key, label]) => (
                    <button type="button" key={key} aria-pressed={payment === key} onClick={() => setPayment(key)}>{label}</button>
                  ))}
                </div>
                {payment === 'tunai' && (
                  <>
                    <div className="quick">
                      <button type="button" className="chip" aria-pressed={paid === String(Math.round(total))}
                        onClick={() => setPaid(String(Math.round(total)))}>Uang pas</button>
                      {cashSuggestions(total).map((n) => (
                        <button type="button" key={n} className="chip" aria-pressed={paid === String(n)}
                          onClick={() => setPaid(String(n))}>{num(n)}</button>
                      ))}
                    </div>
                    <div className="paidwrap">
                      <span>Rp</span>
                      <input id="paid" type="text" inputMode="numeric" autoComplete="off" placeholder="Uang diterima"
                        aria-label="Uang diterima" value={paid === '' ? '' : num(Number(paid))}
                        onChange={(e) => setPaid(e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''))} />
                    </div>
                  </>
                )}
                <div className="checkout-bar">
                  {!online && (
                    <div className="pending-note" role="alert">Tidak ada koneksi. Keranjang aman; selesaikan setelah sinyal kembali.</div>
                  )}
                  {payment === 'tunai' && (
                    <div className={changeClass}>
                      <div className="label">{changeLabel}</div>
                      <div className="amount">{rp(changeValue)}</div>
                    </div>
                  )}
                  {txn?.pending && !busy && (
                    <div className="pending-note" role="alert">
                      Koneksi bermasalah, status transaksi belum pasti. Tekan tombol bayar lagi. Tidak akan tercatat dua kali.
                    </div>
                  )}
                  <button type="button" className="btn btn-primary btn-checkout" onClick={checkout} disabled={busy}>
                    {busy ? 'Memproses...' : (
                      <>
                        <Icon name="check" size={18} />
                        <span className="on-wide">Bayar (F9)</span>
                        <span className="on-phone">Selesaikan transaksi</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </aside>
        </main>
      </AppShell>

      {cartItems.length > 0 && !showPay && (
        <button type="button" className="paybar" onMouseDown={keepKeyboard} onClick={openPay}>
          <span>{cartItems.length} barang</span>
          <strong>Bayar {rp(total)} <Icon name="arrowright" size={18} /></strong>
        </button>
      )}

      {receipt && (
        <Receipt store={receipt.store} sale={receipt.sale} paid={receipt.paid} onClose={() => setReceipt(null)} />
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
