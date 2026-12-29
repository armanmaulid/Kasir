'use client';

import { useState } from 'react';
import StaffPage from '../StaffPage.js';
import SettingsModal from '../SettingsModal.js';
import Icon from '../Icons.js';
import { MANAGE } from '../AppShell.js';

// "Kelola toko" untuk admin, "Lainnya" di HP (tempat tombol Keluar).
function Kelola({ me, store, setStore, signOut }) {
  const [editing, setEditing] = useState(false);
  const isAdmin = me.role === 'admin';

  return (
    <>
      <h2 className="page-title">{isAdmin ? 'Kelola toko' : 'Lainnya'}</h2>
      <p className="page-subtitle">{me.name} · {me.role}</p>
      <div className="menu-list">
        {isAdmin && MANAGE.map((n) => (
          <a key={n.key} className="menu-item" href={n.href}>
            <span className="menu-icon"><Icon name={n.icon} size={20} /></span>
            <span className="menu-text"><strong>{n.label}</strong><small>{n.hint}</small></span>
            <Icon name="chevron" size={16} />
          </a>
        ))}
        {isAdmin && (
          <button type="button" className="menu-item" onClick={() => setEditing(true)}>
            <span className="menu-icon"><Icon name="settings" size={20} /></span>
            <span className="menu-text"><strong>Info Toko</strong><small>Nama, alamat, kontak, dan jam buka</small></span>
            <Icon name="chevron" size={16} />
          </button>
        )}
        <button type="button" className="menu-item danger" onClick={async () => { await signOut(); window.location.assign('/'); }}>
          <span className="menu-icon"><Icon name="logout" size={20} /></span>
          <span className="menu-text"><strong>Keluar</strong><small>Keluar dari akun {me.name}</small></span>
        </button>
      </div>
      {editing && (
        <SettingsModal settings={store} onClose={() => setEditing(false)}
          onSaved={(s) => { setStore(s); setEditing(false); }} />
      )}
    </>
  );
}

export default function Page() {
  return <StaffPage active="kelola">{(me, ctx) => <Kelola me={me} {...ctx} />}</StaffPage>;
}
