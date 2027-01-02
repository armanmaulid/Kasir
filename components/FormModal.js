'use client';

import { useState } from 'react';
import Modal from './Modal.js';

// Popup berisi isian: mengurus "Menyimpan...", pesan gagal, dan tombol Simpan/Batal.
// onSubmit melempar Error kalau gagal; pesannya tampil di popup dan isiannya tetap ada.
export default function FormModal({ title, label = title, wide = false, submitLabel = 'Simpan', submitDisabled = false, onSubmit, onClose, children }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      await onSubmit();
    } catch (e2) {
      if (!e2.authRequired) setErr(e2.message);
      setBusy(false);
    }
  }

  return (
    <Modal as="form" onSubmit={submit} onClose={busy ? () => {} : onClose} label={label} wide={wide}>
      <h2>{title}</h2>
      {children}
      {err && <div className="errtext" role="alert">{err}</div>}
      <div className="modal-actions">
        <button type="submit" className="btn btn-primary" disabled={busy || submitDisabled}>{busy ? 'Menyimpan...' : submitLabel}</button>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={onClose}>Batal</button>
      </div>
    </Modal>
  );
}
