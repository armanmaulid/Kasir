'use client';

import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import Logo from '@/components/Logo.js';
import Thumb from '@/components/Thumb.js';
import SaleLines from '@/components/SaleLines.js';
import { api } from '@/client/api.js';
import { newRequestId } from '@/client/cart-store.js';
import { catalogEntries, unsold } from '@/lib/catalog.js';
import { rp, fmtQty } from '@/lib/format.js';
import { waNumber, waLink } from '@/lib/wa.js';

// Pesanan yang sedang dikirim disimpan di HP pelanggan sampai pasti diterima atau ditolak.
const PENDING = 'toko-pesanan-terkirim';
const DAY = 24 * 60 * 60 * 1000;
function readPending() {
  try {
    const v = JSON.parse(localStorage.getItem(PENDING));
    return v?.id && v.cart && v.f && Date.now() - v.at < DAY ? v : null;
  } catch {
    return null;
  }
}
function writePending(v) {
  try {
    if (v) localStorage.setItem(PENDING, JSON.stringify(v));
    else localStorage.removeItem(PENDING);
  } catch {}
}

// Kunci keranjang toko online; sama dengan yang disimpan di HP pelanggan.
const keyOf = (x) => x.type + ':' + x.id;

// memo: mengetik di pencarian atau menambah satu barang tidak menggambar ulang kartu lain.
const ShopCard = memo(function ShopCard({ x, qty, onChange }) {
  return (
    <article className={'product-card' + (x.max <= 0 ? ' is-out' : '')}>
      {/* Kotak foto selalu ada (inisial kalau belum ada foto) supaya kartu sejajar. */}
      <Thumb name={x.name} image={x.image} className="shop-img" emptyClass="shop-noimg" alt={x.name} />
      <div className="pname">{x.name}</div>
      <div className="pprice">{rp(x.price)} <span>/ {x.unit}</span></div>
      {(x.description || x.contents) && <p className="panel-sub">{x.description || x.contents}</p>}
      {qty > 0 ? (
        <div className="stepper">
          <button type="button" className="btn btn-ghost btn-sm" aria-label={`Kurangi ${x.name}`} onClick={() => onChange(x, -1)}>−</button>
          <strong>{fmtQty(qty)}</strong>
          <button type="button" className="btn btn-ghost btn-sm" aria-label={`Tambah ${x.name}`} onClick={() => onChange(x, 1)}>+</button>
        </div>
      ) : (
        <button type="button" className="btn btn-primary add-btn" disabled={x.max < 1} onClick={() => onChange(x, 1)}>{x.max < 1 ? 'Habis' : 'Tambah'}</button>
      )}
    </article>
  );
});

