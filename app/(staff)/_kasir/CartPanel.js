'use client';

import Icon from '@/components/Icons.js';
import ResizeHandle from '@/components/ResizeHandle.js';
import { DecimalInput } from '@/components/NumberInput.js';
import { rp, fmtQty } from '@/lib/format.js';

// Saran uang diterima: pecahan bulat di atas total.
function cashSuggestions(total) {
  const out = [5000, 10000, 20000, 50000, 100000].map((n) => Math.ceil(total / n) * n).filter((v) => v > total);
  return [...new Set(out)].slice(0, 3);
}

function CartLine({ line, basket }) {
  return (
    <div className="cart-item">
      <div className="ci-top"><span className="cart-name">{line.name}</span><span className="sub">{rp(line.price * line.qty)}</span></div>
      {line.contents && <div className="cart-contents">Isi: {line.contents}</div>}
      <div className="ci-bottom">
        <span className="cart-meta">{rp(line.price)} / {line.unit}</span>
        <div className="cart-ctrl">
          <button type="button" className="step less" aria-label={`Kurangi jumlah ${line.name}`} onClick={() => basket.step(line.key, -1)}>
            <Icon name="minus" size={16} strokeWidth={2.4} />
          </button>
          <DecimalInput className="qty" value={line.qty} aria-label={`Jumlah ${line.name}`} onChange={(v) => basket.setQty(line, v)} />
          <button type="button" className="step less" aria-label={`Tambah jumlah ${line.name}`} onClick={() => basket.step(line.key, 1)}>
            <Icon name="plus" size={16} strokeWidth={2.4} />
          </button>
          <button type="button" className="ci-remove" aria-label={`Hapus ${line.name} dari keranjang`} title="Hapus dari keranjang"
            onClick={() => basket.remove(line.key)}><Icon name="trash" size={17} /></button>
        </div>
      </div>
    </div>
  );
}

function Change({ total, paid }) {
  if (Number.isNaN(paid) || total <= 0) return <div className="changebox"><div className="label">Kembalian</div><div className="amount">{rp(0)}</div></div>;
  const short = paid < total;
  return (
    <div className={'changebox ' + (short ? 'short' : 'ok')}>
      <div className="label">{short ? 'Uang Kurang' : 'Kembalian'}</div>
      <div className="amount">{rp(Math.abs(paid - total))}</div>
    </div>
  );
}

// basket = hasil useCart
export default function CartPanel({ basket, online, open, onBack, onAskClear }) {
  const { lines, total, paid, setPaid, paidNum, payment, setPayment, txn, busy, checkout } = basket;
  return (
    <>
      <aside className={'cart' + (open ? ' open' : '')} id="keranjang" aria-label="Keranjang" data-panel="cart">
        <div className="cart-head">
          <button type="button" className="cart-back" aria-label="Kembali ke daftar barang" onClick={onBack}>
            <Icon name="arrowleft" size={20} />
          </button>
          <h2>Keranjang{lines.length ? ` (${lines.length})` : ''}</h2>
          {lines.length > 0 && <button type="button" className="btn-text danger" onClick={onAskClear}>Kosongkan</button>}
        </div>

        <div className="cart-scroll">
          {!lines.length ? (
            <div className="cart-empty">
              <div className="cart-empty-icon"><Icon name="wallet" size={26} /></div>
              <strong>Keranjang masih kosong</strong>
              <p>Tekan tombol tambah pada barang untuk memulai transaksi.</p>
            </div>
          ) : lines.map((line) => <CartLine key={line.key} line={line} basket={basket} />)}
        </div>

        {lines.length > 0 && (
          <div className="cart-foot">
            <div className="totalbox">
              <div className="label">Total Bayar</div>
              <div className="amount">{rp(total)}</div>
            </div>
            <div className="paytype" role="group" aria-label="Pembayaran">
              {[['tunai', 'Tunai'], ['transfer', 'Transfer']].map(([key, label]) => (
                <button type="button" key={key} aria-pressed={payment === key} onClick={() => setPayment(key)}>{label}</button>
              ))}
            </div>
            {payment === 'tunai' && (
              <>
                <div className="quick">
                  <button type="button" className="chip" aria-pressed={paid === String(Math.round(total))}
                    onClick={() => setPaid(String(Math.round(total)))}>Uang pas</button>
                  {cashSuggestions(total).map((n) => (
                    <button type="button" key={n} className="chip" aria-pressed={paid === String(n)}
                      onClick={() => setPaid(String(n))}>{fmtQty(n)}</button>
                  ))}
                </div>
                <div className="paidwrap">
                  <span>Rp</span>
                  <input id="paid" type="text" inputMode="numeric" autoComplete="off" placeholder="Uang diterima"
                    aria-label="Uang diterima" value={paid === '' ? '' : fmtQty(paid)}
                    onChange={(e) => setPaid(e.target.value.replace(/\D/g, '').replace(/^0+(?=\d)/, ''))} />
                </div>
              </>
            )}
            <div className="checkout-bar">
              {!online && <div className="pending-note" role="alert">Tidak ada koneksi. Keranjang aman; selesaikan setelah sinyal kembali.</div>}
              {payment === 'tunai' && <Change total={total} paid={paidNum} />}
              {txn?.pending && !busy && (
                <div className="pending-note" role="alert">
                  Koneksi bermasalah, status transaksi belum pasti. Tekan tombol bayar lagi. Tidak akan tercatat dua kali.
                </div>
              )}
              <button type="button" className="btn btn-primary btn-checkout" onClick={checkout} disabled={busy}>
                {busy ? 'Memproses...' : (
                  <>
                    <Icon name="check" size={18} />
                    <span className="on-wide">Bayar (F9)</span>
                    <span className="on-phone">Selesaikan transaksi</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </aside>
      <ResizeHandle panel="cart" />
    </>
  );
}
