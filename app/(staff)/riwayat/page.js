'use client';

import { useEffect, useState } from 'react';
import { api } from '@/client/api.js';
import { useApi } from '@/client/hooks.js';
import { useStaff } from '@/components/StaffShell.js';
import Icon from '@/components/Icons.js';
import Receipt from '@/components/Receipt.js';
import SaleLines from '@/components/SaleLines.js';
import ConfirmDialog from '@/components/ConfirmDialog.js';
import EmptyState from '@/components/EmptyState.js';
import LowStockAlert from '@/components/LowStockAlert.js';
import { useLowStock } from '@/client/low-stock.js';
import { rp, fmtTime, periodLabel } from '@/lib/format.js';
import TodaySummary from './TodaySummary.js';

const TABS = [
  { key: 'day', label: 'Harian', hint: '31 hari terakhir yang ada transaksinya' },
  { key: 'week', label: 'Mingguan', hint: '26 minggu terakhir (mulai hari Senin)' },
  { key: 'month', label: 'Bulanan', hint: '24 bulan terakhir' },
  { key: 'year', label: 'Tahunan', hint: '10 tahun terakhir' }
];

const NO_TXS = { list: [], truncated: false, loading: false };

function Stat({ tone, icon, label, value }) {
  return (
    <div className="stat">
      <div className={`stat-icon tone-${tone}`}><Icon name={icon} size={20} /></div>
      <div>
        <div className="label">{label}</div>
        <div className="amount">{value}</div>
      </div>
    </div>
  );
}

export default function RiwayatPage() {
  const { user, store, refreshStore } = useStaff();
  const isAdmin = user.role === 'admin';
  const low = useLowStock();
  const [period, setPeriod] = useState('day');
  const report = useApi('/api/reports?period=' + period);
  const [actionError, setActionError] = useState('');
  const [open, setOpen] = useState(null); // start tanggal periode yang dibuka
  const [txs, setTxs] = useState(NO_TXS);
  const [openSale, setOpenSale] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [voiding, setVoiding] = useState(null);
  const [version, setVersion] = useState(0);

  useEffect(() => { refreshStore(); }, [refreshStore]); // untuk kepala struk

  function choose(key) {
    setActionError('');
    setPeriod(key);
    setOpen(null);
  }

  async function toggle(row) {
    setActionError('');
    if (open === row.start) { setOpen(null); return; }
    setOpen(row.start);
    setOpenSale(null);
    setTxs({ ...NO_TXS, loading: true });
    try {
      const r = await api(`/api/sales/list?from=${row.start}&to=${row.end}`);
      setTxs({ list: r.sales, truncated: r.truncated, loading: false });
    } catch (e) {
      if (!e.authRequired) setActionError(e.message);
      setTxs(NO_TXS);
    }
  }

  async function voidSale() {
    try {
      await api(`/api/sales/${voiding}`, { method: 'DELETE' });
      setOpen(null);
      await report.reload();
      setVersion((v) => v + 1);
      setActionError('');
    } catch (e) {
      if (!e.authRequired) setActionError(e.message);
    }
    setVoiding(null);
  }

  const rows = report.data?.rows || [];
  const sum = rows.reduce((s, r) => ({ count: s.count + r.count, total: s.total + r.total }), { count: 0, total: 0 });
  const tab = TABS.find((t) => t.key === period);
  const error = actionError || report.error;

  return (
    <>
      {error && <div className="errbar" role="alert">{error}</div>}

      <main className="page page-narrow">
        <div className="history-head">
          <div>
            <h2 className="page-title">Laporan Penjualan</h2>
            <p className="page-subtitle">Pantau omzet dan transaksi toko dari waktu ke waktu.</p>
          </div>
          <div className="segmented" role="tablist" aria-label="Periode laporan">
            {TABS.map((t) => (
              <button key={t.key} role="tab" aria-selected={period === t.key}
                className={'seg-btn' + (period === t.key ? ' active' : '')}
                onClick={() => choose(t.key)}>{t.label}</button>
            ))}
          </div>
        </div>

        {isAdmin && <LowStockAlert low={low} />}

        <p className="history-hint">Ringkasan {tab.hint}:</p>
        <div className="stats">
          <Stat tone="emerald" icon="wallet" label="Total Omzet" value={rp(sum.total)} />
          <Stat tone="amber" icon="receipt" label="Transaksi" value={sum.count} />
          <Stat tone="sky" icon="chart" label="Rata-rata / transaksi" value={rp(sum.count ? sum.total / sum.count : 0)} />
        </div>

        {isAdmin && <TodaySummary key={version} />}

        <section className="panel history-panel">
          {report.loading && <EmptyState icon="receipt" title="Memuat laporan...">Mengambil data penjualan dari server.</EmptyState>}
          {!report.loading && !rows.length && (
            <EmptyState icon="receipt" title="Belum ada penjualan">Transaksi yang selesai akan muncul di sini.</EmptyState>
          )}

          {rows.map((row) => {
            const isOpen = open === row.start;
            return (
              <div className={'period' + (isOpen ? ' open' : '')} key={row.start}>
                <button type="button" className={'period-head' + (isOpen ? ' open' : '')} onClick={() => toggle(row)} aria-expanded={isOpen}>
                  <span className="p-label">{periodLabel(period, row.start, row.end)}</span>
                  <span className="p-count">{row.count} transaksi</span>
                  <span className="p-total">{rp(row.total)}</span>
                  <span className="p-chevron" aria-hidden="true"><Icon name="chevron" size={18} /></span>
                </button>
                {isOpen && (
                  <div className="tx-list">
                    {txs.loading && <div className="tx-loading">Memuat transaksi...</div>}
                    {txs.list.map((s) => {
                      const isSaleOpen = openSale === s.id;
                      const dayPrefix = period === 'day' ? '' : s.at.slice(8, 10) + '/' + s.at.slice(5, 7) + ' ';
                      return (
                        <div className="tx" key={s.id}>
                          <button type="button" className="tx-head" onClick={() => setOpenSale(isSaleOpen ? null : s.id)} aria-expanded={isSaleOpen}>
                            <span className="tx-id">No. {s.id}</span>
                            <span className="tx-time">{dayPrefix}{fmtTime(s.at)}</span>
                            <span className="tx-total">{rp(s.total)}</span>
                            <span className="p-chevron" aria-hidden="true"><Icon name="chevron" size={16} /></span>
                          </button>
                          {isSaleOpen && (
                            <div className="tx-body">
                              {s.cashier_name && <div className="hint">Kasir: {s.cashier_name} · {s.payment}</div>}
                              <SaleLines items={s.items} className="line" />
                              <button type="button" className="btn btn-ghost btn-sm tx-receipt"
                                onClick={() => setReceipt({ store, sale: s, paid: s.paid })}>
                                <Icon name="receipt" size={15} /> Lihat struk
                              </button>
                              {isAdmin && s.can_void && (
                                <button type="button" className="btn-text danger" onClick={() => setVoiding(s.id)}>Batalkan transaksi</button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                    {txs.truncated && <div className="hint">Menampilkan 500 transaksi terbaru pada periode ini.</div>}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      </main>

      {voiding && <ConfirmDialog title="Batalkan Transaksi" message={`Batalkan transaksi No. ${voiding}? Stok barang dikembalikan.`}
        confirmLabel="Batalkan transaksi" danger onConfirm={voidSale} onClose={() => setVoiding(null)} />}
      {receipt && <Receipt {...receipt} onClose={() => setReceipt(null)} />}
    </>
  );
}
