'use client';

import { useState } from 'react';
import { api } from '@/client/api.js';
import Modal from '@/components/Modal.js';
import Icon from '@/components/Icons.js';
import { DecimalInput, MoneyInput } from '@/components/NumberInput.js';
import { byIdOf } from '@/lib/catalog.js';
import { rp } from '@/lib/format.js';

export default function BundleModal({ products, bundle = null, onClose, onSaved }) {
  const editing = !!bundle;
  const [name, setName] = useState(bundle?.name || '');
  const [price, setPrice] = useState(bundle ? String(bundle.price) : '');
  const [rows, setRows] = useState(
    bundle?.items?.length
      ? bundle.items.map((it) => ({ product_id: String(it.product_id), qty: String(it.qty) }))
      : [{ product_id: '', qty: '1' }]
  );
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const byId = byIdOf(products);
  const normal = rows.reduce((s, r) => {
    const p = byId[r.product_id];
    const q = parseFloat(r.qty);
    return s + (p && q > 0 ? p.price * q : 0);
  }, 0);

  function setRow(i, patch) {
    setRows(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  }

  async function save(e) {
    e.preventDefault();
    const items = rows
      .filter((r) => r.product_id && parseFloat(r.qty) > 0)
      .map((r) => ({ product_id: r.product_id, qty: parseFloat(r.qty) }));
    if (!items.length) return setErr('Pilih minimal 1 barang untuk isi paket.');
    setBusy(true);
    setErr('');
    try {
      const body = JSON.stringify({ name, price, items });
      if (editing) await api(`/api/bundles/${bundle.id}`, { method: 'PUT', body });
      else await api('/api/bundles', { method: 'POST', body });
      onSaved();
    } catch (e2) {
      if (!e2.authRequired) setErr(e2.message);
      setBusy(false);
    }
  }

  return (
    <Modal as="form" onSubmit={save} onClose={busy ? () => {} : onClose} label={editing ? 'Edit Paket / Set Barang' : 'Buat Paket / Set Barang'} wide>
      <h2>{editing ? 'Edit Paket / Set Barang' : 'Buat Paket / Set Barang'}</h2>
      {!products.length && <div className="errtext">Tambahkan barang dulu, baru bisa membuat paket.</div>}

      <label className="lbl" htmlFor="b-name">Nama paket</label>
      <input id="b-name" required maxLength={120} placeholder="Mis. Paket Bumbu Dapur" value={name}
        onChange={(e) => setName(e.target.value)} />

      <div className="lbl" id="b-items-label">Isi paket</div>
      {rows.map((r, i) => {
        const p = byId[r.product_id];
        return (
          <div className="bundle-row" key={i}>
            <select value={r.product_id} aria-label="Barang" onChange={(e) => setRow(i, { product_id: e.target.value })}>
              <option value="">Pilih barang...</option>
              {products.map((p2) => <option key={p2.id} value={p2.id}>{p2.name}</option>)}
            </select>
            <DecimalInput value={r.qty} aria-label="Jumlah" onChange={(v) => setRow(i, { qty: v })} />
            <span className="unit">{p ? p.unit : ''}</span>
            <button type="button" className="icon-btn sm danger-soft" aria-label="Hapus baris"
              disabled={rows.length === 1} onClick={() => setRows(rows.filter((_, k) => k !== i))}>
              <Icon name="close" size={15} />
            </button>
          </div>
        );
      })}
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRows([...rows, { product_id: '', qty: '1' }])}>
        <Icon name="plus" size={15} /> Tambah isi
      </button>

      <label className="lbl" htmlFor="b-price">Harga paket (Rp)</label>
      <MoneyInput id="b-price" required value={price} onChange={setPrice} />
      {normal > 0 && (
        <div className="hint">
          Jika dibeli satuan: {rp(normal)}{' '}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPrice(String(normal))}>Pakai harga ini</button>
        </div>
      )}

      {err && <div className="errtext" role="alert">{err}</div>}
      <div className="modal-actions">
        <button type="submit" className="btn btn-primary" disabled={busy || !products.length}>
          {busy ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Simpan Paket'}
        </button>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={onClose}>Batal</button>
      </div>
    </Modal>
  );
}
