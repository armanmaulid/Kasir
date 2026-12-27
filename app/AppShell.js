'use client';

import Logo from './Logo.js';
import Icon from './Icons.js';
import useMe from './useMe.js';

const NAV = [
  { key: 'kasir', href: '/', icon: 'store', label: 'Kasir' },
  { key: 'pesanan', href: '/pesanan', icon: 'receipt', label: 'Pesanan Online' },
  { key: 'riwayat', href: '/riwayat', icon: 'chart', label: 'Riwayat & Rekap' },
  { key: 'produk', href: '/produk', icon: 'box', label: 'Produk & Paket', admin: true },
  { key: 'supplier', href: '/supplier', icon: 'truck', label: 'Supplier', admin: true },
  { key: 'pengguna', href: '/pengguna', icon: 'users', label: 'Pengguna', admin: true }
];

export default function AppShell({ store, active = 'kasir', subtitle = '', onSettings, onLogout, children }) {
  const me = useMe();
  const isAdmin = me?.role === 'admin';
  const nav = NAV.filter((n) => !n.admin || isAdmin);
  const settings = isAdmin ? onSettings : null;
  const phoneHref = store.phone ? 'tel:' + store.phone.replace(/[^\d+]/g, '') : '';
  const hasInfo = !!(store.description || store.phone);
  const title = NAV.find((n) => n.key === active)?.label || 'Kasir';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="side-brand">
          <Logo size={42} />
          <div>
            <div className="side-name">{store.name}</div>
            <div className="side-tag">{me ? `${me.name} · ${me.role}` : 'Kasir Toko'}</div>
          </div>
        </div>

        <nav className="side-nav" aria-label="Navigasi utama">
          {nav.map((n) => (
            <a key={n.key} href={n.href} className={'side-link' + (active === n.key ? ' active' : '')}>
              <Icon name={n.icon} /> <span>{n.label}</span>
            </a>
          ))}
          {settings && (
            <button type="button" className="side-link" onClick={settings}>
              <Icon name="settings" /> <span>Info Toko</span>
            </button>
          )}
        </nav>

        <div className="side-foot">
          {hasInfo && (
            <div className="side-info">
              {store.description && <p>{store.description}</p>}
              {store.phone && (
                <a href={phoneHref}><Icon name="phone" size={14} /> {store.phone}</a>
              )}
            </div>
          )}
          {onLogout && (
            <button type="button" className="side-logout" onClick={onLogout}>
              <Icon name="logout" /> <span>Keluar</span>
            </button>
          )}
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-mobile-brand">
            <Logo size={34} />
            <div className="topbar-mobile-text">
              <div className="topbar-store">{store.name}</div>
              {subtitle && <small>{subtitle}</small>}
            </div>
          </div>
          <div className="topbar-heading">
            <h1>{title}</h1>
            {subtitle && <p><Icon name="calendar" size={14} /> {subtitle}</p>}
          </div>
          <div className="topbar-actions">
            {nav.filter((n) => n.key !== active).map((n) => (
              <a key={n.key} className="topbar-icon" href={n.href} aria-label={n.label} title={n.label}>
                <Icon name={n.icon} />
              </a>
            ))}
            {settings && (
              <button type="button" className="topbar-icon" onClick={settings} aria-label="Info Toko" title="Info Toko">
                <Icon name="settings" />
              </button>
            )}
            {onLogout && (
              <button type="button" className="topbar-icon danger" onClick={onLogout} aria-label="Keluar" title="Keluar">
                <Icon name="logout" />
              </button>
            )}
          </div>
        </header>

        {hasInfo && (
          <div className="store-strip">
            {store.description && <span>{store.description}</span>}
            {store.phone && <a href={phoneHref}><Icon name="phone" size={14} /> {store.phone}</a>}
          </div>
        )}

        {children}
      </div>
    </div>
  );
}
