'use client';

import { useRef, useState } from 'react';
import { api } from '@/client/api.js';
import { newRequestId } from '@/client/cart-store.js';
import Modal from '@/components/Modal.js';
import { DecimalInput } from '@/components/NumberInput.js';
import { fmtQty } from '@/lib/format.js';

export default function RestockModal({ product, onClose, onDone }) {
  const [qty, setQty] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const requestId = useRef(''); // dipakai ulang selama jendela ini terbuka

  async function save(e) {
    e.preventDefault();
    const v = parseFloat(qty);
    if (!Number.isFinite(v) || v <= 0) { setErr('Masukkan jumlah lebih dari 0.'); return; }
    setBusy(true);
    setErr('');
    if (!requestId.current) requestId.current = newRequestId();
    try {
      const r = await api(`/api/products/${product.id}`, { method: 'PATCH', body: JSON.stringify({ add: v, requestId: requestId.current }) });
      onDone(r.repeated ? r.added : null);
    } catch (e2) {
      if (!e2.authRequired) setErr(e2.unknown ? 'Belum ada jawaban dari server. Tekan "Tambah Stok" lagi, tidak akan dobel.' : e2.message);
      setBusy(false);
    }
  }

  return (
    <Modal as="form" onSubmit={save} onClose={busy ? () => {} : onClose} label={`Tambah stok ${product.name}`}>
      <h2>Tambah Stok</h2>
      <p className="dialog-msg">
        <strong>{product.name}</strong> — stok sekarang {fmtQty(product.stock)} {product.unit}.
      </p>
      <label className="lbl" htmlFor="restock-qty">Jumlah tambahan ({product.unit})</label>
      <DecimalInput id="restock-qty" required value={qty}
        placeholder="Mis. 10" onChange={(v) => { setQty(v); if (err) setErr(''); }} />
      {err && <div className="errtext" role="alert">{err}</div>}
      <div className="modal-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Menyimpan...' : '+ Tambah Stok'}</button>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={onClose}>Batal</button>
      </div>
    </Modal>
  );
}
