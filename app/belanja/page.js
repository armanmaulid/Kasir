'use client';

import { useCallback, useEffect, useState } from 'react';
import Logo from '../Logo.js';
import { api } from '../api-client.js';
import { rp } from '../format.js';

export default function Belanja() {
  const [data, setData] = useState(null);
  const [cart, setCart] = useState({});
  const [search, setSearch] = useState('');
  const [f, setF] = useState({ name: '', phone: '', address: '', delivery: 'ambil', payment: 'tunai' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const load = useCallback(() => api('/api/public').then(setData).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);

  if (!data) return <div className="splash"><p>{error || 'Memuat toko...'}</p></div>;
  const { settings, products, bundles } = data;
  const byId = Object.fromEntries(products.map((p) => [p.id, p]));
  const all = [
    ...products.map((p) => ({ ...p, key: 'product:' + p.id, max: p.stock })),
    ...bundles.map((b) => ({
      ...b, key: 'bundle:' + b.id, unit: 'paket',
      description: b.items.map((i) => `${i.qty} ${byId[i.product_id].unit} ${byId[i.product_id].name}`).join(', '),
      max: Math.min(...b.items.map((i) => Math.floor(byId[i.product_id].stock / i.qty + 1e-9)))
    }))
  ];
  const chosen = all.filter((x) => cart[x.key] > 0);
  const total = chosen.reduce((s, x) => s + x.price * cart[x.key], 0);
  const list = all.filter((x) => x.name.toLowerCase().includes(search.trim().toLowerCase()));
  const change = (x, d) => setCart((c) => ({ ...c, [x.key]: Math.max(0, Math.min(x.max, (c[x.key] || 0) + d)) }));
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const wa = settings.whatsapp.replace(/\D/g, '').replace(/^0/, '62');

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const items = chosen.map((x) => ({ type: x.key.split(':')[0], id: x.id, qty: cart[x.key] }));
      const r = await api('/api/public', { method: 'POST', body: JSON.stringify({ ...f, items }) });
      setDone(r);
      setCart({});
    } catch (e2) {
      setError(e2.message);
    }
    await load();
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
          {done.items.map((l, i) => <div className="row-line" key={i}><span>{l.qty} {l.unit} {l.name}</span><span>{rp(l.price * l.qty)}</span></div>)}
          <h3>Total {rp(done.total)}</h3>
          <div className="row-actions no-print">
            {wa && <a className="btn btn-primary btn-sm" href={`https://wa.me/${wa}?text=${encodeURIComponent(`Halo, saya sudah pesan ${done.code} total ${rp(done.total)}`)}`}>Konfirmasi via WhatsApp</a>}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => window.print()}>Cetak</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDone(null)}>Belanja lagi</button>
          </div>
        </section>
      ) : (
        <>
          <input placeholder="Cari barang..." aria-label="Cari barang" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="product-grid shop-grid">
            {list.map((x) => (
              <article className={'product-card' + (x.max <= 0 ? ' is-out' : '')} key={x.key}>
                {x.image_url && <img className="shop-img" src={x.image_url} alt={x.name} loading="lazy" />}
                <div className="pname">{x.name}</div>
                <div className="pprice">{rp(x.price)} <span>/ {x.unit}</span></div>
                {x.description && <p className="panel-sub">{x.description}</p>}
                {cart[x.key] > 0 ? (
                  <div className="stepper">
                    <button type="button" className="btn btn-ghost btn-sm" aria-label={`Kurangi ${x.name}`} onClick={() => change(x, -1)}>−</button>
                    <strong>{cart[x.key]}</strong>
                    <button type="button" className="btn btn-ghost btn-sm" aria-label={`Tambah ${x.name}`} onClick={() => change(x, 1)}>+</button>
                  </div>
                ) : (
                  <button type="button" className="btn btn-primary add-btn" disabled={x.max < 1} onClick={() => change(x, 1)}>{x.max < 1 ? 'Habis' : 'Tambah'}</button>
                )}
              </article>
            ))}
          </div>

          {chosen.length > 0 && (
            <form className="panel" onSubmit={submit}>
              <h2 className="panel-title">Pesanan · {rp(total)}</h2>
              {chosen.map((x) => <div className="row-line" key={x.key}><span>{cart[x.key]} {x.unit} {x.name}</span><span>{rp(x.price * cart[x.key])}</span></div>)}
              <label className="lbl">Nama<input required maxLength={100} value={f.name} onChange={set('name')} /></label>
              <label className="lbl">Nomor HP<input required type="tel" maxLength={30} value={f.phone} onChange={set('phone')} /></label>
              <label className="lbl">Pengambilan
                <select value={f.delivery} onChange={set('delivery')}><option value="ambil">Ambil di toko</option><option value="antar">Diantar</option></select>
              </label>
              {f.delivery === 'antar' && <label className="lbl">Alamat<textarea required maxLength={300} value={f.address} onChange={set('address')} /></label>}
              <label className="lbl">Pembayaran
                <select value={f.payment} onChange={set('payment')}><option value="tunai">Tunai</option><option value="transfer">Transfer</option></select>
              </label>
              {error && <div className="errtext" role="alert">{error}</div>}
              <button className="btn btn-primary btn-checkout" disabled={busy}>{busy ? 'Mengirim...' : 'Buat pesanan'}</button>
            </form>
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
