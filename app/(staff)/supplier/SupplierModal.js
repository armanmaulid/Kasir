'use client';

import { Fragment, useState } from 'react';
import { api } from '@/client/api.js';
import FormModal from '@/components/FormModal.js';

const FIELDS = [
  ['name', 'Nama supplier', { required: true, placeholder: 'Mis. UD Sembako Jaya' }],
  ['contact', 'Kontak person', { placeholder: 'Mis. Pak Budi' }],
  ['phone', 'Telepon / WhatsApp', { type: 'tel', placeholder: 'Mis. 0812-3456-7890' }],
  ['email', 'Email', { inputMode: 'email', autoCapitalize: 'none' }],
  ['address', 'Alamat', {}],
  ['note', 'Catatan', { placeholder: 'Mis. Antar tiap hari Senin' }]
];

export default function SupplierModal({ supplier = null, onClose, onSaved }) {
  const [f, setF] = useState(() => Object.fromEntries(FIELDS.map(([k]) => [k, supplier?.[k] || ''])));

  async function save() {
    await api('/api/suppliers', { method: 'POST', body: JSON.stringify({ ...f, id: supplier?.id }) });
    onSaved();
  }

  return (
    <FormModal title={supplier ? 'Edit Supplier' : 'Tambah Supplier'} onSubmit={save} onClose={onClose}>
      {FIELDS.map(([k, label, props]) => (
        <Fragment key={k}>
          <label className="lbl" htmlFor={'sup-' + k}>{label}</label>
          <input id={'sup-' + k} maxLength={300} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...props} />
        </Fragment>
      ))}
    </FormModal>
  );
}
