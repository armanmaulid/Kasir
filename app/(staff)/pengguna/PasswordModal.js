'use client';

import { useState } from 'react';
import { api } from '@/client/api.js';
import FormModal from '@/components/FormModal.js';
import PasswordInput from '@/components/PasswordInput.js';

export default function PasswordModal({ target, onClose, onSaved }) {
  const [password, setPassword] = useState('');

  async function save() {
    await api('/api/users', { method: 'POST', body: JSON.stringify({ id: target.id, password }) });
    onSaved();
  }

  return (
    <FormModal title="Ganti Password" submitLabel="Simpan Password" onSubmit={save} onClose={onClose}>
      <p className="dialog-msg"><strong>{target.name}</strong> — perangkat lain yang memakai akun ini harus masuk ulang.</p>
      <label className="lbl" htmlFor="u-newpass">Password baru (minimal 8 karakter)</label>
      <PasswordInput id="u-newpass" value={password} onChange={(e) => setPassword(e.target.value)} />
    </FormModal>
  );
}
