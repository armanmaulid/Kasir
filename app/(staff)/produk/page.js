'use client';

import Link from 'next/link';
import { useDeferredValue, useMemo, useState } from 'react';
import { api } from '@/client/api.js';
import { useStoreData } from '@/client/store-data.js';
import { useStaff } from '@/components/StaffShell.js';
import Icon from '@/components/Icons.js';
import Thumb from '@/components/Thumb.js';
import { useConfirm } from '@/components/ConfirmDialog.js';
import EmptyState from '@/components/EmptyState.js';
import ManageRow from '@/components/ManageRow.js';
import SearchBox from '@/components/SearchBox.js';
import { useToast } from '@/components/Toast.js';
import { catalogEntries, isLow, isOut } from '@/lib/catalog.js';
import { rp, fmtQty } from '@/lib/format.js';
import ProductModal from './ProductModal.js';
import BundleModal from './BundleModal.js';
import RestockModal from './RestockModal.js';

function StockPill({ out, low, children }) {
  return (
    <span className={'stock-pill' + (out ? ' out' : low ? ' low' : '')}>
      {out ? 'Habis' : low ? 'Menipis' : 'Stok'} · {children}
    </span>
  );
}

const FILTERS = [['semua', 'Semua'], ['menipis', 'Menipis'], ['habis', 'Habis']];

