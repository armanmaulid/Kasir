'use client';

// Cara ambil, cara bayar, dan rekening tujuan transfer untuk toko online.
import { useState } from 'react';
import { api } from '@/client/api.js';
import FormModal from '@/components/FormModal.js';
import Icon from '@/components/Icons.js';

const BANKS = ['BCA', 'BRI', 'BNI', 'Mandiri', 'BSI', 'DANA', 'OVO', 'GoPay', 'ShopeePay'];
const emptyAccount = () => ({ bank: '', number: '', holder: '' });

function Switch({ label, hint, checked, onChange }) {
  return (
    <label className="switch-row">
      <span className="switch-text"><strong>{label}</strong><small>{hint}</small></span>
      <input type="checkbox" role="switch" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export default function ShopOptionsModal({ settings, onClose, onSaved }) {
  const [f, setF] = useState({
    pickup_on: settings.pickup_on !== false, delivery_on: settings.delivery_on !== false,
    cash_on: settings.cash_on !== false, transfer_on: settings.transfer_on !== false
  });
  const [accounts, setAccounts] = useState(settings.accounts || []);
  const toggle = (k) => (value) => setF({ ...f, [k]: value });
  const edit = (i, k, value) => setAccounts(accounts.map((a, n) => (n === i ? { ...a, [k]: value } : a)));

  async function save() {
    const r = await api('/api/settings/shop', { method: 'PUT', body: JSON.stringify({ ...f, accounts }) });
    onSaved(r.settings);
  }

  return (
    <FormModal title="Toko Online" onSubmit={save} onClose={onClose}>
      <h3 className="form-section">Pengambilan</h3>
      <Switch label="Ambil di toko" hint="Pelanggan datang sendiri" checked={f.pickup_on} onChange={toggle('pickup_on')} />
      <Switch label="Diantar" hint="Matikan kalau kurir berhalangan" checked={f.delivery_on} onChange={toggle('delivery_on')} />

      <h3 className="form-section">Pembayaran</h3>
      <Switch label="Tunai" hint="Bayar saat barang diterima" checked={f.cash_on} onChange={toggle('cash_on')} />
      <Switch label="Transfer" hint="Bank atau e-wallet" checked={f.transfer_on} onChange={toggle('transfer_on')} />

      <h3 className="form-section">Rekening / e-wallet</h3>
      <div className="hint">Dilihat pelanggan yang memilih transfer.</div>
      {accounts.map((a, i) => (
        <fieldset className="account-edit" key={i}>
          <legend className="sr-only">Rekening {i + 1}</legend>
          <input aria-label={`Bank atau e-wallet ${i + 1}`} list="bank-list" placeholder="Bank / e-wallet" maxLength={40} value={a.bank} onChange={(e) => edit(i, 'bank', e.target.value)} />
          <button type="button" className="icon-btn danger-soft" aria-label={`Hapus rekening ${i + 1}`} onClick={() => setAccounts(accounts.filter((_, n) => n !== i))}>
            <Icon name="trash" size={16} />
          </button>
          <input aria-label={`Nomor rekening ${i + 1}`} inputMode="numeric" placeholder="Nomor rekening / HP" maxLength={40} value={a.number} onChange={(e) => edit(i, 'number', e.target.value)} />
          <input aria-label={`Atas nama ${i + 1}`} placeholder="Atas nama" maxLength={60} value={a.holder} onChange={(e) => edit(i, 'holder', e.target.value)} />
        </fieldset>
      ))}
      <datalist id="bank-list">{BANKS.map((b) => <option key={b} value={b} />)}</datalist>
      {accounts.length < 5 && (
        <button type="button" className="btn btn-secondary btn-sm account-add" onClick={() => setAccounts([...accounts, emptyAccount()])}>
          <Icon name="plus" size={16} /> Tambah rekening
        </button>
      )}
    </FormModal>
  );
}
