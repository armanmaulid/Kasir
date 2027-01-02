'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useStaff } from '@/components/StaffShell.js';
import Icon from '@/components/Icons.js';
import LowStockAlert from '@/components/LowStockAlert.js';
import { MANAGE } from '@/components/nav.js';
import { useLowStock } from '@/client/low-stock.js';
import { shareShop } from '@/client/share.js';
import { useToast } from '@/components/Toast.js';
import SettingsModal from './SettingsModal.js';
import ShopOptionsModal from './ShopOptionsModal.js';

// "Kelola toko" untuk admin, "Lainnya" di HP (tempat tombol Keluar).
export default function KelolaPage() {
  const { user, store, setStore, refreshStore, signOut } = useStaff();
  const router = useRouter();
  const [editing, setEditing] = useState(null); // 'info' atau 'online'
  const [error, setError] = useState('');
  const [toast, notify] = useToast();
  const isAdmin = user.role === 'admin';
  const stored = useLowStock();
  const low = isAdmin ? stored : null;

  // Form mengirim semua kolom, jadi harus diisi dengan info toko yang terbaru.
  async function editStore(which) {
    setError('');
    if (await refreshStore()) setEditing(which);
    else setError('Belum bisa mengambil info toko. Coba lagi.');
  }

  return (
    <main className="page page-narrow">
      <p className="page-subtitle">Masuk sebagai {user.name} · peran {isAdmin ? 'admin' : 'kasir'}</p>
      {error && <div className="errbar" role="alert">{error}</div>}
      <div className="menu-list">
        <LowStockAlert low={low} />
        {isAdmin && MANAGE.map((n) => (
          <Link key={n.key} className="menu-item" href={n.href}>
            <span className="menu-icon"><Icon name={n.icon} size={20} /></span>
            <span className="menu-text"><strong>{n.label}</strong><small>{n.hint}</small></span>
            <Icon name="chevron" size={16} />
          </Link>
        ))}
        {isAdmin && (
          <button type="button" className="menu-item" onClick={() => editStore('info')}>
            <span className="menu-icon"><Icon name="settings" size={20} /></span>
            <span className="menu-text"><strong>Info Toko</strong><small>Nama, alamat, kontak, dan jam buka</small></span>
            <Icon name="chevron" size={16} />
          </button>
        )}
        {isAdmin && (
          <button type="button" className="menu-item" onClick={() => editStore('online')}>
            <span className="menu-icon"><Icon name="receipt" size={20} /></span>
            <span className="menu-text"><strong>Pengaturan toko online</strong><small>Antar, ambil, pembayaran, dan rekening</small></span>
            <Icon name="chevron" size={16} />
          </button>
        )}
        <button type="button" className="menu-item" onClick={() => shareShop(store.name, notify)}>
          <span className="menu-icon"><Icon name="store" size={20} /></span>
          <span className="menu-text"><strong>Bagikan toko online</strong><small>Kirim link pemesanan ke pelanggan</small></span>
          <Icon name="chevron" size={16} />
        </button>
        <button type="button" className="menu-item danger" onClick={async () => { await signOut(); router.replace('/'); }}>
          <span className="menu-icon"><Icon name="logout" size={20} /></span>
          <span className="menu-text"><strong>Keluar</strong><small>Keluar dari akun {user.name}</small></span>
        </button>
      </div>
      {editing === 'info' && (
        <SettingsModal settings={store} onClose={() => setEditing(null)}
          onSaved={(s) => { setStore(s); setEditing(null); notify('Info toko disimpan'); }} />
      )}
      {editing === 'online' && (
        <ShopOptionsModal settings={store} onClose={() => setEditing(null)}
          onSaved={(s) => { setStore(s); setEditing(null); notify('Pengaturan toko online disimpan'); }} />
      )}
      {toast}
    </main>
  );
}
