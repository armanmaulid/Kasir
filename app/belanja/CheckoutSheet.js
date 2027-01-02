'use client';

// Form pesanan. Baru muncul setelah pelanggan menekan tombol Checkout.
// Isiannya disimpan halaman, jadi menutup dan membuka lagi tidak menghapus apa pun.
import Modal from '@/components/Modal.js';
import Icon from '@/components/Icons.js';
import PayAccounts from './PayAccounts.js';
import { rp, fmtQty } from '@/lib/format.js';

// Dua pilihan yang kelihatan semua: sekali ketuk, tanpa membuka daftar.
// Kalau toko hanya membuka satu, cukup diberitahukan.
function Choice({ label, value, options, closed, onPick }) {
  return (
    <div className="lbl" role="group" aria-label={label}>
      {label}
      {options.length > 1 ? (
        <div className="paytype">
          {options.map(([key, text]) => (
            <button type="button" key={key} aria-pressed={value === key} onClick={() => onPick(key)}>{text}</button>
          ))}
        </div>
      ) : (
        <div className="only-option"><strong>{options[0][1]}</strong>{closed && <small>{closed}</small>}</div>
      )}
    </div>
  );
}

export default function CheckoutSheet({ lines, total, f, setF, choices, accounts, busy, unsure, error, onStep, onSubmit, onClose }) {
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal as="form" guard={false} label="Checkout" boxClassName="checkout" onSubmit={onSubmit} onClose={onClose}>
      <div className="checkout-head">
        <h2>Checkout</h2>
        <button type="button" className="icon-btn" aria-label="Tutup checkout" onClick={onClose}><Icon name="close" size={16} /></button>
      </div>

      <ul className="checkout-lines">
        {lines.map(({ x, qty }) => (
          <li key={x.key}>
            <div className="checkout-item">
              <strong>{x.name}</strong>
              <small>{rp(x.price)} / {x.unit} · {rp(x.price * qty)}</small>
            </div>
            <div className="stepper">
              <button type="button" className="btn btn-ghost btn-sm" aria-label={`Kurangi ${x.name} di pesanan`} onClick={() => onStep(x, -1)}>−</button>
              <strong>{fmtQty(qty)}</strong>
              <button type="button" className="btn btn-ghost btn-sm" aria-label={`Tambah ${x.name} di pesanan`} disabled={qty >= x.max} onClick={() => onStep(x, 1)}>+</button>
            </div>
          </li>
        ))}
      </ul>

      <label className="lbl">Nama<input required maxLength={100} autoComplete="name" value={f.name} onChange={set('name')} /></label>
      <label className="lbl">Nomor HP<input required type="tel" maxLength={30} autoComplete="tel" value={f.phone} onChange={set('phone')} /></label>
      <Choice label="Pengambilan" value={choices.delivery.value} options={choices.delivery.options} closed={choices.delivery.closed}
        onPick={(delivery) => setF({ ...f, delivery })} />
      {choices.delivery.value === 'antar' && <label className="lbl">Alamat<textarea required maxLength={300} autoComplete="street-address" value={f.address} onChange={set('address')} /></label>}
      <Choice label="Pembayaran" value={choices.payment.value} options={choices.payment.options} closed={choices.payment.closed}
        onPick={(payment) => setF({ ...f, payment })} />
      {choices.payment.value === 'transfer' && <PayAccounts accounts={accounts} total={rp(total)} />}

      {unsure && !busy && (
        <p className="pending-note" role="alert">
          Belum ada jawaban dari toko. Periksa sinyal, lalu tekan &quot;Buat pesanan&quot; lagi. Pesanan tidak akan dobel.
        </p>
      )}
      {error && <div className="errtext" role="alert">{error}</div>}
      <div className="modal-actions">
        <button type="submit" className="btn btn-primary btn-checkout" disabled={busy}>{busy ? 'Mengirim...' : `Buat pesanan · ${rp(total)}`}</button>
      </div>
    </Modal>
  );
}
