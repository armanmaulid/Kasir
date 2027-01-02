'use client';

import { useState } from 'react';
import Modal from './Modal.js';

export default function ConfirmDialog({ title, message, confirmLabel = 'Ya, lanjutkan', danger = false, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);

  async function handleConfirm() {
    if (busy) return;
    setBusy(true);
    try { await onConfirm?.(); } finally { setBusy(false); }
  }

  return (
    <Modal onClose={busy ? () => {} : onClose} label={title}>
      <h2>{title}</h2>
      <p className="dialog-msg">{message}</p>
      <div className="modal-actions">
        <button type="button" className={'btn ' + (danger ? 'btn-danger' : 'btn-primary')} disabled={busy} onClick={handleConfirm}>
          {busy ? 'Memproses...' : confirmLabel}
        </button>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={onClose}>Batal</button>
      </div>
    </Modal>
  );
}

// const [dialog, confirm] = useConfirm(); tampilkan {dialog}, lalu panggil confirm({ title, message, onConfirm }).
// onConfirm menangani gagalnya sendiri; dialog ditutup setelah selesai.
export function useConfirm() {
  const [options, confirm] = useState(null);
  const dialog = options && (
    <ConfirmDialog {...options} onClose={() => confirm(null)}
      onConfirm={async () => { await options.onConfirm(); confirm(null); }} />
  );
  return [dialog, confirm];
}
