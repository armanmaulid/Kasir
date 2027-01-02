'use client';

import Link from 'next/link';
import { useLayoutEffect, useState } from 'react';
import Logo from './Logo.js';
import Icon from './Icons.js';
import ResizeHandle from './ResizeHandle.js';
import { useStaff } from './StaffShell.js';
import { NAV, MANAGE } from './nav.js';
import { useLowStock, useLowStockWatcher } from '@/client/low-stock.js';
import { useNewOrders, useNewOrdersWatcher } from '@/client/new-orders.js';
import { PANELS, applySize, saveSize, restoreSizes } from '@/client/panel-size.js';

function NavBadge({ count, urgent, label }) {
  if (!count) return null;
  return (
    <>
      <span className={'nav-badge' + (urgent ? ' out' : '')} aria-hidden="true">{count > 99 ? '99+' : count}</span>
      <span className="sr-only">, {count} {label}</span>
    </>
  );
}

function SideLink({ item, active, className = '', iconSize, children }) {
  return (
    <Link href={item.href} aria-current={active ? 'page' : undefined} title={item.label}
      className={'side-link' + className + (active ? ' active' : '')}>
      <Icon name={item.icon} size={iconSize} /> <span className="side-label">{item.label}</span>
      {children}
    </Link>
  );
}

export default function AppShell({ page, children }) {
  const { user, store, signOut } = useStaff();
  const isAdmin = user.role === 'admin';
  // Layar kasir menghitung sendiri dari daftar barangnya.
  useLowStockWatcher(isAdmin && page.key !== 'kasir', page.key);
  const stored = useLowStock();
  const low = isAdmin ? stored : null;
  useNewOrdersWatcher(page.key !== 'kasir' && page.key !== 'pesanan', page.key);
  const orders = useNewOrders();
  const orderBadge = <NavBadge count={orders} urgent label="pesanan menunggu" />;
  const stockBadge = <NavBadge count={low ? low.habis + low.menipis : 0} urgent={low?.habis > 0} label="barang perlu dipesan" />;

  const active = page.key;
  const inManage = active === 'kelola' || MANAGE.some((n) => n.key === active);
  const title = page.label || (isAdmin ? 'Kelola toko' : 'Lainnya');
  const subtitle = page.admin && !isAdmin ? 'Khusus admin' : page.subtitle;

  const [mini, setMini] = useState(false);
  useLayoutEffect(() => {
    restoreSizes();
    const root = document.documentElement;
    const read = () => setMini(root.hasAttribute('data-side-mini'));
    read();
    const watch = new MutationObserver(read);
    watch.observe(root, { attributes: true, attributeFilter: ['data-side-mini'] });
    return () => watch.disconnect();
  }, []);
  function toggleSide() {
    const next = mini ? null : PANELS.side.mini;
    applySize('side', next);
    saveSize('side', next);
  }

  return (
    <div className={'app-shell' + (page.bare ? ' bare' : '')}>
      <aside className="sidebar" data-panel="side">
        <div className="side-brand">
          <Logo size={34} />
          <div className="side-name">{store.name}</div>
          <button type="button" className="side-toggle" onClick={toggleSide} aria-pressed={mini}
            aria-label={mini ? 'Lebarkan menu' : 'Ciutkan menu'} title={mini ? 'Lebarkan menu' : 'Ciutkan menu'}>
            <Icon name="sidebar" size={18} />
          </button>
        </div>

        <nav className="side-nav" aria-label="Navigasi utama">
          {NAV.map((n) => (
            <SideLink key={n.key} item={n} active={active === n.key}>
              {n.key === 'pesanan' && orderBadge}
            </SideLink>
          ))}
          {isAdmin && (
            <Link href="/kelola" aria-current={active === 'kelola' ? 'page' : undefined} title="Kelola toko"
              className={'side-link' + (inManage ? ' active' : '')}>
              <Icon name="settings" /> <span className="side-label">Kelola toko</span>
              {!inManage && stockBadge}
            </Link>
          )}
          {isAdmin && inManage && MANAGE.map((n) => (
            <SideLink key={n.key} item={n} active={active === n.key} className=" sub" iconSize={16}>
              {n.key === 'supplier' && stockBadge}
            </SideLink>
          ))}
        </nav>

        <button type="button" className="side-logout" onClick={signOut} title={`Keluar (${user.name})`}>
          <Icon name="logout" /> <span className="side-label">Keluar ({user.name})</span>
        </button>
        <ResizeHandle panel="side" />
      </aside>

      <div className="app-main">
        {!page.bare && (
          <header className="topbar">
            <div className="topbar-mobile-brand">
              <Logo size={34} />
              <div className="topbar-mobile-text">
                <h1 className="topbar-store">{title}</h1>
                <small>{user.name} · {store.name}</small>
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
          <Link key={n.key} href={n.href} aria-current={active === n.key ? 'page' : undefined} className={active === n.key ? 'active' : ''}>
            <Icon name={n.icon} size={22} />{n.short}
            {n.key === 'pesanan' && orderBadge}
          </Link>
        ))}
        <Link href="/kelola" aria-current={active === 'kelola' ? 'page' : undefined} className={inManage ? 'active' : ''}>
          <Icon name="more" size={22} />Lainnya
          {stockBadge}
        </Link>
      </nav>
    </div>
  );
}
