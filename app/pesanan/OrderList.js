'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '../api-client.js';
import { rp, fmtDateTime } from '../format.js';

export default function OrderList({ me }) {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => api('/api/orders').then((r) => { setOrders(r.orders); setError(''); }).catch((e) => setError(e.message)), []);

  useEffect(() => {
    load();
    const tick = () => { if (document.visibilityState === 'visible') load(); }; // layar mati = tidak memakai kuota
    const t = setInterval(tick, 10000);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('online', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); window.removeEventListener('online', tick); };
  }, [load]);

  async function act(o, action) {
    if (action === 'cancel' && !window.confirm(`Batalkan pesanan ${o.code}? Stok dikembalikan.`)) return;
    setBusy(true);
    setError('');
    try {
      await api(`/api/orders/${o.id}`, { method: 'POST', body: JSON.stringify({ action }) });
    } catch (e) {
      setError(e.message);
    }
    await load();
    setBusy(false);
  }

  return (
    <>
      <h2 className="page-title">Pesanan Online</h2>
      <p className="page-subtitle">Tekan Selesai setelah barang diserahkan dan dibayar.</p>
      {error && <div className="errbar" role="alert">{error}</div>}
      {orders && !orders.length && <p className="hint">Tidak ada pesanan menunggu.</p>}
      {orders?.map((o) => (
        <section className="panel stack-item" key={o.id}>
          <h3 className="panel-title">{o.code} · {rp(o.total)}</h3>
          <p className="panel-sub">{fmtDateTime(o.at)} · {o.payment} · {o.delivery === 'antar' ? 'diantar' : 'ambil di toko'}</p>
          <p>{o.name} · <a href={'tel:' + o.phone}>{o.phone}</a>{o.address && <><br />{o.address}</>}</p>
          {o.items.map((l, i) => <div className="row-line" key={i}><span>{l.qty} {l.unit} {l.name}</span><span>{rp(l.price * l.qty)}</span></div>)}
          <div className="row-actions">
            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(o, 'done')}>Selesai &amp; lunas</button>
            {me.role === 'admin' && <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => act(o, 'cancel')}>Batalkan</button>}
          </div>
        </section>
      ))}
    </>
  );
}
