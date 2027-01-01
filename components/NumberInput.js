'use client';

import { useState } from 'react';

// Keyboard HP Indonesia memakai koma untuk desimal, dan input type="number" bisa membaca "2,5" sebagai 25.
// Karena itu dipakai input teks. `value` dan `onChange` selalu memakai titik, mis. "2.5".
export function DecimalInput({ value, onChange, ...props }) {
  const [draft, setDraft] = useState(null);
  const current = String(value ?? '');
  // Ketikan dipertahankan ("2," belum selesai) selama nilainya masih sama dengan yang dipakai.
  const keep = draft !== null && Number(draft.replace(',', '.') || 0) === Number(current || 0);
  return (
    <input {...props} type="text" inputMode="decimal" autoComplete="off" value={keep ? draft : current.replace('.', ',')}
      onFocus={(e) => e.target.select()} onBlur={() => setDraft(null)}
      onChange={(e) => {
        let text = e.target.value.replace(/[^\d.,]/g, '');
        const at = text.search(/[.,]/);
        if (at >= 0) text = text.slice(0, at + 1) + text.slice(at + 1).replace(/[.,]/g, '');
        setDraft(text);
        onChange(text.replace(',', '.').replace(/\.$/, '').replace(/^\./, '0.'));
      }} />
  );
}

// Rupiah: hanya angka, titik ribuan otomatis, jadi "12.000" tidak terbaca 12.
export function MoneyInput({ value, onChange, ...props }) {
  const current = String(value ?? '');
  return (
    <input {...props} type="text" inputMode="numeric" autoComplete="off"
      value={current === '' ? '' : Number(current).toLocaleString('id-ID')}
      onChange={(e) => onChange(e.target.value.replace(/,\d*$/, '').replace(/\D/g, '').replace(/^0+(?=\d)/, ''))} />
  );
}
