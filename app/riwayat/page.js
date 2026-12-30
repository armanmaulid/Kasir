'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, logout, memory } from '../api-client.js';
import AppShell from '../AppShell.js';
import LoginScreen from '../LoginScreen.js';
import Icon from '../Icons.js';
import Receipt from '../Receipt.js';
import ConfirmDialog from '../ConfirmDialog.js';
import TodaySummary from './TodaySummary.js';
import useMe from '../useMe.js';
import { clearCart } from '../cart-store.js';
import { rp, fmtTime, periodLabel } from '../format.js';

const TABS = [
  { key: 'day', label: 'Harian', hint: '31 hari terakhir yang memiliki transaksi' },
  { key: 'week', label: 'Mingguan', hint: '26 minggu terakhir (mulai hari Senin)' },
  { key: 'month', label: 'Bulanan', hint: '24 bulan terakhir' },
  { key: 'year', label: 'Tahunan', hint: '10 tahun terakhir' }
];

export default function Riwayat() {
  const [period, setPeriod] = useState('day');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [locked, setLocked] = useState(false);
  const [open, setOpen] = useState(null); // start tanggal periode yang dibuka
  const [txs, setTxs] = useState({ list: [], truncated: false, loading: false });
  const [openSale, setOpenSale] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [voiding, setVoiding] = useState(null);
  const [version, setVersion] = useState(0);
  const me = useMe(locked);
  const isAdmin = me?.role === 'admin';
  const [store, setStore] = useState(() => memory.store || { name: 'MULIA STORE', description: '', phone: '' });

  const loadReport = useCallback(async (p) => {
    setLoading(true);
    setOpen(null);
    try {
      const r = await api('/api/reports?period=' + p);
      setRows(r.rows);
      setError('');
    } catch (e) {
      if (e.authRequired) { setLocked(true); setError(''); }
      else setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const onLock = () => setLocked(true);
    window.addEventListener('kasir:locked', onLock);
    return () => window.removeEventListener('kasir:locked', onLock);
  }, []);
  useEffect(() => { if (!locked) loadReport(period); }, [period, loadReport, locked]);
  useEffect(() => { if (!locked) api('/api/settings').then((r) => { memory.store = r.settings; setStore(r.settings); }).catch(() => {}); }, [locked]);
  useEffect(() => { document.title = 'Riwayat & Rekap - ' + store.name; }, [store.name]);

  async function handleLogout() {
    clearCart(me?.id);
    await logout();
    setRows([]);
    setTxs({ list: [], truncated: false, loading: false });
    setOpen(null);
    setOpenSale(null);
    setReceipt(null);
    setError('');
    setLocked(true);
  }

  async function toggle(row) {
    if (open === row.start) { setOpen(null); return; }
    setOpen(row.start);
    setOpenSale(null);
    setTxs({ list: [], truncated: false, loading: true });
    try {
      const r = await api(`/api/sales/list?from=${row.start}&to=${row.end}`);
      setTxs({ list: r.sales, truncated: r.truncated, loading: false });
    } catch (e) {
      if (e.authRequired) { setLocked(true); setError(''); }
      else setError(e.message);
      setTxs({ list: [], truncated: false, loading: false });
    }
  }

  async function voidSale() {
    try {
      await api(`/api/sales/${voiding}`, { method: 'DELETE' });
      await loadReport(period);
      setVersion((v) => v + 1);
      setError('');
    } catch (e) {
      if (!e.authRequired) setError(e.message);
    }
    setVoiding(null);
  }

  const sum = rows.reduce((s, r) => ({ count: s.count + r.count, total: s.total + r.total }), { count: 0, total: 0 });
  const tab = TABS.find((t) => t.key === period);

  if (locked) {
    return <LoginScreen storeName={store.name} onUnlocked={() => { setLocked(false); }} />;
  }

  return (
    <AppShell store={store} active="riwayat" subtitle="Ringkasan penjualan toko" onLogout={handleLogout}>
      {error && <div className="errbar" role="alert">{error}</div>}

      <main className="page page-history">
        <div className="history-head">
          <div>
            <h2 className="page-title">Laporan Penjualan</h2>
            <p className="page-subtitle">Pantau omzet dan transaksi toko dari waktu ke waktu.</p>
          </div>
          <div className="segmented" role="tablist" aria-label="Periode laporan">
            {TABS.map((t) => (
              <button key={t.key} role="tab" aria-selected={period === t.key}
                className={'seg-btn' + (period === t.key ? ' active' : '')}
                onClick={() => setPeriod(t.key)}>{t.label}</button>
            ))}
          </div>
        </div>

        {isAdmin && <TodaySummary key={version} />}

        <div className="stats">
          <div className="stat">
            <div className="stat-icon tone-emerald"><Icon name="wallet" size={20} /></div>
            <div>
              <div className="label">Total Omzet</div>
              <div className="amount">{rp(sum.total)}</div>
            </div>
          </div>
          <div className="stat">
            <div className="stat-icon tone-amber"><Icon name="receipt" size={20} /></div>
            <div>
              <div className="label">Transaksi</div>
              <div className="amount">{sum.count}</div>
            </div>
          </div>
          <div className="stat">
            <div className="stat-icon tone-sky"><Icon name="chart" size={20} /></div>
            <div>
              <div className="label">Rata-rata / transaksi</div>
              <div className="amount">{rp(sum.count ? sum.total / sum.count : 0)}</div>
            </div>
          </div>
        </div>
        <p className="history-hint">Menampilkan data {tab.hint}.</p>

        <section className="panel history-panel">
          {loading && <div className="empty-state"><div className="empty-icon"><Icon name="receipt" size={24} /></div><div><strong>Memuat laporan...</strong><p>Mengambil data penjualan dari server.</p></div></div>}
          {!loading && !rows.length && (
            <div className="empty-state">
              <div className="empty-icon"><Icon name="receipt" size={26} /></div>
              <div><strong>Belum ada penjualan</strong><p>Transaksi yang selesai akan muncul di sini.</p></div>
            </div>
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
                              {s.items.map((l, i) => (
                                <div className="line" key={i}>
                                  <span>{l.qty} {l.unit} {l.name}</span><span>{rp(l.price * l.qty)}</span>
                                </div>
                              ))}
                              <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 10 }}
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
      {receipt && <Receipt store={receipt.store} sale={receipt.sale} paid={receipt.paid} onClose={() => setReceipt(null)} />}
    </AppShell>
  );
}
