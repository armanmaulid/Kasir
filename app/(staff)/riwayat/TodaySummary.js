'use client';

import { useApi } from '@/client/hooks.js';
import { rp } from '@/lib/format.js';

export default function TodaySummary() {
  const { data } = useApi('/api/summary');
  if (!data) return null;
  const profit = data.cashiers.reduce((s, c) => s + c.profit, 0);
  return (
    <section className="panel today-panel">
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
  );
}
