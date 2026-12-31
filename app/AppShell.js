'use client';

import Link from 'next/link';
import Logo from './Logo.js';
import Icon from './Icons.js';
import useMe from './useMe.js';
import useLowStock from './low-stock.js';

const NAV = [
  { key: 'kasir', href: '/', icon: 'store', label: 'Kasir', short: 'Kasir' },
  { key: 'pesanan', href: '/pesanan', icon: 'receipt', label: 'Pesanan online', short: 'Pesanan' },
  { key: 'riwayat', href: '/riwayat', icon: 'chart', label: 'Riwayat', short: 'Riwayat' }
];
export const MANAGE = [
  { key: 'produk', href: '/produk', icon: 'box', label: 'Produk & paket', hint: 'Harga, stok, foto, dan paket' },
  { key: 'supplier', href: '/supplier', icon: 'truck', label: 'Supplier', hint: 'Kontak pemasok dan pesan stok' },
  { key: 'pengguna', href: '/pengguna', icon: 'users', label: 'Pengguna', hint: 'Akun admin dan kasir' }
];

function NavBadge({ low }) {
  const total = low ? low.habis + low.menipis : 0;
  if (!total) return null;
  return (
    <>
      <span className={'nav-badge' + (low.habis ? ' out' : '')} aria-hidden="true">{total > 99 ? '99+' : total}</span>
      <span className="sr-only">, {total} barang perlu dipesan</span>
    </>
  );
}

// bare = halaman kasir, tanpa bilah judul.
// low = jumlah stok habis/menipis kalau halaman sudah tahu sendiri; kalau tidak, ditanyakan di sini.
export default function AppShell({ store, active = 'kasir', subtitle = '', bare = false, onLogout, low: given, children }) {
  const me = useMe();
  const isAdmin = me?.role === 'admin';
  const fetched = useLowStock(isAdmin && given === undefined);
  const low = given === undefined ? fetched : given;
  const inManage = active === 'kelola' || MANAGE.some((n) => n.key === active);
  const title = [...NAV, ...MANAGE].find((n) => n.key === active)?.label || (isAdmin ? 'Kelola toko' : 'Lainnya');
  const current = (key) => (active === key ? 'page' : undefined);

  return (
    <div className={'app-shell' + (bare ? ' bare' : '')}>
      <aside className="sidebar">
        <div className="side-brand">
          <Logo size={38} />
          <div className="side-name">{store.name}</div>
        </div>

        <nav className="side-nav" aria-label="Navigasi utama">
          {NAV.map((n) => (
            <Link key={n.key} href={n.href} aria-current={current(n.key)} className={'side-link' + (active === n.key ? ' active' : '')}>
              <Icon name={n.icon} /> <span>{n.label}</span>
            </Link>
          ))}
          {isAdmin && (
            <Link href="/kelola" aria-current={current('kelola')} className={'side-link' + (inManage ? ' active' : '')}>
              <Icon name="settings" /> <span>Kelola toko</span>
              {!inManage && <NavBadge low={low} />}
            </Link>
          )}
          {isAdmin && inManage && MANAGE.map((n) => (
            <Link key={n.key} href={n.href} aria-current={current(n.key)} className={'side-link sub' + (active === n.key ? ' active' : '')}>
              <Icon name={n.icon} size={16} /> <span>{n.label}</span>
              {n.key === 'supplier' && <NavBadge low={low} />}
            </Link>
          ))}
        </nav>

        {onLogout && (
          <button type="button" className="side-logout" onClick={onLogout}>
            <Icon name="logout" /> <span>Keluar{me ? ` (${me.name})` : ''}</span>
          </button>
        )}
      </aside>

      <div className="app-main">
        {!bare && (
          <header className="topbar">
            <div className="topbar-mobile-brand">
              <Logo size={34} />
              <div className="topbar-mobile-text">
                <h1 className="topbar-store">{title}</h1>
                <small>{me ? `${me.name} · ${store.name}` : store.name}</small>
              </div>
            </div>
            <div className="topbar-heading">
              <h1>{title}</h1>
              {subtitle && <p><Icon name="calendar" size={14} /> {subtitle}</p>}
            </div>
          </header>
        )}
        {children}
      </div>

      <nav className="botnav" aria-label="Menu utama">
        {NAV.map((n) => (
          <Link key={n.key} href={n.href} aria-current={current(n.key)} className={active === n.key ? 'active' : ''}>
            <Icon name={n.icon} size={22} />{n.short}
          </Link>
        ))}
        <Link href="/kelola" aria-current={current('kelola')} className={inManage ? 'active' : ''}>
          <Icon name="more" size={22} />Lainnya
          <NavBadge low={low} />
        </Link>
      </nav>
    </div>
  );
}
