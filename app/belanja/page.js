'use client';

import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/Icons.js';
import Logo from '@/components/Logo.js';
import Thumb from '@/components/Thumb.js';
import SaleLines from '@/components/SaleLines.js';
import SearchBox from '@/components/SearchBox.js';
import EmptyState from '@/components/EmptyState.js';
import SortSelect from '@/components/SortSelect.js';
import CheckoutSheet from './CheckoutSheet.js';
import PayAccounts from './PayAccounts.js';
import { useLayer, useSort } from '@/client/hooks.js';
import { sortEntries } from '@/lib/sort.js';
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

// Cara ambil dan bayar. Admin bisa menutup salah satunya dari Pengaturan toko online.
const CHOICES = {
  delivery: [['ambil', 'Ambil di toko', 'pickup_on', 'Ambil di toko sedang tidak tersedia'], ['antar', 'Diantar', 'delivery_on', 'Pengantaran sedang tidak tersedia']],
  payment: [['tunai', 'Tunai', 'cash_on', 'Pembayaran tunai sedang tidak tersedia'], ['transfer', 'Transfer', 'transfer_on', 'Transfer sedang tidak tersedia']]
};
function choose(all, settings, wanted) {
  const options = all.filter(([, , flag]) => settings[flag] !== false);
  const value = options.some(([key]) => key === wanted) ? wanted : (options[0] || all[0])[0];
  const closed = all.find(([, , flag]) => settings[flag] === false)?.[3];
  return { value, options: (options.length ? options : all).map(([key, text]) => [key, text]), closed };
}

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
  const [sort, setSort] = useSort('toko-urutan');
  // Form pesanan dibuka lewat tombol Checkout; tombol kembali di HP menutupnya.
  const [checkout, openCheckout, closeCheckout] = useLayer('checkout');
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
    openCheckout();
  }, [openCheckout]);

  const entries = useMemo(() => {
    if (!data) return [];
    const c = catalogEntries(data.products, data.bundles);
    return [...c.products, ...c.bundles];
  }, [data]);
  const query = useDeferredValue(search.trim().toLowerCase());
  const list = useMemo(() => sortEntries(entries.filter((x) => x.name.toLowerCase().includes(query)), sort)
    .sort((a, b) => (a.max < 1) - (b.max < 1)), [entries, query, sort]); // yang habis di paling bawah
  const change = useCallback((x, d) => setCart((c) => ({ ...c, [keyOf(x)]: Math.max(0, Math.min(x.max, (c[keyOf(x)] || 0) + d)) })), []);

  const chosen = useMemo(() => entries.filter((x) => cart[keyOf(x)] > 0), [entries, cart]);
  // Semua barang dikeluarkan dari checkout: tutup.
  useEffect(() => { if (checkout && data && !chosen.length) closeCheckout(); }, [checkout, data, chosen.length, closeCheckout]);

  if (!data) return <div className="splash"><p>{error || 'Memuat toko...'}</p></div>;
  const { settings } = data;
  const total = chosen.reduce((s, x) => s + x.price * cart[keyOf(x)], 0);
  const choices = { delivery: choose(CHOICES.delivery, settings, f.delivery), payment: choose(CHOICES.payment, settings, f.payment) };

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const id = attempt.current || newRequestId();
    attempt.current = id;
    const form = { ...f, delivery: choices.delivery.value, payment: choices.payment.value };
    writePending({ id, at: Date.now(), cart, f: form });
    let failed = '';
    try {
      const items = chosen.map((x) => ({ type: x.type, id: x.id, qty: cart[keyOf(x)] }));
      const r = await api('/api/public', { method: 'POST', body: JSON.stringify({ ...form, items, requestId: id }) });
      attempt.current = null;
      writePending(null);
      setUnsure(false);
      setDone({ ...r, payment: form.payment });
      closeCheckout();
      window.scrollTo(0, 0);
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
          {done.payment === 'transfer' && <PayAccounts accounts={settings.accounts} total={rp(done.total)} />}
          <div className="row-actions no-print">
            {waNumber(settings.whatsapp) && (
              <a className="btn btn-primary btn-sm" href={waLink(settings.whatsapp, `Halo, saya sudah pesan ${done.code} total ${rp(done.total)}${done.payment === 'transfer' ? '. Ini bukti transfernya:' : ''}`)}>
                {done.payment === 'transfer' ? 'Kirim bukti via WhatsApp' : 'Konfirmasi via WhatsApp'}
              </a>
            )}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.print()}>Cetak</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDone(null)}>Belanja lagi</button>
          </div>
        </section>
      ) : (
        <>
          <div className="shop-search search-row">
            <SearchBox placeholder="Cari barang..." aria-label="Cari barang" value={search} onChange={setSearch} />
            <SortSelect value={sort} onChange={setSort} />
          </div>
          <div className="product-grid shop-grid">
            {list.map((x) => <ShopCard key={keyOf(x)} x={x} qty={cart[keyOf(x)] || 0} onChange={change} />)}
          </div>
          {list.length === 0 && (
            <EmptyState icon="search" title={query ? 'Barang tidak ditemukan' : 'Belum ada barang'}
              action={query ? <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSearch('')}>Tampilkan semua</button> : null}>
              {query ? 'Coba kata yang lebih pendek.' : 'Silakan hubungi toko.'}
            </EmptyState>
          )}
          {chosen.length > 0 && (
            <button type="button" className="floatbar shop-bar" onClick={openCheckout}>
              <span className="shop-bar-sum">{chosen.length} barang<strong>{rp(total)}</strong></span>
              <strong>Checkout <Icon name="arrowright" size={18} /></strong>
            </button>
          )}
          {checkout && chosen.length > 0 && (
            <CheckoutSheet lines={chosen.map((x) => ({ x, qty: cart[keyOf(x)] }))} total={total} f={f} setF={setF}
              choices={choices} accounts={settings.accounts} busy={busy} unsure={unsure} error={error}
              onStep={change} onSubmit={submit} onClose={busy ? () => {} : closeCheckout} />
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
