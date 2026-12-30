'use client';

import { useEffect, useState } from 'react';
import { api } from './api-client.js';
import Modal from './Modal.js';
import Thumb from './Thumb.js';
import { DecimalInput, MoneyInput } from './NumberInput.js';
import { compressImage, fileSize } from './photo.js';

const DEFAULT_UNITS = ['kg', 'liter', 'pcs', 'bungkus', 'karung', 'botol', 'sachet', 'dus'];

export default function ProductModal({ product = null, units = DEFAULT_UNITS, onClose, onSaved }) {
  const editing = !!product;
  const [f, setF] = useState({
    name: product?.name || '',
    price: product ? String(product.price) : '',
    unit: product?.unit || '',
    stock: product ? String(product.stock) : '',
    description: product?.description || '',
    barcode: product?.barcode || '',
    image_url: product?.image_url || '',
    cost: product ? String(product.cost ?? 0) : '',
    min_stock: product ? String(product.min_stock ?? 5) : '5',
    supplier_id: product?.supplier_id || '',
    visible: product?.visible ?? true
  });
  const [suppliers, setSuppliers] = useState([]);
  useEffect(() => { api('/api/suppliers').then((r) => setSuppliers(r.suppliers)).catch(() => {}); }, []);
  const set = (k) => (e) => setF((old) => ({ ...old, [k]: e.target.value }));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const unitList = [...new Set([...DEFAULT_UNITS, ...units])];
  const [uploading, setUploading] = useState(false);
  const [photoNote, setPhotoNote] = useState('');
  const uploaded = f.image_url.startsWith('/api/images/');

  async function pickPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploading(true);
    setPhotoNote('');
    setErr('');
    try {
      const small = await compressImage(file);
      const r = await api('/api/images', { method: 'POST', body: small, headers: { 'Content-Type': small.type } });
      setF((old) => ({ ...old, image_url: r.url }));
      setPhotoNote(`Foto dikecilkan: ${fileSize(file.size)} menjadi ${fileSize(small.size)}`);
    } catch (e2) {
      if (!e2.authRequired) setErr(e2.message);
    } finally {
      setUploading(false);
    }
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const body = JSON.stringify(f);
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
          <MoneyInput id="pm-price" placeholder="Mis. 12.000" required value={f.price}
            onChange={(v) => setF((old) => ({ ...old, price: v }))} />
        </div>
        <div>
          <label className="lbl" htmlFor="pm-unit">Satuan</label>
          <input id="pm-unit" list="pm-units" placeholder="Mis. liter, kg" required maxLength={20} value={f.unit}
            onChange={(e) => setF({ ...f, unit: e.target.value })} />
          <datalist id="pm-units">{unitList.map((u) => <option key={u} value={u} />)}</datalist>
        </div>
      </div>
      <label className="lbl" htmlFor="pm-stock">Stok</label>
      <DecimalInput id="pm-stock" placeholder="Mis. 5" required value={f.stock}
        onChange={(v) => setF((old) => ({ ...old, stock: v }))} />
      <div className="hint">Isi stok sesuai jumlah fisik saat ini untuk koreksi stok opname.</div>
      <label className="lbl" htmlFor="pm-desc">Deskripsi</label>
      <textarea id="pm-desc" rows={2} maxLength={1000} value={f.description} onChange={set('description')} />
      <div className="form-row">
        <div>
          <label className="lbl" htmlFor="pm-cost">Harga beli (Rp)</label>
          <MoneyInput id="pm-cost" value={f.cost} onChange={(v) => setF((old) => ({ ...old, cost: v }))} />
        </div>
        <div>
          <label className="lbl" htmlFor="pm-min">Batas stok menipis</label>
          <DecimalInput id="pm-min" value={f.min_stock} onChange={(v) => setF((old) => ({ ...old, min_stock: v }))} />
        </div>
      </div>
      <label className="lbl" htmlFor="pm-barcode">Barcode</label>
      <input id="pm-barcode" maxLength={60} value={f.barcode} onChange={set('barcode')}
        onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }} />
      <label className="lbl" htmlFor="pm-sup">Supplier</label>
      <select id="pm-sup" value={f.supplier_id} onChange={set('supplier_id')}>
        <option value="">- tidak ada -</option>
        {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <div className="lbl">Foto barang</div>
      <div className="photo-row">
        <Thumb name={f.name} image={f.image_url} />
        <label className="btn btn-ghost btn-sm photo-pick">
          {uploading ? 'Mengunggah...' : f.image_url ? 'Ganti foto' : 'Pilih foto'}
          <input type="file" accept="image/*" onChange={pickPhoto} disabled={uploading} />
        </label>
        {f.image_url && (
          <button type="button" className="btn-text danger" onClick={() => { setF({ ...f, image_url: '' }); setPhotoNote(''); }}>Hapus foto</button>
        )}
      </div>
      {photoNote && <div className="hint" role="status">{photoNote}</div>}
      {!uploaded && (
        <>
          <label className="lbl" htmlFor="pm-img">Atau link foto (https://)</label>
          <input id="pm-img" type="url" value={f.image_url} onChange={set('image_url')} />
        </>
      )}
      <label className="check">
        <input type="checkbox" checked={f.visible} onChange={(e) => setF({ ...f, visible: e.target.checked })} /> Tampilkan di toko online
      </label>
      {err && <div className="errtext" role="alert">{err}</div>}
      <div className="modal-actions">
        <button type="submit" className="btn btn-primary" disabled={busy || uploading}>
          {busy ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : '+ Tambah ke Daftar'}
        </button>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={onClose}>Batal</button>
      </div>
    </Modal>
  );
}
