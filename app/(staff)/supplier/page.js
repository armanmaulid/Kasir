'use client';

import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/client/api.js';
import { useApi } from '@/client/hooks.js';
import { useStoreData } from '@/client/store-data.js';
import { useStaff } from '@/components/StaffShell.js';
import { useConfirm } from '@/components/ConfirmDialog.js';
import { useToast } from '@/components/Toast.js';
import EmptyState from '@/components/EmptyState.js';
import Icon from '@/components/Icons.js';
import ManageRow from '@/components/ManageRow.js';
import Thumb from '@/components/Thumb.js';
import { isLow, isOut } from '@/lib/catalog.js';
import { waNumber } from '@/lib/wa.js';
import SupplierModal from './SupplierModal.js';
import OrderModal from './OrderModal.js';

// Tiap supplier dengan barangnya; yang ada barang habis tampil paling atas, lalu yang menipis.
function supplierRows(suppliers, products) {
  return suppliers.map((s) => {
    const items = products.filter((p) => p.supplier_id === s.id);
    const low = items.filter(isLow).sort((a, b) => a.stock - b.stock);
    return { s, count: items.length, low, rank: low.some(isOut) ? 2 : low.length ? 1 : 0 };
  }).sort((a, b) => b.rank - a.rank);
}

export default function SupplierPage() {
  const { user, store, setStore } = useStaff();
  const { data, error, reload } = useApi('/api/suppliers');
  const stock = useStoreData(user.id, setStore);
  const [editing, setEditing] = useState(null); // null | { supplier: object|null }
  const [ordering, setOrdering] = useState(null); // id supplier
  const [drafts, setDrafts] = useState({});
  const [confirmDialog, confirm] = useConfirm();
  const [toast, notify] = useToast();

  const suppliers = data?.suppliers || [];
  const products = stock.data?.products || [];
  const rows = supplierRows(suppliers, products);
  const lowCount = products.filter(isLow).length;
  const orphans = data ? products.filter((p) => isLow(p) && !suppliers.some((s) => s.id === p.supplier_id)) : [];
  const order = rows.find((r) => r.s.id === ordering);

  const askRemove = (s) => confirm({
    title: 'Hapus Supplier',
    message: `Hapus supplier "${s.name}"? Barangnya tidak ikut terhapus, hanya jadi tanpa supplier.`,
    confirmLabel: 'Hapus',
    danger: true,
    onConfirm: async () => {
      try {
        await api('/api/suppliers?id=' + s.id, { method: 'DELETE' });
        await Promise.all([reload(), stock.sync()]);
        notify('Supplier dihapus');
      } catch (e) {
        if (!e.authRequired) notify(e.message, 'error');
      }
    }
  });

  const failed = error || stock.error;
  return (
    <main className="page page-narrow">
      {failed && <div className="errbar" role="alert">{failed}</div>}

      <div className="manage-head">
        <p className="page-subtitle">Kontak pemasok. Barang habis atau menipis bisa langsung dipesan lewat WhatsApp.</p>
        <div className="manage-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditing({ supplier: null })}>
            <Icon name="plus" size={16} /> Tambah Supplier
          </button>
        </div>
      </div>

      {orphans.length > 0 && (
        <Link className="reorder-link" href="/produk">
          {orphans.length} barang perlu dipesan tetapi belum punya supplier: {orphans.map((p) => p.name).join(', ')}.{' '}
          <strong>Pilih suppliernya →</strong>
        </Link>
      )}

      {!data ? (!error && <p className="hint">Memuat data supplier...</p>) : (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Daftar Supplier</h2>
              <p className="panel-sub">
                {suppliers.length} supplier terdaftar
                {stock.data && (lowCount ? ` · ${lowCount} barang perlu dipesan` : ' · semua stok aman')}
              </p>
            </div>
          </div>

          {!suppliers.length ? (
            <EmptyState icon="truck" title="Belum ada supplier">
              Tambahkan supplier, lalu pilih supplier itu pada barang di Produk &amp; paket.
            </EmptyState>
          ) : (
            <div className="manage-list">
              {rows.map(({ s, count, low }) => (
                <ManageRow key={s.id}
                  thumb={<Thumb name={s.name} />}
                  pill={low.length > 0 && <span className={'stock-pill ' + (low.some(isOut) ? 'out' : 'low')}>{low.length} perlu dipesan</span>}
                  actions={(
                    <>
                      {low.length > 0 ? (
                        <button type="button" className="btn btn-primary btn-sm" aria-label={`Pesan barang ke ${s.name}`}
                          onClick={() => setOrdering(s.id)}>
                          <Icon name="truck" size={15} /> Pesan
                        </button>
                      ) : waNumber(s.phone) && (
                        <a className="btn btn-secondary btn-sm" aria-label={`WhatsApp ${s.name}`} target="_blank" rel="noopener noreferrer"
                          href={'https://wa.me/' + waNumber(s.phone)}>WhatsApp</a>
                      )}
                      <button type="button" className="btn btn-ghost btn-sm" aria-label={`Edit ${s.name}`} onClick={() => setEditing({ supplier: s })}>
                        <Icon name="edit" size={15} /> <span className="btn-label">Edit</span>
                      </button>
                      <button type="button" className="icon-btn sm danger-soft" aria-label={`Hapus ${s.name}`} title="Hapus supplier"
                        onClick={() => askRemove(s)}>
                        <Icon name="trash" size={16} />
                      </button>
                    </>
                  )}>
                  <div className="pname">{s.name}</div>
                  <div className="manage-meta">
                    {[s.contact, s.phone].filter(Boolean).join(' · ') || 'Belum ada kontak'}
                    {stock.data && ` · ${count} barang`}
                  </div>
                  {[s.address, s.email, s.note].some(Boolean) && (
                    <div className="manage-sub">{[s.address, s.email, s.note].filter(Boolean).join(' · ')}</div>
                  )}
                </ManageRow>
              ))}
            </div>
          )}
        </section>
      )}

      {order && (
        <OrderModal supplier={order.s} items={order.low} store={store} draft={drafts[order.s.id] || {}}
          onDraft={(draft) => setDrafts((all) => ({ ...all, [order.s.id]: draft }))}
          onEdit={() => { setOrdering(null); setEditing({ supplier: order.s }); }}
          onClose={() => setOrdering(null)} />
      )}
      {editing && (
        <SupplierModal supplier={editing.supplier} onClose={() => setEditing(null)}
          onSaved={() => {
            notify(editing.supplier ? 'Supplier diperbarui' : 'Supplier ditambahkan');
            setEditing(null);
            reload();
          }} />
      )}
      {confirmDialog}
      {toast}
    </main>
  );
}
