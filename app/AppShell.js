'use client';

import Logo from './Logo.js';
import Icon from './Icons.js';

const TITLES = { kasir: 'Kasir', riwayat: 'Riwayat & Rekap', produk: 'Produk & Paket' };

export default function AppShell({ store, active = 'kasir', subtitle = '', onSettings, onLogout, children }) {
  const phoneHref = store.phone ? 'tel:' + store.phone.replace(/[^\d+]/g, '') : '';
  const hasInfo = !!(store.description || store.phone);
  const title = TITLES[active] || 'Kasir';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="side-brand">
          <Logo size={42} />
          <div>
            <div className="side-name">{store.name}</div>
            <div className="side-tag">Kasir Toko</div>
          </div>
        </div>

        <nav className="side-nav" aria-label="Navigasi utama">
          <a href="/" className={'side-link' + (active === 'kasir' ? ' active' : '')}>
            <Icon name="store" /> <span>Kasir</span>
          </a>
          <a href="/riwayat" className={'side-link' + (active === 'riwayat' ? ' active' : '')}>
            <Icon name="chart" /> <span>Riwayat &amp; Rekap</span>
          </a>
          <a href="/produk" className={'side-link' + (active === 'produk' ? ' active' : '')}>
            <Icon name="box" /> <span>Produk &amp; Paket</span>
          </a>
          {onSettings && (
            <button type="button" className="side-link" onClick={onSettings}>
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
            {active !== 'kasir' && (
              <a className="topbar-icon" href="/" aria-label="Kasir" title="Kasir">
                <Icon name="store" />
              </a>
            )}
            {active !== 'riwayat' && (
              <a className="topbar-icon" href="/riwayat" aria-label="Riwayat & Rekap" title="Riwayat & Rekap">
                <Icon name="chart" />
              </a>
            )}
            {active !== 'produk' && (
              <a className="topbar-icon" href="/produk" aria-label="Produk & Paket" title="Produk & Paket">
                <Icon name="box" />
              </a>
            )}
            {onSettings && (
              <button type="button" className="topbar-icon" onClick={onSettings} aria-label="Info Toko" title="Info Toko">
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
