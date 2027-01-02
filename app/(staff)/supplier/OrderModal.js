'use client';

import Modal from '@/components/Modal.js';
import { isOut } from '@/lib/catalog.js';
import { fmtQty } from '@/lib/format.js';
import { waNumber, waLink, orderMessage } from '@/lib/wa.js';

// Barang habis / menipis milik satu supplier, siap dikirim lewat WhatsApp.
// draft = { off: {id: true}, qty: {id: teks} }, disimpan halaman supaya tidak hilang saat popup ditutup.
export default function OrderModal({ supplier, items, store, draft, onDraft, onEdit, onClose }) {
  const { off = {}, qty = {} } = draft;
  const chosen = items.filter((p) => !off[p.id]).map((p) => ({ name: p.name, unit: p.unit, qty: qty[p.id] }));
  const text = orderMessage({ store: store.name, address: store.address, supplier: supplier.name, contact: supplier.contact, items: chosen });
  const hasPhone = !!waNumber(supplier.phone);
  const set = (key, id, value) => onDraft({ off, qty, [key]: { ...(key === 'off' ? off : qty), [id]: value } });

  return (
    <Modal onClose={onClose} label={`Pesan ke ${supplier.name}`} wide guard={false} boxClassName="sticky">
      <h2>Pesan ke {supplier.name}</h2>
      <p className="dialog-msg">Hilangkan centang barang yang tidak dipesan. Jumlah boleh dikosongkan.</p>
      {items.map((p) => (
        <div className="reorder-row" key={p.id}>
          <label>
            <input type="checkbox" checked={!off[p.id]} onChange={(e) => set('off', p.id, !e.target.checked)} />
            <span>{p.name}<small className={isOut(p) ? 'out' : ''}>{isOut(p) ? 'habis' : `sisa ${fmtQty(p.stock)} ${p.unit}`}</small></span>
          </label>
          <input className="reorder-qty" aria-label={`Jumlah pesanan ${p.name}`} placeholder="Jumlah"
            maxLength={30} disabled={!!off[p.id]} value={qty[p.id] || ''} onChange={(e) => set('qty', p.id, e.target.value)} />
        </div>
      ))}
      {chosen.length > 0 && (
        <details className="reorder-preview">
          <summary>Lihat isi pesan</summary>
          <pre>{text}</pre>
        </details>
      )}
      {!hasPhone && (
        <p className="pending-note">
          Nomor WhatsApp {supplier.name} belum diisi.{' '}
          <button type="button" className="btn btn-ghost btn-sm" onClick={onEdit}>Isi nomor</button>
        </p>
      )}
      <div className="modal-actions">
        {hasPhone && chosen.length > 0
          ? <a className="btn btn-primary" href={waLink(supplier.phone, text)} target="_blank" rel="noopener noreferrer">Kirim via WhatsApp ({chosen.length} barang)</a>
          : <button type="button" className="btn btn-primary" disabled>Kirim via WhatsApp</button>}
        <button type="button" className="btn btn-ghost" onClick={onClose}>Tutup</button>
      </div>
    </Modal>
  );
}
