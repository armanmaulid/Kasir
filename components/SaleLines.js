import { rp, fmtQty } from '@/lib/format.js';

// Daftar isi sebuah transaksi atau pesanan: "2 kg Gula ... Rp 34.000"
export default function SaleLines({ items, className = 'row-line' }) {
  return items.map((l, i) => (
    <div className={className} key={i}>
      <span>{fmtQty(l.qty)} {l.unit} {l.name}</span><span>{rp(l.price * l.qty)}</span>
    </div>
  ));
}
