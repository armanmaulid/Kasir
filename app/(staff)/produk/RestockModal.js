'use client';

import { useRef, useState } from 'react';
import { api } from '@/client/api.js';
import { newRequestId } from '@/client/cart-store.js';
import FormModal from '@/components/FormModal.js';
import { DecimalInput } from '@/components/NumberInput.js';
import { fmtQty } from '@/lib/format.js';

export default function RestockModal({ product, onClose, onDone }) {
  const [qty, setQty] = useState('');
  const requestId = useRef(''); // dipakai ulang selama jendela ini terbuka

  async function save() {
    const v = parseFloat(qty);
    if (!Number.isFinite(v) || v <= 0) throw new Error('Masukkan jumlah lebih dari 0.');
    if (!requestId.current) requestId.current = newRequestId();
    try {
      const r = await api(`/api/products/${product.id}`, { method: 'PATCH', body: JSON.stringify({ add: v, requestId: requestId.current }) });
      onDone(r.repeated ? r.added : null);
    } catch (e) {
      if (e.unknown) e.message = 'Belum ada jawaban dari server. Tekan "Tambah Stok" lagi, tidak akan dobel.';
      throw e;
    }
  }

  return (
    <FormModal title="Tambah Stok" label={`Tambah stok ${product.name}`} submitLabel="+ Tambah Stok" onSubmit={save} onClose={onClose}>
      <p className="dialog-msg">
        <strong>{product.name}</strong> — stok sekarang {fmtQty(product.stock)} {product.unit}.
      </p>
      <label className="lbl" htmlFor="restock-qty">Jumlah tambahan ({product.unit})</label>
      <DecimalInput id="restock-qty" required value={qty} placeholder="Mis. 10" onChange={setQty} />
    </FormModal>
  );
}
