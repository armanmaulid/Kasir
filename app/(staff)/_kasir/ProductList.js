'use client';

// Daftar barang di layar kasir. Di-memo: mengetik uang diterima tidak menggambar ulang daftar,
// dan tiap kartu hanya digambar ulang kalau barang atau jumlahnya berubah.
import Link from 'next/link';
import { memo, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { api } from '@/client/api.js';
import { useSort, useStable } from '@/client/hooks.js';
import { rp, fmtQty } from '@/lib/format.js';
import { sortEntries } from '@/lib/sort.js';
import Icon from '@/components/Icons.js';
import SearchBox from '@/components/SearchBox.js';
import SortSelect from '@/components/SortSelect.js';
import Thumb from '@/components/Thumb.js';

const FILTERS = [['semua', 'Semua'], ['terlaris', 'Terlaris'], ['paket', 'Paket'], ['menipis', 'Menipis']];

// Sinkron membuat objek barang baru walau isinya sama, jadi yang dibandingkan isinya.
const sameTile = (a, b) => a.qty === b.qty && a.onStep === b.onStep && a.onTap === b.onTap && a.onPress === b.onPress
  && Object.keys(b.item).every((k) => a.item[k] === b.item[k]);

const Tile = memo(function Tile({ item, qty, onStep, onTap, onPress }) {
  const out = item.max <= 0;
  const bundle = item.type === 'bundle';
  return (
    <article className={'tile' + (qty ? ' in-cart' : '') + (out ? ' is-out' : '')} onMouseDown={onPress} onClick={(e) => onTap(e, item)}>
      <Thumb name={item.name} image={item.image} bundle={bundle} />
      <div className="tile-text">
        <div className="tile-name">{item.name}{bundle && <span className="badge">PAKET</span>}</div>
        <div className="tile-meta">
          <strong>{rp(item.price)}{item.unit !== 'pcs' && !bundle ? ` / ${item.unit}` : ''}</strong>
          {' · '}
          <span className={out ? 'is-empty' : item.low ? 'is-low' : ''}>
            {out ? 'habis' : item.low ? `menipis: ${fmtQty(item.max)}` : `stok ${fmtQty(item.max)}`}
          </span>
        </div>
        {item.contents && <div className="tile-contents">{item.contents}</div>}
      </div>
      <div className="tile-ctrl">
        {qty > 0 && (
          <>
            <button type="button" className="step less" aria-label={`Kurangi ${item.name}`} onClick={() => onStep(item.key, -1)}>
              <Icon name="minus" size={18} strokeWidth={2.4} />
            </button>
            <span className="tile-qty">{fmtQty(qty)}</span>
          </>
        )}
        <button type="button" className="step add add-btn" aria-label={`Tambah ${item.name}`} disabled={out}
          onClick={() => onStep(item.key, 1)}>
          <Icon name="plus" size={18} strokeWidth={2.4} />
        </button>
      </div>
    </article>
  );
}, sameTile);

function emptyText(query, filter, isAdmin) {
  if (query) return ['Barang tidak ditemukan', 'Coba kata kunci lain.'];
  if (filter === 'paket') return ['Belum ada paket', 'Paket dibuat di Kelola toko, Produk & paket.'];
  if (filter === 'menipis') return ['Stok aman', 'Tidak ada barang yang menipis.'];
  if (filter === 'terlaris') return ['Belum ada data terlaris', 'Terisi setelah ada penjualan dalam 30 hari.'];
  return ['Belum ada barang', isAdmin ? 'Tambahkan di Kelola toko, Produk & paket.' : 'Minta admin menambahkan barang.'];
}

const matches = (item, query) => item.name.toLowerCase().includes(query) || (!!query && item.barcode === query);

export default memo(function ProductList({ entries, cart, onStep, onAdd, today, lowCount, isAdmin, notice, notify, searchRef, keepKeyboard }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('semua');
  const [topIds, setTopIds] = useState([]);
  const [sort, setSort] = useSort('kasir-urutan');
  // Huruf yang diketik langsung muncul; daftar menyusul tanpa menahan keyboard.
  const query = useDeferredValue(search).trim().toLowerCase();

  useEffect(() => {
    if (filter === 'terlaris') api('/api/sales/top').then((r) => setTopIds(r.ids)).catch((e) => { if (!e.authRequired) notify(e.message); });
  }, [filter, today.count, notify]);

  // Di komputer, kursor langsung ada di kotak cari.
  useEffect(() => {
    if (window.matchMedia('(min-width: 901px)').matches) searchRef.current?.focus();
  }, [searchRef]);

  // Saat mencari, semua barang dan paket ikut dicari, apa pun filternya.
  // Terlaris memakai urutan penjualan; yang lain mengikuti pilihan urutan.
  const ranked = filter === 'terlaris' && !query;
  const matched = useMemo(() => {
    const { products, bundles, byKey } = entries;
    if (query || filter === 'semua') {
      return [...products.filter((p) => matches(p, query)), ...bundles.filter((b) => b.name.toLowerCase().includes(query))];
    }
    if (filter === 'paket') return bundles;
    if (filter === 'menipis') return products.filter((p) => p.low);
    return topIds.map((id) => byKey['p:' + id]).filter(Boolean);
  }, [entries, query, filter, topIds]);
  const tiles = useMemo(() => (ranked ? matched : sortEntries(matched, sort)), [matched, ranked, sort]);

  // Scanner barcode mengetik kode lalu Enter
  function onScan(e) {
    const q = search.trim().toLowerCase();
    if (e.key !== 'Enter' || !q) return;
    const found = entries.products.filter((p) => matches(p, q));
    const item = entries.products.find((p) => p.barcode === q) || (found.length === 1 && found[0]);
    if (!item) return;
    onAdd(item);
    setSearch('');
  }

  // Seluruh baris barang bisa disentuh untuk menambah, bukan hanya tombol +.
  const onTap = useStable((e, item) => {
    if (!e.target.closest('button')) {
      if (item.max <= 0) return;
      onStep(item.key, 1);
    }
    if (search && document.activeElement === searchRef.current) searchRef.current.select(); // siap mengetik barang berikutnya
  });

  const [emptyTitle, emptyHint] = emptyText(query, filter, isAdmin);
  return (
    <>
      <div className="pos-top">
        {notice && <div className="errbar" role="alert">{notice}</div>}
        <div className="search-row">
          <SearchBox inputRef={searchRef} value={search} onChange={setSearch} onKeyDown={onScan}
            placeholder="Cari nama barang" aria-label="Cari barang atau paket"
            onClear={() => { setSearch(''); searchRef.current?.focus(); }} clearProps={{ onMouseDown: keepKeyboard }} />
          {!ranked && <SortSelect value={sort} onChange={setSort} />}
        </div>
        <div className="filters">
          {FILTERS.map(([key, label]) => (
            <button type="button" key={key} className="fchip" aria-pressed={filter === key} onMouseDown={keepKeyboard}
              onClick={() => { setFilter(key); setSearch(''); }}>
              {label}{key === 'menipis' && lowCount > 0 && <span className="chip-count">{lowCount}</span>}
            </button>
          ))}
          <Link className="today-link" href="/riwayat">Hari ini: {today.count} transaksi · {rp(today.total)}</Link>
        </div>
      </div>

      {!tiles.length ? (
        <div className="empty-state tiles-empty">
          <div className="empty-icon"><Icon name="box" size={26} /></div>
          <div><strong>{emptyTitle}</strong><p>{emptyHint}</p></div>
        </div>
      ) : (
        <div className="tiles">
          {tiles.map((item) => (
            <Tile key={item.key} item={item} qty={cart[item.key] || 0} onStep={onStep} onTap={onTap} onPress={keepKeyboard} />
          ))}
        </div>
      )}
    </>
  );
});