export default function ProdukPage() {
  const { user, setStore } = useStaff();
  const { data, error, sync } = useStoreData(user.id, setStore);
  const [productModal, setProductModal] = useState(null); // null | { product: object|null }
  const [bundleModal, setBundleModal] = useState(null);   // null | { bundle: object|null }
  const [confirmDialog, confirm] = useConfirm();
  const [restockTarget, setRestockTarget] = useState(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('semua');
  const query = useDeferredValue(search).trim().toLowerCase();
  const [toast, notify] = useToast();

  const products = data?.products || [];
  const bundles = data?.bundles || [];
  const entries = useMemo(() => catalogEntries(data?.products || [], data?.bundles || []), [data]);
  const units = useMemo(() => [...new Set((data?.products || []).map((p) => p.unit))], [data]);
  const lowCount = products.filter(isLow).length;
  const counts = { menipis: lowCount, habis: products.filter(isOut).length };

  // Yang tampil sesuai pencarian dan filter.
  const named = (x) => x.name.toLowerCase().includes(query);
  const shownProducts = products.filter((p) => (named(p) || (!!query && p.barcode === query))
    && (filter === 'semua' || (filter === 'menipis' ? isLow(p) : isOut(p))));
  const shownBundles = bundles.filter((b) => {
    const entry = entries.byKey['b:' + b.id];
    return named(b) && (filter === 'semua' || (filter === 'menipis' ? entry.low : entry.max <= 0));
  });
  const filtering = !!query || filter !== 'semua';

  function saved(message) {
    sync();
    notify(message);
  }

  const askRemove = ({ title, message, path, done }) => confirm({
    title,
    message,
    confirmLabel: 'Hapus',
    danger: true,
    onConfirm: async () => {
      try {
        await api(path, { method: 'DELETE' });
        await sync();
        notify(done);
      } catch (err) {
        if (!err.authRequired) notify(err.message, 'error');
      }
    }
  });
  const askRemoveProduct = (p) => askRemove({
    title: 'Hapus Barang', message: `Hapus "${p.name}" dari daftar? Tindakan ini tidak bisa dibatalkan.`,
    path: `/api/products/${p.id}`, done: 'Barang dihapus'
  });
  const askRemoveBundle = (b) => askRemove({
    title: 'Hapus Paket', message: `Hapus paket "${b.name}"? Barang isinya tidak ikut terhapus.`,
    path: `/api/bundles/${b.id}`, done: 'Paket dihapus'
  });

  if (!data) {
    return (
      <main className="page page-narrow">
        {error ? <div className="errbar" role="alert">{error}</div> : <p className="hint">Memuat data produk...</p>}
      </main>
    );
  }

  return (
    <>
      {error && <div className="errbar" role="alert">{error}</div>}

      <main className="page page-narrow">
        <div className="manage-head">
          <p className="page-subtitle">Atur nama, harga, stok, satuan, dan isi paket. Perubahan langsung tampil di kasir.</p>
          <div className="manage-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setProductModal({ product: null })}>
              <Icon name="plus" size={16} /> Tambah Barang
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setBundleModal({ bundle: null })}>
              <Icon name="package" size={16} /> Buat Paket
            </button>
          </div>
        </div>

        {lowCount > 0 && (
          <Link className="reorder-link" href="/supplier">
            {lowCount} barang habis atau menipis. <strong>Pesan ke supplier →</strong>
          </Link>
        )}

        <div className="manage-toolbar">
          <SearchBox value={search} onChange={setSearch} placeholder="Cari nama barang atau paket" aria-label="Cari barang atau paket" />
          <div className="filters">
            {FILTERS.map(([key, label]) => (
              <button type="button" key={key} className="fchip" aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {label}{counts[key] > 0 && <span className="chip-count">{counts[key]}</span>}
              </button>
            ))}
          </div>
        </div>

        <div className="manage-stack">
          {filtering && !shownProducts.length && !shownBundles.length && (
            <EmptyState icon="search" title="Tidak ada yang cocok"
              action={<button type="button" className="btn btn-ghost btn-sm" onClick={() => { setSearch(''); setFilter('semua'); }}>Tampilkan semua</button>}>
              Coba kata kunci atau filter lain.
            </EmptyState>
          )}

          {(!filtering || shownProducts.length > 0) && (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2 className="panel-title">Daftar Barang</h2>
                  <p className="panel-sub">{filtering ? `${shownProducts.length} dari ${products.length} produk` : `${products.length} produk terdaftar`}</p>
                </div>
              </div>

              {!products.length ? (
                <EmptyState icon="box" title="Belum ada barang">
                  Tambahkan barang pertama agar bisa mulai berjualan di kasir.
                </EmptyState>
              ) : (
                <div className="manage-list">
                  {shownProducts.map((p) => (
                    <ManageRow key={p.id}
                      thumb={<Thumb name={p.name} image={p.image_url} />}
                      pill={<StockPill out={isOut(p)} low={isLow(p)}>{fmtQty(p.stock)} {p.unit}</StockPill>}
                      actions={(
                        <>
                          <button type="button" className="btn btn-secondary btn-sm" aria-label={`Tambah stok ${p.name}`}
                            onClick={() => setRestockTarget(p)}>
                            <Icon name="plus" size={15} /> Stok
                          </button>
                          <button type="button" className="btn btn-ghost btn-sm" aria-label={`Edit ${p.name}`}
                            onClick={() => setProductModal({ product: p })}>
                            <Icon name="edit" size={15} /> <span className="btn-label">Edit</span>
                          </button>
                          <button type="button" className="icon-btn sm danger-soft" aria-label={`Hapus ${p.name}`} title="Hapus barang"
                            onClick={() => askRemoveProduct(p)}>
                            <Icon name="trash" size={16} />
                          </button>
                        </>
                      )}>
                      <div className="pname">{p.name}</div>
                      <div className="manage-meta">{rp(p.price)} / {p.unit}</div>
                    </ManageRow>
                  ))}
                </div>
              )}
            </section>
          )}

          {(!filtering || shownBundles.length > 0) && (
            <section className="panel">
              <div className="panel-head">
                <div>
                  <h2 className="panel-title">Paket / Set Barang</h2>
                  <p className="panel-sub">{filtering ? `${shownBundles.length} dari ${bundles.length} paket` : `${bundles.length} paket terdaftar`}</p>
                </div>
              </div>

              {!bundles.length ? (
                <EmptyState icon="package" title="Belum ada paket">
                  Gabungkan beberapa barang dengan satu harga, mis. Paket Bumbu Dapur.
                </EmptyState>
              ) : (
                <div className="manage-list">
                  {shownBundles.map((b) => {
                    const entry = entries.byKey['b:' + b.id];
                    return (
                      <ManageRow key={b.id}
                        thumb={<Thumb name={b.name} bundle />}
                        pill={<StockPill out={entry.max <= 0} low={entry.low}>{entry.max} paket</StockPill>}
                        actions={(
                          <>
                            <button type="button" className="btn btn-ghost btn-sm" aria-label={`Edit paket ${b.name}`}
                              onClick={() => setBundleModal({ bundle: b })}>
                              <Icon name="edit" size={15} /> <span className="btn-label">Edit</span>
                            </button>
                            <button type="button" className="icon-btn sm danger-soft" aria-label={`Hapus paket ${b.name}`} title="Hapus paket"
                              onClick={() => askRemoveBundle(b)}>
                              <Icon name="trash" size={16} />
                            </button>
                          </>
                        )}>
                        <div className="pname">{b.name} <span className="badge">PAKET</span></div>
                        <div className="manage-meta">{rp(b.price)} / paket</div>
                        <div className="manage-sub">Isi: {entry.contents || '-'}</div>
                      </ManageRow>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </main>

      {productModal && (
        <ProductModal product={productModal.product} units={units}
          onClose={() => setProductModal(null)}
          onSaved={() => {
            setProductModal(null);
            saved(productModal.product ? 'Barang diperbarui' : 'Barang ditambahkan');
          }} />
      )}
      {bundleModal && (
        <BundleModal products={products} bundle={bundleModal.bundle}
          onClose={() => setBundleModal(null)}
          onSaved={() => {
            setBundleModal(null);
            saved(bundleModal.bundle ? 'Paket diperbarui' : 'Paket dibuat');
          }} />
      )}
      {restockTarget && (
        <RestockModal product={restockTarget} onClose={() => setRestockTarget(null)}
          onDone={(already) => {
            setRestockTarget(null);
            saved(already ? `Stok sudah ditambah ${fmtQty(already)} pada percobaan pertama, tidak ditambah lagi.` : 'Stok ditambah');
          }} />
      )}
      {confirmDialog}
      {toast}
    </>
  );
}