export default function Belanja() {
  const [data, setData] = useState(null);
  const [cart, setCart] = useState({});
  const [search, setSearch] = useState('');
  const [f, setF] = useState({ name: '', phone: '', address: '', delivery: 'ambil', payment: 'tunai' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [unsure, setUnsure] = useState(false);
  const attempt = useRef(null);
  // Bar keranjang di bawah layar tampil selama form pesanan belum kelihatan.
  const [orderForm, setOrderForm] = useState(null);
  const [formSeen, setFormSeen] = useState(false);
  useEffect(() => {
    setFormSeen(false);
    if (!orderForm) return;
    const watch = new IntersectionObserver(([entry]) => setFormSeen(entry.isIntersecting));
    watch.observe(orderForm);
    return () => watch.disconnect();
  }, [orderForm]);
  const load = useCallback(() => api('/api/public').then(setData).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { // sinyal putus saat membuka halaman: coba lagi sendiri
    if (data || !error) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [data, error, load]);
  // Halaman dimuat ulang setelah pengiriman yang tidak jelas hasilnya: kembalikan keranjang dan nomor yang sama.
  useEffect(() => {
    const p = readPending();
    if (!p) return;
    attempt.current = p.id;
    setCart(p.cart);
    setF(p.f);
    setUnsure(true);
  }, []);

  const entries = useMemo(() => {
    if (!data) return [];
    const c = catalogEntries(data.products, data.bundles);
    return [...c.products, ...c.bundles];
  }, [data]);
  const query = useDeferredValue(search.trim().toLowerCase());
  const list = useMemo(() => entries.filter((x) => x.name.toLowerCase().includes(query)), [entries, query]);
  const change = useCallback((x, d) => setCart((c) => ({ ...c, [keyOf(x)]: Math.max(0, Math.min(x.max, (c[keyOf(x)] || 0) + d)) })), []);

  if (!data) return <div className="splash"><p>{error || 'Memuat toko...'}</p></div>;
  const { settings } = data;
  const chosen = entries.filter((x) => cart[keyOf(x)] > 0);
  const total = chosen.reduce((s, x) => s + x.price * cart[keyOf(x)], 0);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const id = attempt.current || newRequestId();
    attempt.current = id;
    writePending({ id, at: Date.now(), cart, f });
    let failed = '';
    try {
      const items = chosen.map((x) => ({ type: x.type, id: x.id, qty: cart[keyOf(x)] }));
      const r = await api('/api/public', { method: 'POST', body: JSON.stringify({ ...f, items, requestId: id }) });
      attempt.current = null;
      writePending(null);
      setUnsure(false);
      setDone(r);
      // Kalau pelanggan menambah barang setelah percobaan pertama, tambahannya tetap di keranjang.
      setCart(r.repeated ? unsold(cart, r.sold, keyOf) : {});
    } catch (e2) {
      if (e2.unknown) {
        setUnsure(true);
      } else {
        // Ditolak server, jadi tidak ada yang tersimpan.
        writePending(null);
        setUnsure(false);
        if (e2.code === 'CANCELLED') attempt.current = null;
        failed = e2.message;
      }
    }
    await load();
    setError(failed);
    setBusy(false);
  }

  return (
    <main className="shop">
      <header className="shop-head">
        <Logo size={44} />
        <div>
          <h1>{settings.name}</h1>
          <p>{settings.description}</p>
        </div>
      </header>

      {done ? (
        <section className="panel">
          <h2 className="panel-title">Pesanan diterima: {done.code}</h2>
          <p className="panel-sub">Simpan kode ini.</p>
          {done.repeated && (
            <p className="pending-note" role="status">
              Pesanan ini sudah diterima pada pengiriman pertama, jadi tidak dibuat dua kali.
              {done.changed && ' Perubahan yang Anda buat sesudahnya belum ikut; hubungi toko bila perlu diubah.'}
            </p>
          )}
          <SaleLines items={done.items} />
          <h3>Total {rp(done.total)}</h3>
          <div className="row-actions no-print">
            {waNumber(settings.whatsapp) && <a className="btn btn-primary btn-sm" href={waLink(settings.whatsapp, `Halo, saya sudah pesan ${done.code} total ${rp(done.total)}`)}>Konfirmasi via WhatsApp</a>}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.print()}>Cetak</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDone(null)}>Belanja lagi</button>
          </div>
        </section>
      ) : (
        <>
          <input placeholder="Cari barang..." aria-label="Cari barang" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="product-grid shop-grid">
            {list.map((x) => <ShopCard key={keyOf(x)} x={x} qty={cart[keyOf(x)] || 0} onChange={change} />)}
          </div>

          {chosen.length > 0 && (
            <form className="panel" ref={setOrderForm} onSubmit={submit}>
              <h2 className="panel-title">Pesanan · {rp(total)}</h2>
              <SaleLines items={chosen.map((x) => ({ name: x.name, unit: x.unit, price: x.price, qty: cart[keyOf(x)] }))} />
              <label className="lbl">Nama<input required maxLength={100} value={f.name} onChange={set('name')} /></label>
              <label className="lbl">Nomor HP<input required type="tel" maxLength={30} value={f.phone} onChange={set('phone')} /></label>
              <label className="lbl">Pengambilan
                <select value={f.delivery} onChange={set('delivery')}><option value="ambil">Ambil di toko</option><option value="antar">Diantar</option></select>
              </label>
              {f.delivery === 'antar' && <label className="lbl">Alamat<textarea required maxLength={300} value={f.address} onChange={set('address')} /></label>}
              <label className="lbl">Pembayaran
                <select value={f.payment} onChange={set('payment')}><option value="tunai">Tunai</option><option value="transfer">Transfer</option></select>
              </label>
              {unsure && !busy && (
                <p className="pending-note" role="alert">
                  Belum ada jawaban dari toko. Periksa sinyal, lalu tekan &quot;Buat pesanan&quot; lagi. Pesanan tidak akan dobel.
                </p>
              )}
              {error && <div className="errtext" role="alert">{error}</div>}
              <button className="btn btn-primary btn-checkout" disabled={busy}>{busy ? 'Mengirim...' : 'Buat pesanan'}</button>
            </form>
          )}
          {chosen.length > 0 && !formSeen && (
            <button type="button" className="floatbar shop-bar" onClick={() => orderForm?.scrollIntoView({ behavior: 'smooth' })}>
              <span>{chosen.length} barang</span>
              <strong>{rp(total)} · Lanjut pesan ↓</strong>
            </button>
          )}
        </>
      )}

      <footer className="shop-foot">
        {[settings.address, settings.hours, settings.phone, settings.email].filter(Boolean).map((t, i) => <div key={i}>{t}</div>)}
        <a href="/">Masuk staf</a>
      </footer>
    </main>
  );
}
