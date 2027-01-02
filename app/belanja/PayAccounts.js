'use client';

// Rekening / e-wallet tujuan transfer, dengan tombol salin.
import { useState } from 'react';

export default function PayAccounts({ accounts = [], total }) {
  const [copied, setCopied] = useState(null);

  async function copy(number, i) {
    try {
      await navigator.clipboard.writeText(number.replace(/[ .-]/g, ''));
      setCopied(i);
      setTimeout(() => setCopied((now) => (now === i ? null : now)), 2000);
    } catch {} // tanpa izin salin, nomornya tetap bisa dibaca dan diblok
  }

  return (
    <div className="pay-info">
      <strong>{accounts.length ? `Transfer ${total} ke:` : 'Transfer'}</strong>
      {!accounts.length && <p>Nomor tujuan transfer akan dikirim toko lewat WhatsApp.</p>}
      {accounts.map((a, i) => (
        <div className="pay-account" key={i}>
          <div>
            <small>{a.bank}{a.holder && ` · a.n. ${a.holder}`}</small>
            <span className="pay-number">{a.number}</span>
          </div>
          <button type="button" className="btn btn-secondary btn-sm no-print" aria-label={`Salin nomor ${a.bank}`} onClick={() => copy(a.number, i)}>
            {copied === i ? 'Tersalin' : 'Salin'}
          </button>
        </div>
      ))}
    </div>
  );
}
