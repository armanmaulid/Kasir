'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { api } from '@/client/api.js';
import { useStoreData } from '@/client/store-data.js';
import { useStaff } from '@/components/StaffShell.js';
import Icon from '@/components/Icons.js';
import Thumb from '@/components/Thumb.js';
import ConfirmDialog from '@/components/ConfirmDialog.js';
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

export default function ProdukPage() {
  const { user, setStore } = useStaff();
  const { data, error, sync } = useStoreData(user.id, setStore);
  const [productModal, setProductModal] = useState(null); // null | { product: object|null }
  const [bundleModal, setBundleModal] = useState(null);   // null | { bundle: object|null }
  const [confirm, setConfirm] = useState(null);
  const [restockTarget, setRestockTarget] = useState(null);
  const [toast, notify] = useToast();

  const products = data?.products || [];
  const bundles = data?.bundles || [];
  const entries = useMemo(() => catalogEntries(data?.products || [], data?.bundles || []), [data]);
  const units = useMemo(() => [...new Set((data?.products || []).map((p) => p.unit))], [data]);
  const lowCount = products.filter(isLow).length;

  function saved(message) {
    sync();
    notify(message);
  }

  function askRemove({ title, message, path, done }) {
    setConfirm({
      title,
      message,
      onConfirm: async () => {
        try {
          await api(path, { method: 'DELETE' });
          await sync();
          notify(done);
        } catch (err) {
          if (!err.authRequired) notify(err.message, 'error');
        }
        setConfirm(null);
      }
    });
  }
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
          <div>
            <p className="page-subtitle">Atur nama, harga, stok, satuan, dan isi paket. Perubahan langsung tampil di kasir.</p>
          </div>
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

        <div className="manage-stack">
          <section className="panel">
            <div className="panel-head">
              <div>
                <h2 className="panel-title">Daftar Barang</h2>
                <p className="panel-sub">{products.length} produk terdaftar</p>
              </div>
            </div>

            {!products.length ? (
              <div className="empty-state">
                <div className="empty-icon"><Icon name="box" size={26} /></div>
                <div>
                  <strong>Belum ada barang</strong>
                  <p>Tambahkan barang pertama agar bisa mulai berjualan di kasir.</p>
                </div>
              </div>
            ) : (
              <div className="manage-list">
                {products.map((p) => (
                  <div className="manage-row" key={p.id}>
                    <Thumb name={p.name} image={p.image_url} />
                    <div className="manage-main">
                      <div className="pname">{p.name}</div>
                      <div className="manage-meta">{rp(p.price)} / {p.unit}</div>
                    </div>
                    <StockPill out={isOut(p)} low={isLow(p)}>{fmtQty(p.stock)} {p.unit}</StockPill>
                    <div className="manage-btns">
                      <button type="button" className="btn btn-secondary btn-sm" aria-label={`Tambah stok ${p.name}`}
                        onClick={() => setRestockTarget(p)}>
                        <Icon name="plus" size={15} /> Stok
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" aria-label={`Edit ${p.name}`}
                        onClick={() => setProductModal({ product: p })}>
                        <Icon name="edit" size={15} /> Edit
                      </button>
                      <button type="button" className="icon-btn sm danger-soft" aria-label={`Hapus ${p.name}`} title="Hapus barang"
                        onClick={() => askRemoveProduct(p)}>
                        <Icon name="trash" size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="panel">
            <div className="panel-head">
              <div>
                <h2 className="panel-title">Paket / Set Barang</h2>
                <p className="panel-sub">{bundles.length} paket terdaftar</p>
              </div>
            </div>

            {!bundles.length ? (
              <div className="empty-state">
                <div className="empty-icon"><Icon name="package" size={26} /></div>
                <div>
                  <strong>Belum ada paket</strong>
                  <p>Gabungkan beberapa barang dengan satu harga, mis. Paket Bumbu Dapur.</p>
                </div>
              </div>
            ) : (
              <div className="manage-list">
                {bundles.map((b) => {
                  const entry = entries.byKey['b:' + b.id];
                  return (
                    <div className="manage-row" key={b.id}>
                      <Thumb name={b.name} bundle />
                      <div className="manage-main">
                        <div className="pname">{b.name} <span className="badge">PAKET</span></div>
                        <div className="manage-meta">{rp(b.price)} / paket</div>
                        <div className="bundle-contents">Isi: {entry.contents || '-'}</div>
                      </div>
                      <StockPill out={entry.max <= 0} low={entry.low}>{entry.max} paket</StockPill>
                      <div className="manage-btns">
                        <button type="button" className="btn btn-ghost btn-sm" aria-label={`Edit paket ${b.name}`}
                          onClick={() => setBundleModal({ bundle: b })}>
                          <Icon name="edit" size={15} /> Edit
                        </button>
                        <button type="button" className="icon-btn sm danger-soft" aria-label={`Hapus paket ${b.name}`} title="Hapus paket"
                          onClick={() => askRemoveBundle(b)}>
                          <Icon name="trash" size={16} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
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
      {confirm && (
        <ConfirmDialog {...confirm} confirmLabel="Hapus" danger onClose={() => setConfirm(null)} />
      )}
      {toast}
    </>
  );
}
