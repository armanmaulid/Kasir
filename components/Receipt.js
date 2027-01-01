'use client';

import { useEffect, useState } from 'react';
import { rp, fmtQty, fmtDateTime } from '@/lib/format.js';
import { PAPERS, receiptLines, receiptMetrics, receiptPdf } from '@/lib/receipt-pdf.js';
import Modal from './Modal.js';

const WIDTH_KEY = 'struk-lebar';

// sale: { id, items, total, at }   store: { name, description, phone }   paid: number | null
export default function Receipt({ store, sale, paid, onClose }) {
  const [paper, setPaper] = useState(58);
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem(WIDTH_KEY));
      if (PAPERS[saved]) setPaper(saved);
    } catch {}
    try {
      const probe = new File([''], 'struk.pdf', { type: 'application/pdf' });
      setCanShare(!!navigator.canShare?.({ files: [probe] }));
    } catch {}
  }, []);

  function choosePaper(mm) {
    setPaper(mm);
    try { localStorage.setItem(WIDTH_KEY, String(mm)); } catch {}
  }

  const data = { store, sale, paid };
  const lines = receiptLines(data, paper);
  const size = receiptMetrics(lines, paper);
  const pdfFile = () => new File([receiptPdf(data, paper)], `Struk-${sale.id}.pdf`, { type: 'application/pdf' });

  function savePdf() {
    const file = pdfFile();
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async function share() {
    try {
      await navigator.share({ files: [pdfFile()], title: `Struk ${store.name}` });
    } catch (e) {
      if (e?.name !== 'AbortError') savePdf();
    }
  }

  return (
    <Modal onClose={onClose} label="Struk pembayaran" boxClassName="receipt-print">
      <div className="no-print">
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
            <div className="line sm"><span>{fmtQty(l.qty)} {l.unit} × {rp(l.price)}</span><span /></div>
            {l.contents && l.contents.map((c, k) => (
              <div className="line sm" key={k}><span>&nbsp;&nbsp;• {fmtQty(c.qty * l.qty)} {c.unit} {c.name}</span><span /></div>
            ))}
          </div>
        ))}
        <hr />
        <div className="line sm"><span>Jumlah</span><span>{sale.items.length} jenis barang</span></div>
        <div className="line" style={{ fontWeight: 800, fontSize: 18 }}><span>TOTAL</span><span>{rp(sale.total)}</span></div>
        {paid !== null && paid !== undefined && (
          <>
            <div className="line"><span>Diterima</span><span>{rp(paid)}</span></div>
            <div className="line"><span>Kembalian</span><span>{rp(paid - sale.total)}</span></div>
          </>
        )}
        <div className="line-c" style={{ marginTop: 12 }}>Terima kasih sudah berbelanja!</div>
      </div>

      {/* Versi cetak: kertas selebar struk, tingginya mengikuti isi. */}
      <style>{`@page { size: ${size.width}mm ${size.height}mm; margin: 0; }`}</style>
      <div
        className="receipt-paper"
        aria-hidden="true"
        style={{ width: `${size.width}mm`, padding: `${size.top}mm ${size.margin}mm 0`, fontSize: `${size.font}mm` }}
      >
        {lines.map((l, i) => (
          <div
            key={i}
            style={{ fontWeight: l.bold ? 700 : 400, fontSize: l.big ? `${size.font * size.big}mm` : undefined, height: `${size.leading * (l.big ? size.big : 1)}mm` }}
          >
            {l.text}
          </div>
        ))}
      </div>

      <div className="modal-actions receipt-actions no-print">
        <button type="button" className="btn btn-primary receipt-done" onClick={onClose}>Selesai</button>
        <button type="button" className="btn btn-secondary" onClick={savePdf}>Simpan PDF</button>
        {canShare && <button type="button" className="btn btn-secondary" onClick={share}>Bagikan</button>}
        <button type="button" className="btn btn-ghost" onClick={() => window.print()}>Cetak</button>
        <div className="paper-choice" role="group" aria-label="Lebar kertas struk">
          <span>Kertas</span>
          {Object.keys(PAPERS).map(Number).map((mm) => (
            <button type="button" key={mm} aria-pressed={paper === mm} onClick={() => choosePaper(mm)}>{mm} mm</button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
