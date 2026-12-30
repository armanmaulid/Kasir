'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '../api-client.js';
import { rp } from '../format.js';

export default function TodaySummary() {
  const [data, setData] = useState(null);
  useEffect(() => { api('/api/summary').then(setData).catch(() => {}); }, []);
  if (!data) return null;
  const profit = data.cashiers.reduce((s, c) => s + c.profit, 0);
  return (
    <div className="two-col">
      <section className="panel">
        <h2 className="panel-title">Hari ini per kasir</h2>
        <p className="panel-sub">Laba kotor: {rp(profit)} (sesuai harga beli yang diisi)</p>
        {!data.cashiers.length && <p className="hint">Belum ada penjualan.</p>}
        {data.cashiers.map((c, i) => (
          <div className="row-line" key={i}>
            <span>{c.name || 'Tanpa nama'}<small>{c.count} transaksi</small></span>
            <span className="right">Tunai {rp(c.cash)}<small>Transfer {rp(c.transfer)}</small></span>
          </div>
        ))}
      </section>
      <section className="panel">
        <h2 className="panel-title">Stok menipis</h2>
        {!data.low.length && <p className="hint">Semua stok aman.</p>}
        {data.low.length > 0 && <Link className="reorder-link" href="/supplier"><strong>Pesan ke supplier →</strong></Link>}
        {data.low.map((p) => (
          <div className="row-line" key={p.id}>
            <span>{p.name}<small>sisa {p.stock} {p.unit}</small></span>
            <span className="right">{p.supplier}{p.phone && <small><a href={'tel:' + p.phone}>{p.phone}</a></small>}</span>
          </div>
        ))}
      </section>
    </div>
  );
}
