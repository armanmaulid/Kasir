'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '../api-client.js';
import { waNumber, waLink, orderMessage } from '../../lib/wa.js';

const num = (n) => String(n).replace('.', ',');

// Barang habis / menipis, dikelompokkan per supplier, siap dikirim lewat WhatsApp.
export default function Reorder({ suppliers }) {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState('');
  const [off, setOff] = useState({}); // id barang yang tidak ikut dipesan
  const [qty, setQty] = useState({});

  useEffect(() => {
    Promise.all([api('/api/products'), api('/api/settings')])
      .then(([p, s]) => setData({ products: p.products, store: s.settings }))
      .catch((e) => setFailed(e.message));
  }, []);

  if (failed) return <div className="errbar" role="alert">{failed}</div>;
  if (!data) return null;
  const low = data.products.filter((p) => p.stock <= p.min_stock).sort((a, b) => a.stock - b.stock);
  if (!low.length) {
    return (
      <section className="panel">
        <h2 className="panel-title">Perlu dipesan</h2>
        <p className="panel-sub">Semua stok aman.</p>
      </section>
    );
  }
  const groups = suppliers.map((s) => ({ s, items: low.filter((p) => p.supplier_id === s.id) })).filter((g) => g.items.length);
  const orphans = low.filter((p) => !suppliers.some((s) => s.id === p.supplier_id));
  const left = (p) => (p.stock <= 0 ? 'habis' : `sisa ${num(p.stock)} ${p.unit}`);

  return (
    <section className="panel reorder">
      <h2 className="panel-title">Perlu dipesan</h2>
      <p className="panel-sub">Barang habis atau menipis. Jumlah pesanan boleh dikosongkan.</p>
      {groups.map(({ s, items }) => {
        const chosen = items.filter((p) => !off[p.id]).map((p) => ({ name: p.name, unit: p.unit, qty: qty[p.id] }));
        const text = orderMessage({ store: data.store.name, address: data.store.address, supplier: s.name, contact: s.contact, items: chosen });
        const ready = chosen.length > 0 && waNumber(s.phone);
        return (
          <div className="reorder-group" key={s.id}>
            <h3>{s.name}</h3>
            {items.map((p) => (
              <div className="reorder-row" key={p.id}>
                <label>
                  <input type="checkbox" checked={!off[p.id]} onChange={(e) => setOff({ ...off, [p.id]: !e.target.checked })} />
                  <span>{p.name}<small className={p.stock <= 0 ? 'out' : ''}>{left(p)}</small></span>
                </label>
                <input className="reorder-qty" aria-label={`Jumlah pesanan ${p.name}`} placeholder="Jumlah"
                  maxLength={30} disabled={!!off[p.id]} value={qty[p.id] || ''} onChange={(e) => setQty({ ...qty, [p.id]: e.target.value })} />
              </div>
            ))}
            {chosen.length > 0 && (
              <details>
                <summary>Lihat isi pesan</summary>
                <pre>{text}</pre>
              </details>
            )}
            {!waNumber(s.phone) && <p className="pending-note">Isi nomor WhatsApp {s.name} dulu: tekan &quot;Ubah&quot; di daftar supplier di bawah.</p>}
            {ready
              ? <a className="btn btn-primary" href={waLink(s.phone, text)} target="_blank" rel="noopener noreferrer">Kirim via WhatsApp ({chosen.length} barang)</a>
              : <button type="button" className="btn btn-primary" disabled>Kirim via WhatsApp</button>}
          </div>
        );
      })}
      {orphans.length > 0 && (
        <div className="reorder-group">
          <h3>Belum punya supplier</h3>
          {orphans.map((p) => (
            <div className="row-line" key={p.id}><span>{p.name}</span><span className="right">{left(p)}</span></div>
          ))}
          <p className="pending-note">Pilih suppliernya di <Link href="/produk">Produk &amp; paket</Link> (tekan Edit pada barang) supaya bisa dipesan dari sini.</p>
        </div>
      )}
    </section>
  );
}
