'use client';

// Pesanan dari toko online yang menunggu diserahkan.
import { useState } from 'react';
import { api } from '@/client/api.js';
import { useApi, usePolling } from '@/client/hooks.js';
import { useStaff } from '@/components/StaffShell.js';
import SaleLines from '@/components/SaleLines.js';
import { rp, fmtDateTime } from '@/lib/format.js';

export default function PesananPage() {
  const { user } = useStaff();
  const { data, error, reload } = useApi('/api/orders');
  usePolling(reload, 10000);
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);
  const orders = data?.orders;

  async function act(o, action) {
    if (action === 'cancel' && !window.confirm(`Batalkan pesanan ${o.code}? Stok dikembalikan.`)) return;
    setBusy(true);
    setActionError('');
    try {
      await api(`/api/orders/${o.id}`, { method: 'POST', body: JSON.stringify({ action }) });
    } catch (e) {
      setActionError(e.message);
    }
    await reload();
    setBusy(false);
  }

  return (
    <main className="page page-narrow">
      <p className="page-subtitle">Tekan Selesai setelah barang diserahkan dan dibayar.</p>
      {(actionError || error) && <div className="errbar" role="alert">{actionError || error}</div>}
      {orders && !orders.length && <p className="hint">Tidak ada pesanan menunggu.</p>}
      {orders?.map((o) => (
        <section className="panel stack-item" key={o.id}>
          <h3 className="panel-title">{o.code} · {rp(o.total)}</h3>
          <p className="panel-sub">{fmtDateTime(o.at)} · {o.payment} · {o.delivery === 'antar' ? 'diantar' : 'ambil di toko'}</p>
          <p>{o.name} · <a href={'tel:' + o.phone}>{o.phone}</a>{o.address && <><br />{o.address}</>}</p>
          <SaleLines items={o.items} />
          <div className="row-actions">
            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => act(o, 'done')}>Selesai &amp; lunas</button>
            {user.role === 'admin' && <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => act(o, 'cancel')}>Batalkan</button>}
          </div>
        </section>
      ))}
    </main>
  );
}
