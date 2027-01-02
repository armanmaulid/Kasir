'use client';

import { useState } from 'react';
import { api } from '@/client/api.js';
import FormModal from '@/components/FormModal.js';
import PasswordInput from '@/components/PasswordInput.js';

const ROLES = [
  ['kasir', 'Kasir', 'Jualan, pesanan online, dan riwayat.'],
  ['admin', 'Admin', 'Semua akses, termasuk barang, supplier, dan akun.']
];

export default function UserModal({ onClose, onSaved }) {
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'kasir' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function save() {
    await api('/api/users', { method: 'POST', body: JSON.stringify(f) });
    onSaved();
  }

  return (
    <FormModal title="Tambah Pengguna" submitLabel="Buat Akun" onSubmit={save} onClose={onClose}>
      <label className="lbl" htmlFor="u-name">Nama</label>
      <input id="u-name" required maxLength={60} autoComplete="off" placeholder="Mis. Sari" value={f.name} onChange={set('name')} />
      <label className="lbl" htmlFor="u-email">Email (untuk masuk)</label>
      <input id="u-email" type="email" required maxLength={254} autoComplete="off" autoCapitalize="none" value={f.email} onChange={set('email')} />
      <label className="lbl" htmlFor="u-pass">Password (minimal 8 karakter)</label>
      <PasswordInput id="u-pass" value={f.password} onChange={set('password')} />
      <div className="lbl" id="u-role">Peran</div>
      <div className="role-list" role="radiogroup" aria-labelledby="u-role">
        {ROLES.map(([key, label, hint]) => (
          <label className="role-option" key={key}>
            <input type="radio" name="role" value={key} checked={f.role === key} onChange={set('role')} />
            <span><strong>{label}</strong><small>{hint}</small></span>
          </label>
        ))}
      </div>
    </FormModal>
  );
}
