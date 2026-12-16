'use client';

import { useState } from 'react';
import { api } from './api-client.js';
import Modal from './Modal.js';

const DEFAULT_UNITS = ['kg', 'liter', 'pcs', 'bungkus', 'karung', 'botol', 'sachet', 'dus'];

export default function ProductModal({ product = null, units = DEFAULT_UNITS, onClose, onSaved }) {
  const editing = !!product;
  const [f, setF] = useState({
    name: product?.name || '',
    price: product ? String(product.price) : '',
    unit: product?.unit || '',
    stock: product ? String(product.stock) : ''
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const unitList = [...new Set([...DEFAULT_UNITS, ...units])];

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const body = JSON.stringify({ name: f.name, price: f.price, unit: f.unit, stock: f.stock });
      if (editing) await api(`/api/products/${product.id}`, { method: 'PUT', body });
      else await api('/api/products', { method: 'POST', body });
      onSaved();
    } catch (e2) {
      if (!e2.authRequired) setErr(e2.message);
      setBusy(false);
    }
  }

  return (
    <Modal as="form" onSubmit={save} onClose={busy ? () => {} : onClose} label={editing ? 'Edit Barang' : 'Tambah Barang'}>
      <h2>{editing ? 'Edit Barang' : 'Tambah Barang'}</h2>
      <label className="lbl" htmlFor="pm-name">Nama barang</label>
      <input id="pm-name" placeholder="Mis. Minyak Goreng 2L" required maxLength={120} value={f.name}
        onChange={(e) => setF({ ...f, name: e.target.value })} />
      <div className="form-row">
        <div>
          <label className="lbl" htmlFor="pm-price">Harga jual (Rp)</label>
          <input id="pm-price" type="number" min="0" step="any" placeholder="Mis. 12000" required value={f.price}
            onChange={(e) => setF({ ...f, price: e.target.value })} />
        </div>
        <div>
          <label className="lbl" htmlFor="pm-unit">Satuan</label>
          <input id="pm-unit" list="pm-units" placeholder="Mis. liter, kg" required maxLength={20} value={f.unit}
            onChange={(e) => setF({ ...f, unit: e.target.value })} />
          <datalist id="pm-units">{unitList.map((u) => <option key={u} value={u} />)}</datalist>
        </div>
      </div>
      <label className="lbl" htmlFor="pm-stock">Stok</label>
      <input id="pm-stock" type="number" min="0" step="any" placeholder="Mis. 5" required value={f.stock}
        onChange={(e) => setF({ ...f, stock: e.target.value })} />
      <div className="hint">Isi stok sesuai jumlah fisik saat ini untuk koreksi stok opname.</div>
      {err && <div className="errtext" role="alert">{err}</div>}
      <div className="modal-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : '+ Tambah ke Daftar'}
        </button>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={onClose}>Batal</button>
      </div>
    </Modal>
  );
}
