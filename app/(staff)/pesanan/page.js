'use client';

// Pesanan dari toko online yang menunggu diserahkan.
import { useEffect, useState } from 'react';
import { api } from '@/client/api.js';
import { useApi, usePolling } from '@/client/hooks.js';
import { publishOrders } from '@/client/new-orders.js';
import { shareShop } from '@/client/share.js';
import { useStaff } from '@/components/StaffShell.js';
import { useConfirm } from '@/components/ConfirmDialog.js';
import { useToast } from '@/components/Toast.js';
import EmptyState from '@/components/EmptyState.js';
import SaleLines from '@/components/SaleLines.js';
import { rp, fmtDateTime } from '@/lib/format.js';
import { waNumber, waLink } from '@/lib/wa.js';

export default function PesananPage() {
  const { user, store } = useStaff();
  const { data, error, reload } = useApi('/api/orders');
  usePolling(reload, 10000);
  const [actionError, setActionError] = useState('');
  const [confirmDialog, confirm] = useConfirm();
  const [toast, notify] = useToast();
  const orders = data?.orders;
  useEffect(() => { if (orders) publishOrders(orders.length); }, [orders]);

  async function act(o, action, done) {
    setActionError('');
    try {
      await api(`/api/orders/${o.id}`, { method: 'POST', body: JSON.stringify({ action }) });
      notify(done);
    } catch (e) {
      setActionError(e.message);
    }
    await reload();
  }

  const askDone = (o) => confirm({
    title: 'Selesaikan Pesanan',
    message: `Barang pesanan ${o.code} sudah diserahkan dan ${rp(o.total)} sudah dibayar?`,
    confirmLabel: 'Ya, selesai',
    onConfirm: () => act(o, 'done', 'Pesanan selesai')
  });
  const askCancel = (o) => confirm({
    title: 'Batalkan Pesanan',
    message: `Batalkan pesanan ${o.code} atas nama ${o.name}? Stok dikembalikan.`,
    confirmLabel: 'Batalkan pesanan',
    danger: true,
    onConfirm: () => act(o, 'cancel', 'Pesanan dibatalkan')
  });
  const message = (o) => `Halo ${o.name}, kami dari *${store.name}*. Pesanan ${o.code} senilai ${rp(o.total)} sudah kami terima.`;
  const share = <button type="button" className="btn btn-ghost btn-sm" onClick={() => shareShop(store.name, notify)}>Bagikan link toko</button>;

  return (
    <main className="page page-narrow">
      <p className="page-subtitle">Tekan Selesai setelah barang diserahkan dan dibayar.</p>
      {(actionError || error) && <div className="errbar" role="alert">{actionError || error}</div>}
      {!orders && !error && <p className="hint">Memuat pesanan...</p>}
      {orders && !orders.length && (
        <div className="stack-item">
          <EmptyState icon="receipt" title="Tidak ada pesanan menunggu" action={share}>
            Bagikan link toko online ke pelanggan supaya bisa memesan dari HP mereka.
          </EmptyState>
        </div>
      )}
      {orders?.map((o) => (
        <section className="panel stack-item" key={o.id}>
          <h3 className="panel-title">{o.code} · {rp(o.total)}</h3>
          <p className="panel-sub">{fmtDateTime(o.at)} · {o.payment} · {o.delivery === 'antar' ? 'diantar' : 'ambil di toko'}</p>
          <p>{o.name} · <a href={'tel:' + o.phone}>{o.phone}</a>{o.address && <><br />{o.address}</>}</p>
          <SaleLines items={o.items} />
          <div className="row-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => askDone(o)}>Selesai &amp; lunas</button>
            {waNumber(o.phone) && (
              <a className="btn btn-secondary btn-sm" href={waLink(o.phone, message(o))} target="_blank" rel="noopener noreferrer">WhatsApp</a>
            )}
            {user.role === 'admin' && <button type="button" className="btn btn-ghost btn-sm push-right" onClick={() => askCancel(o)}>Batalkan</button>}
          </div>
        </section>
      ))}
      {confirmDialog}
      {toast}
    </main>
  );
}
