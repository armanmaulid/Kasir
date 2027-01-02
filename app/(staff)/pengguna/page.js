'use client';

import { useState } from 'react';
import { api } from '@/client/api.js';
import { useApi } from '@/client/hooks.js';
import { useStaff } from '@/components/StaffShell.js';
import { useConfirm } from '@/components/ConfirmDialog.js';
import { useToast } from '@/components/Toast.js';
import Icon from '@/components/Icons.js';
import ManageRow from '@/components/ManageRow.js';
import Thumb from '@/components/Thumb.js';
import UserModal from './UserModal.js';
import PasswordModal from './PasswordModal.js';

export default function PenggunaPage() {
  const { user } = useStaff();
  const { data, error, reload } = useApi('/api/users');
  const [adding, setAdding] = useState(false);
  const [resetting, setResetting] = useState(null); // pengguna yang passwordnya diganti
  const [confirmDialog, confirm] = useConfirm();
  const [toast, notify] = useToast();

  const askRemove = (u) => confirm({
    title: 'Hapus Akun',
    message: `Hapus akun "${u.name}"? Akun ini tidak bisa dipakai masuk lagi. Riwayat penjualannya tetap ada.`,
    confirmLabel: 'Hapus',
    danger: true,
    onConfirm: async () => {
      try {
        await api('/api/users?id=' + u.id, { method: 'DELETE' });
        await reload();
        notify('Akun dihapus');
      } catch (e) {
        if (!e.authRequired) notify(e.message, 'error');
      }
    }
  });

  return (
    <main className="page page-narrow">
      {error && <div className="errbar" role="alert">{error}</div>}

      <div className="manage-head">
        <p className="page-subtitle">Akun untuk masuk ke aplikasi. Beri tiap kasir akun sendiri supaya penjualannya tercatat per orang.</p>
        <div className="manage-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setAdding(true)}>
            <Icon name="plus" size={16} /> Tambah Pengguna
          </button>
        </div>
      </div>

      {!data ? (!error && <p className="hint">Memuat data pengguna...</p>) : (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2 className="panel-title">Daftar Pengguna</h2>
              <p className="panel-sub">{data.users.length} akun terdaftar</p>
            </div>
          </div>
          <div className="manage-list">
            {data.users.map((u) => (
              <ManageRow key={u.id}
                thumb={<Thumb name={u.name} />}
                actions={(
                  <>
                    <button type="button" className="btn btn-ghost btn-sm" aria-label={`Ganti password ${u.name}`} onClick={() => setResetting(u)}>
                      <Icon name="lock" size={15} /> Ganti password
                    </button>
                    {u.id !== user.id && (
                      <button type="button" className="icon-btn sm danger-soft" aria-label={`Hapus ${u.name}`} title="Hapus akun"
                        onClick={() => askRemove(u)}>
                        <Icon name="trash" size={16} />
                      </button>
                    )}
                  </>
                )}>
                <div className="pname">
                  {u.name} <span className="badge">{u.role.toUpperCase()}</span>
                  {u.id === user.id && <span className="you"> (Anda)</span>}
                </div>
                <div className="manage-meta">{u.email}</div>
              </ManageRow>
            ))}
          </div>
        </section>
      )}

      {adding && (
        <UserModal onClose={() => setAdding(false)}
          onSaved={() => { setAdding(false); notify('Akun dibuat'); reload(); }} />
      )}
      {resetting && (
        <PasswordModal target={resetting} onClose={() => setResetting(null)}
          onSaved={() => { setResetting(null); notify('Password diganti'); }} />
      )}
      {confirmDialog}
      {toast}
    </main>
  );
}
