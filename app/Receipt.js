'use client';

import { rp, fmtDateTime } from './format.js';
import Modal from './Modal.js';

// sale: { id, items, total, at }   store: { name, description, phone }   paid: number | null
export default function Receipt({ store, sale, paid, onClose }) {
  return (
    <Modal onClose={onClose} label="Struk pembayaran" boxClassName="receipt-print">
      <div style={{ textAlign: 'center', marginBottom: 10 }}>
        <div style={{ fontWeight: 800, fontSize: 19, letterSpacing: '.02em' }}>{store.name}</div>
        {store.description && <div className="line-c">{store.description}</div>}
        {store.address && <div className="line-c">{store.address}</div>}
        {store.phone && <div className="line-c">Kontak: {store.phone}</div>}
      </div>
      <div className="line sm"><span>No. {sale.id}</span><span>{fmtDateTime(sale.at)}</span></div>
      {sale.cashier_name && <div className="line sm"><span>Kasir: {sale.cashier_name}</span><span>{sale.payment}</span></div>}
      <hr />
      {sale.items.map((l, i) => (
        <div key={i}>
          <div className="line"><span>{l.name}</span><span>{rp(l.price * l.qty)}</span></div>
          <div className="line sm"><span>{l.qty} {l.unit} × {rp(l.price)}</span><span /></div>
          {l.contents && l.contents.map((c, k) => (
            <div className="line sm" key={k}><span>&nbsp;&nbsp;• {c.qty * l.qty} {c.unit} {c.name}</span><span /></div>
          ))}
        </div>
      ))}
      <hr />
      <div className="line" style={{ fontWeight: 800, fontSize: 18 }}><span>TOTAL</span><span>{rp(sale.total)}</span></div>
      {paid !== null && paid !== undefined && (
        <>
          <div className="line"><span>Diterima</span><span>{rp(paid)}</span></div>
          <div className="line"><span>Kembalian</span><span>{rp(paid - sale.total)}</span></div>
        </>
      )}
      <div className="line-c" style={{ marginTop: 12 }}>Terima kasih sudah berbelanja!</div>
      <div className="modal-actions no-print">
        <button type="button" className="btn btn-primary" onClick={onClose}>Selesai</button>
        <button type="button" className="btn btn-ghost" onClick={() => window.print()}>Cetak</button>
      </div>
    </Modal>
  );
}
