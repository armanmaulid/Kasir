'use client';

import { useState } from 'react';
import { api } from '@/client/api.js';
import FormModal from '@/components/FormModal.js';

export default function SettingsModal({ settings, onClose, onSaved }) {
  const [f, setF] = useState({
    name: settings.name, description: settings.description, phone: settings.phone,
    address: settings.address || '', whatsapp: settings.whatsapp || '', email: settings.email || '', hours: settings.hours || ''
  });

  async function save() {
    const r = await api('/api/settings', { method: 'PUT', body: JSON.stringify(f) });
    onSaved(r.settings);
  }

  return (
    <FormModal title="Info Toko" onSubmit={save} onClose={onClose}>
      <label className="lbl" htmlFor="s-name">Nama toko</label>
      <input id="s-name" required maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
      <label className="lbl" htmlFor="s-desc">Deskripsi / info jualan</label>
      <textarea id="s-desc" rows={3} maxLength={300} placeholder="Mis. Beras, bumbu masak, dan kebutuhan dapur. Melayani antar."
        value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
      <label className="lbl" htmlFor="s-phone">Nomor kontak</label>
      <input id="s-phone" type="tel" maxLength={30} placeholder="Mis. 0812-3456-7890"
        value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
      {[['address', 'Alamat', 'text'], ['whatsapp', 'WhatsApp', 'tel'], ['email', 'Email', 'email'], ['hours', 'Jam buka', 'text']].map(([k, label, type]) => (
        <div key={k}>
          <label className="lbl" htmlFor={'s-' + k}>{label}</label>
          <input id={'s-' + k} type={type} maxLength={300} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
        </div>
      ))}
      <div className="hint">Tampil di toko online dan di struk.</div>
    </FormModal>
  );
}
